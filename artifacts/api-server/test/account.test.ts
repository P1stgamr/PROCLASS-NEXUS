import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import express from "express";
import router from "../src/routes/account";
import { hasRecentAuth } from "../src/lib/firebaseAuth";
import { adminAuth, deletedUids, storageFiles, store } from "./fakeAdmin";

Object.assign(store, {
  users: {
    alice: { uid: "alice", email: "alice@example.com", name: "Alice" },
    bob: { uid: "bob", email: "bob@example.com", name: "Bob" },
  },
  publicProfiles: {
    alice: { uid: "alice", name: "Alice" },
    bob: { uid: "bob", name: "Bob" },
  },
  notifications: { alice: { notice1: { message: "private" } }, bob: { notice2: { message: "keep" } } },
  pushTokens: {
    alice: { token1: { token: "alice-token" } },
    bob: { token2: { token: "bob-token" } },
  },
  aiChats: { alice: { chat1: { title: "my chat" } } },
  aiMessages: { chat1: { message1: { content: "private conversation" } } },
  paymentRequests: {
    payment1: { uid: "alice", transactionId: "alice-transaction" },
    payment2: { uid: "bob", transactionId: "bob-transaction" },
  },
  withdrawRequests: { withdrawal1: { uid: "alice" }, withdrawal2: { uid: "bob" } },
  communityRequests: { request1: { uid: "alice" }, request2: { uid: "bob" } },
  tasks: {
    task1: { uploadedBy: "alice", title: "Alice's file" },
    task2: { uploadedBy: "bob", title: "Bob's file" },
  },
  examResults: {
    exam1: { alice: { score: 8 }, bob: { score: 9 } },
  },
  courseEnrollments: {
    course1: { alice: { status: "enrolled" }, bob: { status: "enrolled" } },
  },
  communityStudents: {
    community1: { alice: { uid: "alice" }, bob: { uid: "bob" } },
  },
  communityCourseEnrollmentCounts: {
    course1: { count: 2, students: { alice: true, bob: true } },
  },
  chats: {
    general: { messages: { mine: { uid: "alice", text: "remove" }, theirs: { uid: "bob", text: "keep" } } },
    study: { messages: { mine: { uid: "alice", text: "remove" } } },
  },
  contests: { contest1: { participants: { alice: true, bob: true } } },
  communities: {
    community1: { ownerUid: "alice", ownerEmail: "alice@example.com", name: "Study circle", logo: "community-logos/alice/logo.png" },
  },
  courses: {
    communityCourse1: { ownerUid: "alice", instructor: "Alice", title: "Algebra", students: 2 },
  },
  communityCourseContents: {
    communityCourse1: { ownerUid: "alice", modules: { module1: { title: "Basics" } } },
  },
  communityWithdrawals: {
    community1: {
      own: { ownerUid: "alice", amount: 100 },
      other: { ownerUid: "bob", amount: 200 },
    },
  },
  communityCommissionLogs: {
    community1: {
      own: { studentUid: "alice", amount: 10 },
      other: { studentUid: "bob", amount: 15 },
    },
  },
  adminLogs: {
    log1: { adminUid: "alice", adminName: "Alice", action: "user.edit", target: "bob" },
    log2: { adminUid: "bob", adminName: "Bob", action: "user.edit", target: "alice" },
  },
});

const remainingUserRoots = [
  "gifts",
  "earnings",
  "adViews",
  "adViewCounts",
  "adProgress",
  "campaignProgress",
  "examAttempts",
  "examAttemptLocks",
  "examEntries",
  "examPermissions",
  "activeExamSessions",
  "adStats",
  "adTaskProgress",
  "adUnlocks",
  "membershipRequests",
];
for (const root of remainingUserRoots) {
  store[root] = {
    alice: { privateValue: "remove" },
    bob: { privateValue: "preserve" },
  };
}

storageFiles.push(
  "profile-images/alice/avatar.png",
  "uploads/alice/lesson.pdf",
  "thumbnails/alice/lesson.png",
  "community-logos/alice/logo.png",
  "uploads/bob/keep.pdf",
  "course-thumbnails/community1/keep.png",
);

const app = express();
app.use(express.json());
app.use(router);
let server: any;
let base = "";

