import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import express from "express";
import router from "../src/routes/exams";
import adsRouter from "../src/routes/ads";
import partnerRouter from "../src/routes/partnerCourses";
import superRouter from "../src/routes/superAdmin";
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
app.use(adsRouter);
app.use(partnerRouter);
app.use(superRouter);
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
  store.appAds = { x: { title: "Ad", imageUrl: "https://example.com/a.png", linkUrl: "", seconds: 5, active: true } };
  assert.equal((await set(2)).status, 200);
  assert.equal((await call("s2", "POST", "/exams/practice/math/start")).status, 409);
  assert.equal((await set(1.5)).status, 400);
  assert.equal((await call("adm", "POST", "/exams/practice/math/start")).status, 403);
  await call(SUPER, "PUT", "/exam-admin/controls/practice/math", { requiredAds: 0, hidden: true });
  assert.equal((await call("s2", "POST", "/exams/practice/math/start")).status, 404);
});

/** Pretends the ad timer has run out, then reports the view. */
async function watch(uid: string, placement: string) {
  const view = await call(uid, "POST", "/ads/views", { placement });
  assert.equal(view.status, 200);
  const url = `/ads/views/${view.data.viewId}/complete`;
  assert.equal((await call(uid, "POST", url)).status, 409, "cannot finish early");
  store.adViews[uid].startedAt -= 10_000;
  const done = await call(uid, "POST", url);
  assert.equal(done.status, 200);
  assert.equal((await call(uid, "POST", url)).status, 409, "cannot count twice");
  return done.data;
}

test("only the Super Admin manages ads", async () => {
  for (const uid of ["adm", "creator", "s1"]) {
    assert.equal((await call(uid, "GET", "/ads/admin")).status, 403);
    assert.equal((await call(uid, "PUT", "/ads/admin/gates/ai", { required: 1, unlockHours: 1 })).status, 403);
  }
  assert.equal((await call(SUPER, "PUT", "/ads/admin/gates/ai", { required: 2, unlockHours: 1 })).status, 200);
  const bad = { title: "x", imageUrl: "javascript:alert(1)", linkUrl: "", seconds: 5, active: true };
  assert.equal((await call(SUPER, "PUT", "/ads/admin/ads/new", bad)).status, 400);
});

test("a section opens after the required ads; admins skip them", async () => {
  const url = "/ads/gate?placement=section:ai";
  assert.equal((await call("adm", "GET", url)).data.unlocked, true);
  assert.equal((await call("s2", "GET", url)).data.unlocked, false);
  assert.equal((await watch("s2", "section:ai")).unlocked, false);
  assert.equal((await watch("s2", "section:ai")).unlocked, true);
});

test("an ad-locked exam opens once per set of ads", async () => {
  await call(SUPER, "PUT", "/exam-admin/controls/practice/math", { requiredAds: 1, hidden: false });
  assert.equal((await call("s2", "POST", "/exams/practice/math/start")).status, 409);
  await watch("s2", "exam:practice:math");
  assert.equal((await call("s2", "POST", "/exams/practice/math/start")).status, 200);
  assert.equal(store.adProgress.s2["exam:practice:math"], undefined);
});

test("ads are counted separately for each exam", async () => {
  // A student with no sitting already open: resuming one needs no new ads.
  store.users.s3 = { role: "student" };
  for (const exam of ["practice/math", "premium/p1"]) {
    await call(SUPER, "PUT", `/exam-admin/controls/${exam}`, { requiredAds: 2, hidden: false });
  }
  assert.equal((await watch("s3", "exam:premium:p1")).unlocked, false);
  assert.equal((await watch("s3", "exam:premium:p1")).unlocked, true);
  assert.equal((await watch("s3", "exam:practice:math")).watched, 1);
  assert.equal((await call("s3", "POST", "/exams/practice/math/start")).status, 409);
  await watch("s3", "exam:practice:math");
  assert.equal((await call("s3", "POST", "/exams/practice/math/start")).status, 200);
});

