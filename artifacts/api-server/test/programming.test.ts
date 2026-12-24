import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import express from "express";
import router from "../src/routes/programming";
import { store } from "./fakeAdmin";

Object.assign(store, {
  users: {
    student: { role: "student", xp: 100 },
    teacher: { role: "teacher", xp: 10 },
    banned: { role: "student", xp: 5, banned: true },
  },
  publicProfiles: { student: { role: "student", xp: 100 } },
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

async function call(uid: string, body: unknown) {
  const response = await fetch(`${base}/programming/awards`, {
    method: "POST",
    headers: { "x-uid": uid, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: response.status, data: (await response.json()) as any };
}

test("programming XP is server-priced and can be awarded only once", async () => {
  const first = await call("student", { problemId: "p1", xp: 999999 });
  assert.equal(first.status, 200);
  assert.deepEqual(first.data, {
    awarded: true,
    alreadyAwarded: false,
    xpAwarded: 50,
    totalXp: 150,
    solvedProblemCount: 1,
  });
  assert.equal(store.users.student.xp, 150);
  assert.equal(store.publicProfiles.student.xp, 150);

  const retry = await call("student", { problemId: "p1" });
  assert.equal(retry.status, 200);
  assert.equal(retry.data.awarded, false);
  assert.equal(retry.data.alreadyAwarded, true);
  assert.equal(retry.data.xpAwarded, 0);
  assert.equal(store.users.student.xp, 150);
});

test("only active student accounts can claim a known problem", async () => {
  assert.equal((await call("teacher", { problemId: "p1" })).status, 403);
  assert.equal((await call("banned", { problemId: "p1" })).status, 403);
  assert.equal((await call("missing", { problemId: "p1" })).status, 404);
  assert.equal((await call("student", { problemId: "not-a-problem" })).status, 404);
  assert.equal((await call("student", {})).status, 400);
});