before(() => new Promise<void>((resolve) => {
  server = app.listen(0, () => {
    base = `http://127.0.0.1:${server.address().port}`;
    resolve();
  });
}));

after(() => server.close());

test("account deletion rejects a session without recent reauthentication", async () => {
  const response = await fetch(`${base}/account`, {
    method: "DELETE",
    headers: { "x-uid": "alice", "x-recent-auth": "false" },
  });
  assert.equal(response.status, 401);
  assert.equal(store.users.alice.email, "alice@example.com");
  assert.equal(storageFiles.includes("profile-images/alice/avatar.png"), true);
  assert.equal(deletedUids.includes("alice"), false);
});

test("recent-auth policy accepts only a valid timestamp within five minutes", () => {
  assert.equal(hasRecentAuth(995, 1000), true);
  assert.equal(hasRecentAuth(700, 1000), true);
  assert.equal(hasRecentAuth(699, 1000), false);
  assert.equal(hasRecentAuth(1001, 1000), false);
  assert.equal(hasRecentAuth(Number.NaN, 1000), false);
});

test("deletes the caller's data and preserves other accounts and shared records", async () => {
  const response = await fetch(`${base}/account`, {
    method: "DELETE",
    headers: { "x-uid": "alice" },
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { deleted: true });
  assert.equal(store.users.alice, undefined);
  assert.equal(store.publicProfiles.alice, undefined);
  assert.equal(store.notifications.alice, undefined);
  assert.equal(store.pushTokens.alice, undefined);
  assert.equal(store.pushTokens.bob.token2.token, "bob-token");
  for (const root of remainingUserRoots) {
    assert.equal(store[root].alice, undefined, `${root} should delete the requesting user's node`);
    assert.equal(store[root].bob.privateValue, "preserve", `${root} should preserve another user's node`);
  }
  assert.equal(store.aiMessages.chat1, undefined);
  assert.equal(store.paymentRequests.payment1, undefined);
  assert.equal(store.paymentRequests.payment2.uid, "bob");
  assert.equal(store.tasks.task1, undefined);
  assert.equal(store.tasks.task2.uploadedBy, "bob");
  assert.equal(store.examResults.exam1.alice, undefined);
  assert.equal(store.examResults.exam1.bob.score, 9);
  assert.equal(store.courseEnrollments.course1.alice, undefined);
  assert.equal(store.communityStudents.community1.alice, undefined);
  assert.equal(store.communityStudents.community1.bob.uid, "bob");
  assert.equal(store.communityCourseEnrollmentCounts.course1.students.alice, undefined);
  assert.equal(store.communityCourseEnrollmentCounts.course1.students.bob, true);
  assert.equal(store.chats.general.messages.mine, undefined);
  assert.equal(store.chats.general.messages.theirs.uid, "bob");
  assert.equal(store.contests.contest1.participants.alice, undefined);
  assert.equal(store.communities.community1.name, "Study circle");
  assert.equal(store.communities.community1.ownerUid, undefined);
  assert.equal(store.courses.communityCourse1.ownerUid, undefined);
  assert.equal(store.courses.communityCourse1.instructor, "Former member");
  assert.equal(store.communityCourseContents.communityCourse1.modules.module1.title, "Basics");
  assert.equal(store.communityWithdrawals.community1.own, undefined);
  assert.equal(store.communityWithdrawals.community1.other.ownerUid, "bob");
  assert.equal(store.communityCommissionLogs.community1.own, undefined);
  assert.equal(store.communityCommissionLogs.community1.other.studentUid, "bob");
  assert.equal(store.adminLogs.log1.adminUid, undefined);
  assert.equal(store.adminLogs.log1.adminName, "Former member");
  assert.equal(store.adminLogs.log1.target, "bob");
  assert.equal(store.adminLogs.log2.adminUid, "bob");
  assert.equal(storageFiles.includes("uploads/alice/lesson.pdf"), false);
  assert.equal(storageFiles.includes("uploads/bob/keep.pdf"), true);
  assert.equal(storageFiles.includes("course-thumbnails/community1/keep.png"), true);
  assert.equal(deletedUids.filter((uid) => uid === "alice").length, 1);
  assert.ok((adminAuth as any).deleteUser);
});
