import { randomInt, randomUUID } from "node:crypto";
import { Router, type IRouter, type Response } from "express";
import {
  CreateExamBody,
  SetExamControlsBody,
  SetExamCreatorBody,
  SubmitExamAttemptBody,
} from "@workspace/api-zod";
import { adminAuth, adminDb } from "../lib/firebaseAdmin";
import { requireFirebaseAuth, type AuthenticatedRequest } from "../lib/firebaseAuth";
import { gateStatus } from "./ads";
import {
  EXAM_PATHS,
  EXAM_SUPER_ADMIN_UID,
  SUBJECT_LABELS,
  gradeAttempt,
  isExamKind,
  normalizeQuestions,
  type ExamKind,
  type ExamQuestion,
} from "../lib/examLogic";

const router: IRouter = Router();
// Allows for network delay when the app auto-submits at zero.
const SUBMIT_GRACE_MS = 60_000;

const read = async (path: string) => (await adminDb.ref(path).get()).val();
const fail = (res: Response, status: number, error: string) => {
  res.status(status).json({ error });
};

async function getAccess(uid: string) {
  const isSuperAdmin = uid === EXAM_SUPER_ADMIN_UID;
  const canCreate = isSuperAdmin || Boolean(await read(`examPermissions/${uid}`));
  return { isSuperAdmin, canCreate };
}

async function isStudent(uid: string) {
  return String((await read(`users/${uid}/role`)) || "").trim().toLowerCase() === "student";
}

function summarize(kind: ExamKind, id: string, exam: any, controls: any, joined: boolean) {
  const embedded = normalizeQuestions(exam.questions).length;
  return {
    kind,
    id,
    title: String(exam.title || "Exam"),
    subject: SUBJECT_LABELS[exam.subject] || String(exam.subject || exam.category || ""),
    durationMinutes: Number(exam.durationMinutes || exam.duration) || 30,
    questionCount: embedded || Math.min(Number(exam.questionCount) || 25, 100),
    startTime: Number(exam.startTime) || 0,
    endTime: Number(exam.endTime) || 0,
    entryFee: kind === "premium" ? Number(exam.entryFee) || 0 : 0,
    locked: kind === "premium" && !joined,
    requiredAds: Number(controls?.requiredAds) || 0,
    hidden: controls?.hidden === true,
  };
}

async function listExams(uid: string) {
  const [controls, entries, ...nodes] = await Promise.all([
    read("examControls"),
    read(`examEntries/${uid}`),
    ...Object.values(EXAM_PATHS).map(read),
  ]);
  return (Object.keys(EXAM_PATHS) as (keyof typeof EXAM_PATHS)[]).flatMap((kind, index) =>
    Object.entries<any>(nodes[index] || {}).map(([id, exam]) =>
      summarize(kind, id, exam, controls?.[`${kind}:${id}`], entries?.[id]?.approved === true),
    ),
  );
}

router.get("/exams/catalog", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  const uid = req.firebaseUser!.uid;
  const [exams, bank, controls, access] = await Promise.all([
    listExams(uid),
    read("questionBank"),
    read("examControls"),
    getAccess(uid),
  ]);
  const practice = Object.entries<any>(bank || {})
    .map(([subject, node]) => ({
      kind: "practice" as const,
      id: subject,
      title: SUBJECT_LABELS[subject] || subject,
      subject: SUBJECT_LABELS[subject] || subject,
      durationMinutes: 10,
      questionCount: Math.min(normalizeQuestions(node).length, 10),
      startTime: 0,
      endTime: 0,
      entryFee: 0,
      locked: false,
      requiredAds: Number(controls?.[`practice:${subject}`]?.requiredAds) || 0,
      hidden: controls?.[`practice:${subject}`]?.hidden === true,
    }))
    .filter((item) => item.questionCount > 0);
  const all = [...practice, ...exams];
  res.json({ ...access, exams: access.isSuperAdmin ? all : all.filter((item) => !item.hidden) });
});

function toAttemptResponse(attemptId: string, attempt: any) {
  return {
    attemptId,
    examId: attempt.examId,
    title: attempt.title,
    remainingSeconds: Math.max(0, Math.round((attempt.expiresAt - Date.now()) / 1000)),
    negativeMarkValue: attempt.negativeMarkValue,
    questions: (attempt.questions as ExamQuestion[]).map((item) => ({
      id: item.id,
      question: item.question,
      options: item.options,
      points: item.points,
    })),
  };
}

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

