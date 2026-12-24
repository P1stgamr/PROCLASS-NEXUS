import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import express from "express";
import router from "../src/routes/exams";
import { EXAM_SUPER_ADMIN_UID as SUPER } from "../src/lib/examLogic";
import { store } from "./fakeAdmin";

const premium = { title: "P", duration: 30, questions: { q: { question: "q", options: ["a", "b"], correct: 0, points: 2 } } };
Object.assign(store, {
  users: { s1: { role: "student", name: "A" }, s2: { role: "student" }, adm: { role: "admin" } },
  questionBank: { math: { a: { question: "1+1", options: ["1", "2"], correct: 1 } } },
  premiumExams: { p1: structuredClone(premium) },
});

const app = express();
app.use(express.json());
app.use(router);
let server: any;
let base = "";
before(() => new Promise<void>((done) => {
  server = app.listen(0, () => {
    base = `http://127.0.0.1:${server.address().port}`;
    done();
  });
}));
after(() => server.close());

async function call(uid: string, method: string, url: string, body?: unknown) {
  const response = await fetch(base + url, {
    method,
    headers: { "x-uid": uid, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, data: (await response.json()) as any };
}

const newExam = { title: "T", subject: "math", durationMinutes: 5, negativeMarking: true, questions: [{ question: "q", options: ["a", "b"], correct: 1 }] };

test("only the Super Admin delegates; a creator cannot escalate", async () => {
  const grant = { email: "creator@example.com", allowed: true };
  assert.equal((await call("adm", "POST", "/exam-admin/exams", newExam)).status, 403);
  assert.equal((await call("adm", "PUT", "/exam-admin/creators", grant)).status, 403);
  assert.equal((await call(SUPER, "PUT", "/exam-admin/creators", grant)).status, 200);
  assert.equal((await call("creator", "POST", "/exam-admin/exams", newExam)).status, 200);
  assert.equal((await call("creator", "PUT", "/exam-admin/creators", grant)).status, 403);
  assert.equal((await call("creator", "PUT", "/exam-admin/controls/practice/math", { requiredAds: 0, hidden: false })).status, 403);
});

test("answers stay hidden, attempts resume, and grading is fixed by the first submission", async () => {
  const first = await call("s1", "POST", "/exams/practice/math/start");
  assert.equal(first.status, 200);
  assert.ok(!("correct" in first.data.questions[0]));
  const again = await call("s1", "POST", "/exams/practice/math/start");
  assert.equal(again.data.attemptId, first.data.attemptId);
  const url = `/exams/attempts/${first.data.attemptId}/submit`;
  assert.equal((await call("s1", "POST", url, { answers: { a: 1 } })).data.score, 1);
  assert.equal((await call("s1", "POST", url, { answers: { a: 0 } })).data.score, 1);
  // Retakeable results stay writable by the website.
  assert.equal(store.examResults["practice-math"].s1.serverGraded, undefined);
});

test("parallel starts give one premium sitting, and exam records are left untouched", async () => {
  assert.equal((await call("s1", "POST", "/exams/premium/p1/start")).status, 403);
  store.examEntries = { s1: { p1: { approved: true } } };
  const [a, b] = await Promise.all([1, 2].map(() => call("s1", "POST", "/exams/premium/p1/start")));
  assert.equal(a.status, 200);
  assert.equal(b.data.attemptId, a.data.attemptId);
  assert.equal(Object.values<any>(store.examAttempts.s1).filter((x) => x.kind === "premium").length, 1);
  store.examAttempts.s1[a.data.attemptId].expiresAt = 1;
  assert.equal((await call("s1", "POST", "/exams/premium/p1/start")).status, 409);
  assert.deepEqual(store.premiumExams.p1, premium);
});

test("ad counts, hidden exams and non-students are refused", async () => {
  const set = (requiredAds: number) => call(SUPER, "PUT", "/exam-admin/controls/practice/math", { requiredAds, hidden: false });
  assert.equal((await set(2)).status, 200);
  assert.equal((await call("s2", "POST", "/exams/practice/math/start")).status, 409);
  assert.equal((await set(1.5)).status, 400);
  assert.equal((await call("adm", "POST", "/exams/practice/math/start")).status, 403);
  await call(SUPER, "PUT", "/exam-admin/controls/practice/math", { requiredAds: 0, hidden: true });
  assert.equal((await call("s2", "POST", "/exams/practice/math/start")).status, 404);
});