test("a campaign reward is paid once, after the target", async () => {
  const campaign = { title: "C", goalType: "ads", goal: 2, rewardCoins: 10, endsAt: 0, active: true };
  assert.equal((await call(SUPER, "PUT", "/ads/admin/campaigns/c1", campaign)).status, 200);
  Object.assign(store.users.s2, { coins: 5, totalEarnedCoins: 5 });
  const claim = () => call("s2", "POST", "/ads/campaigns/c1/claim");
  await watch("s2", "campaign:c1");
  assert.equal((await claim()).status, 409);
  await watch("s2", "campaign:c1");
  const results = await Promise.all([claim(), claim()]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(store.users.s2.coins, 15);
});

test("only the Super Admin adds course links; students see the active ones", async () => {
  const course = { title: "C", academy: "A", imageUrl: "", linkUrl: "https://example.com/c", active: true };
  const save = (uid: string, body: unknown) => call(uid, "PUT", "/partner-courses/new", body);
  assert.equal((await save("adm", course)).status, 403);
  assert.equal((await save(SUPER, { ...course, linkUrl: "javascript:alert(1)" })).status, 400);
  assert.equal((await save(SUPER, course)).status, 200);
  assert.equal((await save(SUPER, { ...course, active: false })).status, 200);
  assert.equal((await call("s1", "GET", "/partner-courses")).data.courses.length, 1);
  assert.equal((await call(SUPER, "GET", "/partner-courses")).data.courses.length, 2);
});

test("the admin panel is closed to everyone but the Super Admin", async () => {
  const urls: [string, string, unknown?][] = [
    ["GET", "/super/overview"],
    ["GET", "/super/users"],
    ["GET", "/super/requests"],
    ["GET", "/super/content/courses"],
    ["POST", "/super/users/s1", { action: "gift", coins: 5 }],
    ["POST", "/super/requests/withdraw/w1", { approve: true }],
    ["DELETE", "/super/content/courses/c1"],
  ];
  for (const uid of ["adm", "creator", "s1"]) {
    for (const [method, url, body] of urls) assert.equal((await call(uid, method, url, body)).status, 403, url);
  }
});

test("a withdrawal is paid once and never beyond the balance", async () => {
  Object.assign(store.users.s1, { coins: 150 });
  store.withdrawRequests = {
    w1: { uid: "s1", amount: 100, status: "pending" },
    w2: { uid: "s1", amount: 100, status: "pending" },
  };
  const decide = (id: string) => call(SUPER, "POST", `/super/requests/withdraw/${id}`, { approve: true });
  const twice = await Promise.all([decide("w1"), decide("w1")]);
  assert.deepEqual(twice.map((r) => r.status).sort(), [200, 409]);
  assert.equal(store.users.s1.coins, 50);
  assert.equal((await decide("w2")).status, 409);
  assert.equal(store.users.s1.coins, 50);
  assert.equal(store.withdrawRequests.w2.status, "rejected");
});

test("an approved exam payment opens that exam", async () => {
  store.paymentRequests = { p1: { uid: "s2", examId: "p1", amount: 20, status: "pending" } };
  assert.equal((await call(SUPER, "POST", "/super/requests/payment/p1", { approve: true })).status, 200);
  assert.equal(store.examEntries.s2.p1.approved, true);
});

test("content edits keep hidden fields, and deletes keep a copy", async () => {
  store.courses = { c1: { title: "Old", students: 7 } };
  const values = { title: "New", price: "10", type: "premium" };
  assert.equal((await call(SUPER, "PUT", "/super/content/courses/c1", { values })).status, 200);
  assert.equal(store.courses.c1.students, 7);
  assert.equal(store.courses.c1.price, 10);
  assert.equal((await call(SUPER, "PUT", "/super/content/courses/bad.id", { values })).status, 404);
  const question = { subject: "math", question: "2+2", optionA: "3", optionB: "4", correct: "2" };
  assert.equal((await call(SUPER, "PUT", "/super/content/questions/new", { values: question })).status, 200);
  assert.ok(Object.values<any>(store.questionBank.math).some((q) => q.question === "2+2" && q.correct === 1));
  assert.equal((await call(SUPER, "DELETE", "/super/content/courses/c1")).status, 200);
  assert.equal(Object.values<any>(store.adminTrash)[0].value.title, "New");
  assert.equal((await call(SUPER, "DELETE", "/super/content/settings/main")).status, 400);
});

test("the Super Admin cannot be demoted and no second one can be made", async () => {
  store.users[SUPER] = { role: "student", name: "S" };
  const save = (uid: string, role: string) =>
    call(SUPER, "POST", `/super/users/${uid}`, { action: "save", name: "N", role, coins: 1, xp: 1 });
  assert.equal((await save(SUPER, "teacher")).status, 400);
  assert.equal((await save("s1", "super_admin")).status, 400);
  assert.equal((await save("s1", "moderator")).status, 200);
});

test("admin user search returns coin balance and its configured BDT value", async () => {
  store.users.s1 = { name: "Student", coins: 12345, role: "student" };
  store.settings = { coinToTakaRate: 1000 };
  const result = await call(SUPER, "GET", "/super/users?q=Student");
  assert.equal(result.status, 200);
  assert.equal(result.data.coinToTakaRate, 1000);
  assert.equal(result.data.users[0].coins, 12345);
  assert.equal(result.data.users[0].bdtEquivalent, 12.35);
});

test("saving untouched settings keeps the website's defaults", async () => {
  delete store.platformSettings;
  const form = await call(SUPER, "GET", "/super/content/platformSettings");
  const { values } = form.data.items[0];
  assert.equal((await call(SUPER, "PUT", "/super/content/platformSettings/main", { values })).status, 200);
  assert.equal(store.platformSettings.registrationOpen, true);
  assert.equal(store.platformSettings.aiEnabled, true);
});