router.post("/exams/:kind/:examId/start", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  const uid = req.firebaseUser!.uid;
  const kind = String(req.params.kind);
  const examId = String(req.params.examId);
  if (!isExamKind(kind) || !/^[A-Za-z0-9_-]{1,128}$/.test(examId)) {
    return fail(res, 400, "Invalid exam");
  }
  if (!(await isStudent(uid))) return fail(res, 403, "শুধু student account পরীক্ষা দিতে পারে।");

  // Results keep the same keys the website uses.
  const resultId = kind === "practice" ? `practice-${examId}` : examId;
  const controls = await read(`examControls/${kind}:${examId}`);
  if (controls?.hidden === true) return fail(res, 404, "এই পরীক্ষাটি এখন বন্ধ আছে।");

  const exam =
    kind === "practice"
      ? { title: SUBJECT_LABELS[examId] || examId, subject: examId, duration: 10, questionCount: 10 }
      : await read(`${EXAM_PATHS[kind]}/${examId}`);
  if (!exam) return fail(res, 404, "পরীক্ষাটি পাওয়া যায়নি।");

  const now = Date.now();
  // One lock per student and exam, so parallel starts cannot open two sittings.
  const lockPath = `examAttemptLocks/${uid}/${resultId}`;
  const lockedId: string | null = await read(lockPath);
  const current = lockedId ? await read(`examAttempts/${uid}/${lockedId}`) : null;
  if (current && !current.submittedAt && current.expiresAt > now) {
    return void res.json(toAttemptResponse(lockedId!, current));
  }

  const adKey = `exam:${kind}:${examId}`;
  if (!(await gateStatus(uid, adKey)).unlocked) {
    return fail(res, 409, "পরীক্ষা শুরু করতে আগে ad দেখুন।");
  }
  if (Number(exam.startTime) > now) return fail(res, 409, "পরীক্ষা এখনো শুরু হয়নি।");
  if (Number(exam.endTime) > 0 && Number(exam.endTime) < now) {
    return fail(res, 409, "পরীক্ষার সময় শেষ হয়ে গেছে।");
  }
  if (kind === "premium") {
    if ((await read(`examEntries/${uid}/${examId}/approved`)) !== true) {
      return fail(res, 403, "এই পরীক্ষায় অংশ নিতে payment অনুমোদন প্রয়োজন।");
    }
    if (lockedId || (await read(`examResults/${resultId}/${uid}`))) {
      return fail(res, 409, "আপনি এই premium পরীক্ষাটি আগেই দিয়েছেন।");
    }
  }

  let questions = normalizeQuestions(exam.questions);
  if (!questions.length && kind !== "mobile") {
    questions = normalizeQuestions(await read(`questionBank/${exam.subject || "math"}`));
    if (exam.topic) {
      questions = questions.filter((q) => q.topic.toLowerCase() === String(exam.topic).toLowerCase());
    }
    if (exam.difficulty && exam.difficulty !== "all") {
      questions = questions.filter(
        (q) => q.difficulty.toLowerCase() === String(exam.difficulty).toLowerCase(),
      );
    }
    questions = shuffle(questions).slice(0, Math.min(Number(exam.questionCount) || 25, 100));
  }
  if (!questions.length) return fail(res, 409, "এই পরীক্ষায় এখনো কোনো প্রশ্ন যোগ করা হয়নি।");

  let expiresAt = now + (Number(exam.durationMinutes || exam.duration) || 30) * 60_000;
  if (Number(exam.endTime) > 0) expiresAt = Math.min(expiresAt, Number(exam.endTime));
  const attemptId = randomUUID();
  const attempt = {
    examId,
    kind,
    resultId,
    title: String(exam.title || "Exam"),
    startedAt: now,
    expiresAt,
    negativeMarkValue:
      kind !== "premium" && exam.negativeMarking ? Number(exam.negativeMarkValue) || 0.25 : 0,
    questions,
  };
  await adminDb.ref(`examAttempts/${uid}/${attemptId}`).set(attempt);
  // A null first pass is normal; the database re-runs this with the stored value.
  const claim = await adminDb.ref(lockPath).transaction((value) =>
    value === null || value === lockedId ? attemptId : undefined,
  );
  const winnerId = claim.snapshot.val();
  if (winnerId !== attemptId) {
    await adminDb.ref(`examAttempts/${uid}/${attemptId}`).remove();
    const winner = await read(`examAttempts/${uid}/${winnerId}`);
    if (!winner) return fail(res, 409, "আবার চেষ্টা করুন।");
    return void res.json(toAttemptResponse(winnerId, winner));
  }
  // One sitting per set of ads.
  if (Number(controls?.requiredAds) > 0) await adminDb.ref(`adProgress/${uid}/${adKey}`).remove();
  res.json(toAttemptResponse(attemptId, attempt));
});

