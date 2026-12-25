type SnapshotLike = {
  val(): unknown;
  exists(): boolean;
};

type DatabaseQueryLike = {
  get(): Promise<SnapshotLike>;
  equalTo(value: string): DatabaseQueryLike;
};

type DatabaseReferenceLike = {
  get(): Promise<SnapshotLike>;
  remove(): Promise<void>;
  update(values: Record<string, unknown>): Promise<void>;
  orderByChild(child: string): DatabaseQueryLike;
};

type DatabaseLike = {
  ref(path?: string): DatabaseReferenceLike;
};

type StorageFileLike = {
  delete(): Promise<unknown>;
};

type StorageBucketLike = {
  getFiles(options: { prefix: string }): Promise<[StorageFileLike[], unknown?, unknown?]>;
};

const USER_ROOTS = [
  "users",
  "publicProfiles",
  "notifications",
  "pushTokens",
  "aiChats",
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
] as const;

const USER_STORAGE_PREFIXES = [
  "profile-images",
  "uploads",
  "thumbnails",
  "community-logos",
] as const;

const CHAT_CHANNELS = ["general", "study", "coding", "contest"] as const;

function asRecord(value: unknown): Record<string, any> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, any>
    : {};
}

function assertSafeUid(uid: string): void {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) {
    throw new Error("Authenticated account identifier is invalid");
  }
}

async function addMatchingChildren(
  db: DatabaseLike,
  updates: Record<string, unknown>,
  rootPath: string,
  field: string,
  uid: string,
): Promise<void> {
  const snapshot = await db.ref(rootPath).orderByChild(field).equalTo(uid).get();
  const matches = asRecord(snapshot.val());
  for (const key of Object.keys(matches)) {
    updates[`${rootPath}/${key}`] = null;
  }
}

async function addUidKeyedChildren(
  db: DatabaseLike,
  updates: Record<string, unknown>,
  rootPath: string,
  uid: string,
): Promise<void> {
  const snapshot = await db.ref(rootPath).get();
  const records = asRecord(snapshot.val());
  for (const key of Object.keys(records)) {
    if (Object.prototype.hasOwnProperty.call(asRecord(records[key]), uid)) {
      updates[`${rootPath}/${key}/${uid}`] = null;
    }
  }
}

async function addUidKeysUnderChild(
  db: DatabaseLike,
  updates: Record<string, unknown>,
  rootPath: string,
  childPath: string,
  uid: string,
): Promise<void> {
  const snapshot = await db.ref(rootPath).get();
  const records = asRecord(snapshot.val());
  for (const key of Object.keys(records)) {
    const child = asRecord(records[key]?.[childPath]);
    if (Object.prototype.hasOwnProperty.call(child, uid)) {
      updates[`${rootPath}/${key}/${childPath}/${uid}`] = null;
    }
  }
}

async function anonymizeMatchingChildren(
  db: DatabaseLike,
  updates: Record<string, unknown>,
  rootPath: string,
  field: string,
  uid: string,
): Promise<void> {
  const snapshot = await db.ref(rootPath).orderByChild(field).equalTo(uid).get();
  for (const key of Object.keys(asRecord(snapshot.val()))) {
    updates[`${rootPath}/${key}/${field}`] = null;
    updates[`${rootPath}/${key}/adminName`] = "Former member";
  }
}

async function deleteOwnedStorageFiles(bucket: StorageBucketLike, uid: string): Promise<void> {
  for (const prefix of USER_STORAGE_PREFIXES) {
    const [files] = await bucket.getFiles({ prefix: `${prefix}/${uid}/` });
    for (const file of files) {
      await file.delete();
    }
  }
}

/**
 * Removes account-scoped records and only matching user entries from shared
 * collections. Public community/course content is retained, with its account
 * ownership reference detached so other users' access and records survive.
 */
