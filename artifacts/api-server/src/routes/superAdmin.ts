import { Router, type IRouter, type NextFunction, type Response } from "express";
import { DecideAdminRequestBody, SaveAdminContentBody, UpdateAdminUserBody } from "@workspace/api-zod";
import { adminAuth, adminDb } from "../lib/firebaseAdmin";
import { requireFirebaseAuth, type AuthenticatedRequest } from "../lib/firebaseAuth";
import { EXAM_SUPER_ADMIN_UID } from "../lib/examLogic";
import { COLLECTIONS, formatDate, formatValue, parseValue, UNSET, type Collection } from "../lib/superContent";

/** The Super Admin's panel. Every route here is closed to everyone else. */
const router: IRouter = Router();
const ROLES = ["student", "teacher", "moderator", "admin"];
const KEY = /^[A-Za-z0-9_-]{1,128}$/;

const read = async (path: string) => (await adminDb.ref(path).get()).val();
const list = (node: any) => Object.entries<any>(node || {}).map(([id, item]) => ({ ...item, id }));
const fail = (res: Response, status: number, error: string) => {
  res.status(status).json({ error });
};
const log = (action: string, target: string, details: Record<string, unknown> = {}) =>
  adminDb.ref("adminLogs").push().set({
    adminUid: EXAM_SUPER_ADMIN_UID,
    adminName: "Super Admin",
    action,
    target,
    details,
    timestamp: Date.now(),
  });
const notify = (uid: string, type: string, message: string) =>
  adminDb.ref(`notifications/${uid}`).push().set({ type, message, timestamp: Date.now(), read: false });

const superOnly = [
  requireFirebaseAuth,
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (req.firebaseUser!.uid === EXAM_SUPER_ADMIN_UID) return next();
    fail(res, 403, "শুধু Super Admin এটি করতে পারেন।");
  },
];

router.get("/super/overview", ...superOnly, async (_req, res) => {
  const [users, courses, payments, withdraws, logs] = await Promise.all(
    ["users", "courses", "paymentRequests", "withdrawRequests", "adminLogs"].map(read),
  );
  const people = list(users);
  const pending = (node: any) => list(node).filter((item) => item.status === "pending").length;
  res.json({
    stats: [
      { label: "মোট user", value: people.length },
      { label: "Student", value: people.filter((u) => u.role === "student").length },
      { label: "Teacher", value: people.filter((u) => u.role === "teacher").length },
      { label: "Course", value: list(courses).length },
      { label: "Payment বাকি", value: pending(payments) },
      { label: "Withdraw বাকি", value: pending(withdraws) },
    ],
    logs: list(logs)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 30)
      .map((item) => ({ action: String(item.action), target: String(item.target || ""), date: formatDate(item.timestamp) })),
  });
});

router.get("/super/users", ...superOnly, async (req, res) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  const [userData, configuredRate] = await Promise.all([
    read("users"),
    read("settings/coinToTakaRate"),
  ]);
  const all = Object.entries<any>(userData || {});
  const coinToTakaRate =
    Number.isFinite(Number(configuredRate)) && Number(configuredRate) > 0
      ? Number(configuredRate)
      : 1000;
  const matches = all.filter(
    ([uid, u]) =>
      !q || [uid, u.name, u.email, u.userNo, u.username].some((v) => String(v || "").toLowerCase().includes(q)),
  );
  res.json({
    total: matches.length,
    users: matches.slice(0, 50).map(([uid, u]) => ({
      uid,
      name: String(u.name || ""),
      email: String(u.email || ""),
      userNo: String(u.userNo || ""),
      role: String(u.role || "student"),
      coins: Number(u.coins) || 0,
      bdtEquivalent: Number(((Number(u.coins) || 0) / coinToTakaRate).toFixed(2)),
      xp: Number(u.xp) || 0,
      membership: String(u.membership || "free"),
      banned: u.banned === true,
      verified: u.verified === true,
    })),
    coinToTakaRate,
  });
});

router.get("/super/recipients", ...superOnly, async (req, res) => {
  const role = String(req.query.role || "all");
  const users = Object.entries<any>((await read("users")) || {});
  res.json({ uids: users.filter(([, u]) => role === "all" || u.role === role).map(([uid]) => uid) });
});