router.post("/exams/attempts/:attemptId/submit", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  const uid = req.firebaseUser!.uid;
  const attemptId = String(req.params.attemptId);
  const body = SubmitExamAttemptBody.safeParse(req.body);
  if (!body.success || !/^[A-Za-z0-9-]{1,64}$/.test(attemptId)) return fail(res, 400, "Invalid submission");
  const path = `examAttempts/${uid}/${attemptId}`;
  const attempt = await read(path);
  if (!attempt) return fail(res, 404, "Attempt পাওয়া যায়নি।");

  // The first submission fixes the answers; retries are graded from the same ones.
  const now = Date.now();
  const late = now > attempt.expiresAt + SUBMIT_GRACE_MS;
  const claim = await adminDb.ref(`${path}/submission`).transaction((current) =>
    current ? undefined : { at: now, answers: late ? {} : body.data.answers },
  );
  const submission = claim.snapshot.val();
  const graded = gradeAttempt(attempt.questions, submission.answers || {}, attempt.negativeMarkValue);

  if (!attempt.submittedAt) {
    const profile = (await read(`users/${uid}`)) || {};
    const { review: _review, ...totals } = graded;
    await adminDb.ref().update({
      [`examResults/${attempt.resultId}/${uid}`]: {
        ...totals,
        uid,
        name: String(profile.name || "Student"),
        bkashNumber: String(profile.bkashNumber || ""),
        testId: attempt.resultId,
        title: attempt.title,
        totalQuestions: attempt.questions.length,
        percentage: graded.totalPossible
          ? Math.round((graded.score / graded.totalPossible) * 1000) / 10
          : 0,
        timeTaken: Math.round((Math.min(submission.at, attempt.expiresAt) - attempt.startedAt) / 1000),
        submittedAt: submission.at,
        // Locks one-sitting results only; other exams can still be retaken on the website.
        ...(attempt.kind === "premium" ? { serverGraded: true } : {}),
      },
      [`${path}/submittedAt`]: submission.at,
    });
  }
  res.json(graded);
});

async function requireSuperAdmin(req: AuthenticatedRequest, res: Response) {
  if (req.firebaseUser!.uid === EXAM_SUPER_ADMIN_UID) return true;
  fail(res, 403, "শুধু Super Admin এটি করতে পারেন।");
  return false;
}

router.get("/exam-admin/creators", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  if (!(await requireSuperAdmin(req, res))) return;
  const node = (await read("examPermissions")) || {};
  res.json({
    creators: Object.entries<any>(node).map(([uid, item]) => ({ uid, email: String(item.email || "") })),
  });
});

router.put("/exam-admin/creators", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  if (!(await requireSuperAdmin(req, res))) return;
  const body = SetExamCreatorBody.safeParse(req.body);
  if (!body.success) return fail(res, 400, "সঠিক email দিন।");
  const email = body.data.email.trim().toLowerCase();
  const user = await adminAuth.getUserByEmail(email).catch((error) => {
    if (error?.code === "auth/user-not-found" || error?.code === "auth/invalid-email") return null;
    throw error;
  });
  if (!user) return fail(res, 404, "এই email-এ কোনো account নেই।");
  await adminDb
    .ref(`examPermissions/${user.uid}`)
    .set(body.data.allowed ? { email, grantedAt: Date.now() } : null);
  res.json({ ok: true });
});

router.put("/exam-admin/controls/:kind/:examId", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  if (!(await requireSuperAdmin(req, res))) return;
  const kind = String(req.params.kind);
  const examId = String(req.params.examId);
  const body = SetExamControlsBody.safeParse(req.body);
  if (!body.success || !isExamKind(kind) || !/^[A-Za-z0-9_-]{1,128}$/.test(examId)) {
    return fail(res, 400, "Invalid exam settings");
  }
  await adminDb.ref(`examControls/${kind}:${examId}`).set(body.data);
  res.json({ ok: true });
});

router.post("/exam-admin/exams", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  const uid = req.firebaseUser!.uid;
  if (!(await getAccess(uid)).canCreate) return fail(res, 403, "আপনার exam তৈরি করার অনুমতি নেই।");
  const body = CreateExamBody.safeParse(req.body);
  if (!body.success) return fail(res, 400, "সব ঘর সঠিকভাবে পূরণ করুন।");
  const { title, subject, durationMinutes, negativeMarking, questions } = body.data;
  if (
    !title.trim() ||
    questions.some(
      (q) => !q.question.trim() || q.options.some((o) => !o.trim()) || q.correct >= q.options.length,
    )
  ) {
    return fail(res, 400, "প্রতিটি প্রশ্ন ও option পূরণ করুন।");
  }
  // Kept apart from the website's exam lists, so the website is not affected.
  const ref = adminDb.ref("mobileExams").push();
  await ref.set({
    title: title.trim(),
    subject,
    durationMinutes,
    negativeMarking,
    negativeMarkValue: 0.25,
    questions: Object.fromEntries(
      questions.map((q, index) => [
        `q${String(index + 1).padStart(3, "0")}`,
        {
          question: q.question.trim(),
          options: q.options.map((o) => o.trim()),
          correct: q.correct,
          explanation: q.explanation?.trim() || "",
        },
      ]),
    ),
    createdBy: uid,
    createdAt: Date.now(),
  });
  res.json({ ok: true });
});

export default router;