export async function deleteAccountOwnedData(
  uid: string,
  db: DatabaseLike,
  bucket: StorageBucketLike,
): Promise<void> {
  assertSafeUid(uid);
  await deleteOwnedStorageFiles(bucket, uid);

  const updates: Record<string, unknown> = {};
  for (const root of USER_ROOTS) {
    updates[`${root}/${uid}`] = null;
  }

  const aiChatsSnapshot = await db.ref(`aiChats/${uid}`).get();
  for (const chatId of Object.keys(asRecord(aiChatsSnapshot.val()))) {
    updates[`aiMessages/${chatId}`] = null;
  }

  await Promise.all([
    addMatchingChildren(db, updates, "paymentRequests", "uid", uid),
    addMatchingChildren(db, updates, "withdrawRequests", "uid", uid),
    addMatchingChildren(db, updates, "communityRequests", "uid", uid),
    addMatchingChildren(db, updates, "tasks", "uploadedBy", uid),
    anonymizeMatchingChildren(db, updates, "adminLogs", "adminUid", uid),
    addUidKeyedChildren(db, updates, "examResults", uid),
    addUidKeyedChildren(db, updates, "courseEnrollments", uid),
    addUidKeyedChildren(db, updates, "communityStudents", uid),
    addUidKeysUnderChild(db, updates, "communityCourseEnrollmentCounts", "students", uid),
  ]);

  for (const channel of CHAT_CHANNELS) {
    const messagesSnapshot = await db.ref(`chats/${channel}/messages`).get();
    for (const [messageId, message] of Object.entries(asRecord(messagesSnapshot.val()))) {
      if (message?.uid === uid) {
        updates[`chats/${channel}/messages/${messageId}`] = null;
      }
    }
  }

  const contestsSnapshot = await db.ref("contests").get();
  for (const contestId of Object.keys(asRecord(contestsSnapshot.val()))) {
    updates[`contests/${contestId}/participants/${uid}`] = null;
  }

  const communitiesSnapshot = await db.ref("communities").get();
  for (const [communityId, community] of Object.entries(asRecord(communitiesSnapshot.val()))) {
    if (community?.ownerUid === uid) {
      updates[`communities/${communityId}/ownerUid`] = null;
      updates[`communities/${communityId}/ownerEmail`] = null;
      updates[`communities/${communityId}/ownerName`] = null;
      updates[`communities/${communityId}/logo`] = null;
    }
  }

  const coursesSnapshot = await db.ref("courses").get();
  for (const [courseId, course] of Object.entries(asRecord(coursesSnapshot.val()))) {
    if (course?.ownerUid === uid) {
      updates[`courses/${courseId}/ownerUid`] = null;
      updates[`courses/${courseId}/instructor`] = "Former member";
    }
  }

  const courseContentsSnapshot = await db.ref("communityCourseContents").get();
  for (const [courseId, contents] of Object.entries(asRecord(courseContentsSnapshot.val()))) {
    if (contents?.ownerUid === uid) {
      updates[`communityCourseContents/${courseId}/ownerUid`] = null;
    }
  }

  const communityWithdrawalsSnapshot = await db.ref("communityWithdrawals").get();
  for (const [communityId, requests] of Object.entries(asRecord(communityWithdrawalsSnapshot.val()))) {
    for (const [requestId, request] of Object.entries(asRecord(requests))) {
      if (request?.ownerUid === uid || request?.uid === uid) {
        updates[`communityWithdrawals/${communityId}/${requestId}`] = null;
      }
    }
  }

  const commissionLogsSnapshot = await db.ref("communityCommissionLogs").get();
  for (const [communityId, logs] of Object.entries(asRecord(commissionLogsSnapshot.val()))) {
    for (const [logId, log] of Object.entries(asRecord(logs))) {
      if (log?.uid === uid || log?.studentUid === uid) {
        updates[`communityCommissionLogs/${communityId}/${logId}`] = null;
      }
    }
  }

  if (Object.keys(updates).length > 0) {
    await db.ref().update(updates);
  }
}