/** Membership fields written on both the private and the public profile. */
function membershipUpdates(uid: string, plan: string, planId: string | null, expiry: number | null) {
  return {
    [`users/${uid}/membership`]: plan,
    [`users/${uid}/membershipExpiry`]: expiry,
    [`users/${uid}/membershipPlanId`]: planId,
    [`users/${uid}/membershipStatus`]: expiry ? "active" : "revoked",
    [`publicProfiles/${uid}/membership`]: plan,
  };
}

router.post("/super/users/:uid", ...superOnly, async (req: AuthenticatedRequest, res) => {
  const uid = String(req.params.uid);
  const body = UpdateAdminUserBody.safeParse(req.body);
  if (!KEY.test(uid) || !body.success) return fail(res, 400, "Invalid request");
  const user = await read(`users/${uid}`);
  if (!user) return fail(res, 404, "User পাওয়া যায়নি।");
  const { action } = body.data;
  const whole = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0;

  if (action === "save") {
    const { name, role, coins, xp } = body.data;
    if (!name?.trim() || !whole(coins) || !whole(xp)) return fail(res, 400, "নাম, coin ও XP ঠিক করে দিন।");
    const nextRole = String(role || user.role || "student");
    if (nextRole !== user.role && (!ROLES.includes(nextRole) || uid === EXAM_SUPER_ADMIN_UID)) {
      return fail(res, 400, "এই role দেওয়া যাবে না।");
    }
    const values = { name: name.trim(), role: nextRole, coins, xp };
    await adminDb.ref().update(
      Object.fromEntries(
        Object.entries(values).flatMap(([key, value]) => [
          [`users/${uid}/${key}`, value],
          [`publicProfiles/${uid}/${key}`, value],
        ]),
      ),
    );
  } else if (action === "ban" || action === "unban") {
    if (uid === EXAM_SUPER_ADMIN_UID) return fail(res, 400, "নিজেকে ban করা যাবে না।");
    const banned = action === "ban";
    // Disabling the sign-in account is what actually keeps the user out.
    await adminAuth.updateUser(uid, { disabled: banned });
    if (banned) await adminAuth.revokeRefreshTokens(uid);
    await adminDb.ref(`users/${uid}/banned`).set(banned);
  } else if (action === "verify") {
    await adminDb.ref(`users/${uid}/verified`).set(true);
  } else if (action === "gift") {
    const coins = body.data.coins;
    if (!whole(coins) || !coins) return fail(res, 400, "Coin সংখ্যা দিন।");
    await adminDb.ref(`gifts/${uid}`).push().set({
      coins,
      message: body.data.message?.trim() || "Admin থেকে বিশেষ উপহার",
      sentAt: Date.now(),
      claimed: false,
      senderName: "Admin",
    });
    await notify(uid, "gift", "আপনার জন্য gift এসেছে! Gifts page-এ claim করুন।");
  } else if (action === "grant") {
    const planId = String(body.data.planId || "");
    const plan = KEY.test(planId) ? await read(`membershipPlans/${planId}`) : null;
    if (!plan) return fail(res, 400, "Plan বেছে নিন।");
    const expiry = Date.now() + (Number(plan.durationDays) || 30) * 86_400_000;
    await adminDb.ref().update(membershipUpdates(uid, String(plan.name), planId, expiry));
  } else {
    await adminDb.ref().update(membershipUpdates(uid, "free", null, null));
  }
  await log(`user.${action}`, uid, { coins: body.data.coins ?? null, role: body.data.role ?? null });
  res.json({ ok: true });
});

router.get("/super/requests", ...superOnly, async (_req, res) => {
  const [payments, withdraws, memberships, communities, communityWithdrawals, users] = await Promise.all(
    ["paymentRequests", "withdrawRequests", "membershipRequests", "communityRequests", "communityWithdrawals", "users"].map(read),
  );
  const pending = (node: any) => list(node).filter((item) => item.status === "pending");
  const who = (uid: string) => String(users?.[uid]?.name || uid);
  const item = (kind: string, id: string, title: string, ...detail: unknown[]) => ({
    kind,
    id,
    title,
    detail: detail.filter(Boolean).join(" · "),
  });
  res.json({
    requests: [
      ...pending(payments).map((r) =>
        item(
          r.type === "course" && r.sellerType === "community" ? "course-payment" : "payment",
          r.id,
          `${who(r.uid)} — ৳${r.amount}`,
          r.examTitle || r.courseTitle,
          r.bkashNumber && `bKash ${r.bkashNumber}`,
          (r.transactionId || r.txnId) && `TxID ${r.transactionId || r.txnId}`,
        ),
      ),
      ...pending(withdraws).map((r) =>
        item("withdraw", r.id, `${who(r.uid)} — ${r.amount} coin তুলতে চান`, r.method, r.bkashNumber && `bKash ${r.bkashNumber}`, r.number, `এখন আছে ${Number(users?.[r.uid]?.coins) || 0}`),
      ),
      ...pending(memberships).map((r) =>
        item("membership", r.id, `${who(r.uid)} — ${r.planName || r.planId}`, r.amount && `৳${r.amount}`, r.bkashNumber && `bKash ${r.bkashNumber}`, (r.transactionId || r.txnId) && `TxID ${r.transactionId || r.txnId}`),
      ),
      ...pending(communities).map((r) => item("community", r.id, String(r.name), r.userName, r.userEmail, r.description)),
      ...Object.entries<any>(communityWithdrawals || {}).flatMap(([communityId, node]) =>
        pending(node).map((r) =>
          item("community-withdrawal", `${communityId}~${r.id}`, `${r.communityName || communityId} — ৳${r.amount}`, r.bkashNumber && `bKash ${r.bkashNumber}`),
        ),
      ),
    ],
  });
});

/** Moves a pending request to its final status; false if someone already did. */
async function claim(path: string, status: string) {
  const result = await adminDb.ref(`${path}/status`).transaction((current) => {
    if (current === null) return null;
    return current === "pending" ? status : undefined;
  });
  return result.committed && result.snapshot.val() === status;
}

router.post("/super/requests/:kind/:id", ...superOnly, async (req: AuthenticatedRequest, res) => {
  const kind = String(req.params.kind);
  const id = String(req.params.id);
  const body = DecideAdminRequestBody.safeParse(req.body);
  const node = {
    payment: "paymentRequests",
    withdraw: "withdrawRequests",
    membership: "membershipRequests",
    community: "communityRequests",
  }[kind];
  if (!node || !KEY.test(id) || !body.success) return fail(res, 400, "Invalid request");
  const path = `${node}/${id}`;
  const request = await read(path);
  if (!request) return fail(res, 404, "Request পাওয়া যায়নি।");
  const { approve } = body.data;
  const uid = String(request.uid || "");
  if (!KEY.test(uid)) return fail(res, 409, "Request-এর user ঠিক নেই।");
  if (approve && kind === "payment" && !KEY.test(String(request.examId || ""))) {
    return fail(res, 409, "এই payment কোন exam-এর তা লেখা নেই।");
  }
  if (!(await claim(path, approve ? "approved" : "rejected"))) {
    return fail(res, 409, "Request-টি আগেই প্রক্রিয়া করা হয়েছে।");
  }
  await adminDb.ref(`${path}/processedAt`).set(Date.now());

  if (!approve) {
    await notify(uid, "system", "আপনার request বাতিল করা হয়েছে।");
  } else if (kind === "payment") {
    await adminDb.ref(`examEntries/${uid}/${request.examId}`).update({ approved: true, paidAt: Date.now() });
    await notify(uid, "contest", `Payment অনুমোদিত! "${request.examTitle}" পরীক্ষা এখন খোলা।`);
  } else if (kind === "withdraw") {
    const amount = Number(request.amount);
    const debit = await adminDb.ref(`users/${uid}/coins`).transaction((current) => {
      if (current === null) return null;
      const coins = Number(current);
      return amount > 0 && coins >= amount ? coins - amount : undefined;
    });
    if (!debit.committed || debit.snapshot.val() === null) {
      await adminDb.ref(path).update({ status: "rejected", rejectionReason: "Insufficient balance" });
      await notify(uid, "system", "Balance কম থাকায় withdraw বাতিল হয়েছে।");
      return fail(res, 409, "User-এর balance কম, তাই বাতিল করা হয়েছে।");
    }
    await notify(uid, "coin", `৳${amount} bKash-এ পাঠানো হয়েছে।`);
  } else if (kind === "membership") {
    const planId = String(request.planId || "silver");
    const plan = KEY.test(planId) ? await read(`membershipPlans/${planId}`) : null;
    const days = Number(plan?.durationDays || request.durationDays) || 30;
    await adminDb.ref().update(membershipUpdates(uid, planId, planId, Date.now() + days * 86_400_000));
    await notify(uid, "system", `Membership চালু হয়েছে: ${request.planName || "premium"}`);
  } else {
    const community = adminDb.ref("communities").push();
    await community.set({
      ownerUid: uid,
      name: String(request.name || "Community"),
      description: String(request.description || ""),
      logo: request.logo || null,
      status: "active",
      commissionRate: 5,
      specialBenefits: { featured: false, verified: false, priority: false },
      createdAt: Date.now(),
    });
    await adminDb.ref().update({
      [`${path}/communityId`]: community.key,
      [`users/${uid}/communityId`]: community.key,
      [`users/${uid}/communityName`]: String(request.name || "Community"),
      [`users/${uid}/communityLogo`]: request.logo || null,
    });
  }
  await log(`${kind}.${approve ? "approve" : "reject"}`, id, { uid });
  res.json({ ok: true });
});

const collectionFor = (name: string): Collection | undefined =>
  Object.hasOwn(COLLECTIONS, name) ? COLLECTIONS[name] : undefined;

/** The stored node as a flat form, matching the collection's fields. */
function toValues(name: string, collection: Collection, item: any) {
  let source: any = { ...UNSET[name], ...item };
  source.duration ??= source.durationMinutes;
  if (name === "questions") {
    const [optionA, optionB, optionC, optionD] = item.options || [];
    source = { ...source, optionA, optionB, optionC, optionD, correct: Number(item.correct ?? 0) + 1 };
  } else if (name === "settings") {
    const cooldown = item.withdrawalCooldown || {};
    source = {
      ...source,
      cooldownActive: cooldown.active,
      cooldownStart: cooldown.startAt,
      cooldownEnd: cooldown.endAt,
      cooldownReason: cooldown.reason,
    };
  }
  return Object.fromEntries(collection.fields.map((field) => [field.key, formatValue(field, source[field.key])]));
}

/** Settings are one record each, edited as a single item. */
const SINGLE = new Set(["platformSettings", "settings"]);

router.get("/super/content/:collection", ...superOnly, async (req, res) => {
  const name = String(req.params.collection);
  const collection = collectionFor(name);
  if (!collection) return fail(res, 404, "Unknown section");
  const node = (await read(collection.path)) || {};
  let rows: [string, any][] = Object.entries(node);
  if (SINGLE.has(name)) rows = [["main", node]];
  if (name === "questions") {
    rows = Object.entries<any>(node).flatMap(([subject, questions]) =>
      Object.entries<any>(questions || {}).map(([id, q]): [string, any] => [`${subject}~${id}`, { ...q, subject }]),
    );
  }
  res.json({
    title: collection.title,
    canCreate: collection.canCreate,
    canDelete: collection.canDelete,
    fields: collection.fields.map((field) => ({ options: [], required: false, ...field })),
    items: rows.map(([id, item]) => ({
      id,
      label: SINGLE.has(name) ? collection.title : String(item.title || item.name || item.question || id),
      values: toValues(name, collection, item),
    })),
  });
});

/** Database path for one item, or null if the id is not acceptable. */
function itemPath(name: string, collection: Collection, id: string) {
  if (SINGLE.has(name)) return id === "main" ? collection.path : null;
  const parts = id.split("~");
  if (parts.length !== (name === "questions" ? 2 : 1) || !parts.every((part) => KEY.test(part))) return null;
  return `${collection.path}/${parts.join("/")}`;
}

router.put("/super/content/:collection/:id", ...superOnly, async (req, res) => {
  const name = String(req.params.collection);
  const id = String(req.params.id);
  const collection = collectionFor(name);
  const body = SaveAdminContentBody.safeParse(req.body);
  if (!collection || !body.success) return fail(res, 400, "Invalid request");
  const creating = id === "new";
  if (creating && !collection.canCreate) return fail(res, 400, "এখানে নতুন যোগ করা যায় না।");

  let values: Record<string, any>;
  try {
    values = Object.fromEntries(
      collection.fields.flatMap((field) => {
        const raw = body.data.values[field.key] ?? "";
        const value = parseValue(field, raw);
        // An empty number or date box leaves whatever is stored.
        const skip = !raw.trim() && (field.type === "number" || field.type === "date");
        return skip ? [] : [[field.key, value]];
      }),
    );
  } catch (error) {
    return fail(res, 400, (error as Error).message);
  }
  for (const key of ["thumbnail"]) {
    if (values[key] && !/^https:\/\/\S+$/i.test(values[key])) return fail(res, 400, "ছবির link https:// দিয়ে দিন।");
  }

  let path = creating ? null : itemPath(name, collection, id);
  if (!creating && (!path || !(SINGLE.has(name) || (await read(path))))) return fail(res, 404, "পাওয়া যায়নি।");

  if (name === "questions") {
    const { subject, optionA, optionB, optionC, optionD, correct, ...rest } = values;
    const options = [optionA, optionB, optionC, optionD].filter(Boolean);
    if (!Number.isInteger(correct) || correct < 1 || correct > options.length) {
      return fail(res, 400, "সঠিক option-এর নম্বর ঠিক নয়।");
    }
    if (!creating && !id.startsWith(`${subject}~`)) return fail(res, 400, "প্রশ্নের বিষয় বদলানো যায় না।");
    values = { ...rest, options, correct: correct - 1, points: 1 };
    path ??= `questionBank/${subject}/${adminDb.ref("questionBank").push().key}`;
  } else if (name === "settings") {
    const { motivationThreshold, cooldownActive, cooldownStart = 0, cooldownEnd = 0, cooldownReason } = values;
    if (!Number.isSafeInteger(motivationThreshold) || motivationThreshold <= 0) {
      return fail(res, 400, "Motivation threshold ঠিক করে দিন।");
    }
    if (cooldownActive && (!cooldownReason || cooldownEnd <= cooldownStart)) {
      return fail(res, 400, "বন্ধ রাখতে শুরু, শেষ ও কারণ দিন।");
    }
    values = {
      motivationThreshold,
      withdrawalCooldown: { active: cooldownActive, startAt: cooldownStart, endAt: cooldownEnd, reason: cooldownReason },
    };
  } else if (name === "modelTests" || name === "quizSchedules" || name === "premiumExams") {
    if (values.duration) values.durationMinutes = values.duration;
  }
  path ??= `${collection.path}/${adminDb.ref(collection.path).push().key}`;
  // update() keeps any stored fields this form does not show.
  await adminDb.ref(path).update({
    ...(creating ? collection.defaults?.() : {}),
    ...values,
    updatedAt: Date.now(),
  });
  await log(`${name}.${creating ? "create" : "edit"}`, path);
  res.json({ ok: true });
});

router.delete("/super/content/:collection/:id", ...superOnly, async (req, res) => {
  const name = String(req.params.collection);
  const id = String(req.params.id);
  const collection = collectionFor(name);
  const path = collection?.canDelete ? itemPath(name, collection, id) : null;
  if (!path) return fail(res, 400, "এটি মোছা যাবে না।");
  const previous = await read(path);
  if (!previous) return fail(res, 404, "পাওয়া যায়নি।");
  // A copy is kept so a mistaken delete can be restored from the database.
  await adminDb.ref("adminTrash").push().set({ path, value: previous, deletedAt: Date.now() });
  await adminDb.ref(path).remove();
  await log(`${name}.delete`, path);
  res.json({ ok: true });
});

export default router;
