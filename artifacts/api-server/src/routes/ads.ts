import { randomUUID } from "node:crypto";
import { Router, type IRouter, type Response } from "express";
import { SaveAdBody, SaveAdCampaignBody, SaveAdGateBody, StartAdViewBody } from "@workspace/api-zod";
import { adminDb } from "../lib/firebaseAdmin";
import { requireFirebaseAuth, type AuthenticatedRequest } from "../lib/firebaseAuth";
import { EXAM_SUPER_ADMIN_UID } from "../lib/examLogic";
import { creditCoins } from "./rewardedAds";

const router: IRouter = Router();
const EXEMPT_ROLES = new Set(["admin", "super_admin", "owner"]);
/** An exam unlock is also used up as soon as the attempt starts. */
const EXAM_UNLOCK_HOURS = 1;
export const SECTION_PLACEMENTS = ["courses", "course", "competitions", "ai", "leaderboard"];
const PLACEMENT = /^(section:[a-z]{2,30}|exam:[a-z]{2,10}:[A-Za-z0-9_-]{1,128}|campaign:[A-Za-z0-9_-]{1,64})$/;
const ID = /^[A-Za-z0-9_-]{1,64}$/;

const read = async (path: string) => (await adminDb.ref(path).get()).val();
const fail = (res: Response, status: number, error: string) => {
  res.status(status).json({ error });
};

export async function isAdExempt(uid: string) {
  if (uid === EXAM_SUPER_ADMIN_UID) return true;
  return EXEMPT_ROLES.has(String((await read(`users/${uid}/role`)) || "").toLowerCase());
}

async function getGate(placement: string): Promise<{ required: number; unlockHours: number }> {
  const [type, ...rest] = placement.split(":");
  if (type === "exam") {
    const controls = await read(`examControls/${rest.join(":")}`);
    return { required: Number(controls?.requiredAds) || 0, unlockHours: EXAM_UNLOCK_HOURS };
  }
  if (type !== "section") return { required: 0, unlockHours: 0 };
  const gate = await read(`appGates/${rest[0]}`);
  return { required: Number(gate?.required) || 0, unlockHours: Number(gate?.unlockHours) || 24 };
}

export async function gateStatus(uid: string, placement: string) {
  const [{ required }, progress, exempt, ads] = await Promise.all([
    getGate(placement),
    read(`adProgress/${uid}/${placement}`),
    isAdExempt(uid),
    read("appAds"),
  ]);
  // With no active ad nothing can be watched, so nobody is locked out.
  const available = Object.values<any>(ads || {}).some((ad) => ad.active);
  const unlocked =
    exempt || required === 0 || !available || Number(progress?.unlockedUntil) > Date.now();
  return {
    required,
    watched: Number(progress?.watched) || 0,
    unlocked,
    available,
  };
}

router.get("/ads/gate", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  const placement = String(req.query.placement || "");
  if (!PLACEMENT.test(placement)) return fail(res, 400, "Invalid placement");
  res.json(await gateStatus(req.firebaseUser!.uid, placement));
});

router.post("/ads/views", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  const uid = req.firebaseUser!.uid;
  const body = StartAdViewBody.safeParse(req.body);
  if (!body.success || !PLACEMENT.test(body.data.placement)) return fail(res, 400, "Invalid placement");
  const ads = Object.entries<any>((await read("appAds")) || {}).filter(([, ad]) => ad.active);
  if (!ads.length) return fail(res, 409, "এখন কোনো ad নেই। পরে আবার চেষ্টা করুন।");
  // Rotate through the active ads.
  const seen = Number(await read(`adViewCounts/${uid}`)) || 0;
  const [adId, ad] = ads[seen % ads.length];
  const viewId = randomUUID();
  // Only one view per user can be open, so ads cannot be watched in parallel.
  await adminDb.ref(`adViews/${uid}`).set({
    viewId,
    adId,
    placement: body.data.placement,
    seconds: ad.seconds,
    startedAt: Date.now(),
  });
  res.json({
    viewId,
    title: ad.title,
    imageUrl: ad.imageUrl || "",
    linkUrl: ad.linkUrl || "",
    seconds: ad.seconds,
  });
});

async function activeCampaigns() {
  const now = Date.now();
  return Object.entries<any>((await read("appCampaigns")) || {}).filter(
    ([, c]) => c.active && (!c.endsAt || c.endsAt > now),
  );
}

router.post("/ads/views/:viewId/complete", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  const uid = req.firebaseUser!.uid;
  const viewId = String(req.params.viewId);
  const view = await read(`adViews/${uid}`);
  if (!view || view.viewId !== viewId || view.done) return fail(res, 409, "এই ad আর গণনা করা যাবে না।");
  if (Date.now() - view.startedAt < view.seconds * 1000 - 500) {
    return fail(res, 409, "Ad পুরোটা দেখুন।");
  }
  const claim = await adminDb.ref(`adViews/${uid}`).transaction((current) => {
    if (current === null) return null;
    return current.viewId === viewId && !current.done ? { ...current, done: true } : undefined;
  });
  if (!claim.committed || !claim.snapshot.val()?.done) return fail(res, 409, "এই ad আর গণনা করা যাবে না।");

  await adminDb.ref(`adViewCounts/${uid}`).transaction((value) => Number(value || 0) + 1);
  for (const [id, campaign] of await activeCampaigns()) {
    if (campaign.goalType === "ads") {
      await adminDb.ref(`campaignProgress/${uid}/${id}/ads`).transaction((value) => Number(value || 0) + 1);
    }
  }
  const { required, unlockHours } = await getGate(view.placement);
  if (required > 0) {
    await adminDb.ref(`adProgress/${uid}/${view.placement}`).transaction((value: any) => {
      const watched = Number(value?.watched || 0) + 1;
      return watched >= required
        ? { watched: 0, unlockedUntil: Date.now() + unlockHours * 3_600_000 }
        : { watched, unlockedUntil: Number(value?.unlockedUntil) || 0 };
    });
  }
  res.json(await gateStatus(uid, view.placement));
});

async function campaignCount(uid: string, id: string, campaign: any) {
  if (campaign.goalType === "ads") return Number(await read(`campaignProgress/${uid}/${id}/ads`)) || 0;
  return Object.values<any>((await read(`examAttempts/${uid}`)) || {}).filter(
    (a) => a.submittedAt >= campaign.createdAt && (!campaign.endsAt || a.submittedAt <= campaign.endsAt),
  ).length;
}

router.get("/ads/campaigns", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  const uid = req.firebaseUser!.uid;
  const campaigns = await Promise.all(
    (await activeCampaigns()).map(async ([id, c]) => ({
      id,
      title: c.title,
      goalType: c.goalType,
      goal: c.goal,
      rewardCoins: c.rewardCoins,
      endsAt: c.endsAt || 0,
      progress: Math.min(await campaignCount(uid, id, c), c.goal),
      claimed: Boolean(await read(`campaignProgress/${uid}/${id}/claimedAt`)),
    })),
  );
  res.json({ campaigns });
});

router.post("/ads/campaigns/:campaignId/claim", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  const uid = req.firebaseUser!.uid;
  const id = String(req.params.campaignId);
  const campaign = (await activeCampaigns()).find(([key]) => key === id)?.[1];
  if (!campaign) return fail(res, 404, "Campaign শেষ হয়ে গেছে।");
  if (String((await read(`users/${uid}/role`)) || "").toLowerCase() !== "student") {
    return fail(res, 403, "পুরস্কার শুধু student account-এর জন্য।");
  }
  if ((await campaignCount(uid, id, campaign)) < campaign.goal) return fail(res, 409, "Target এখনো পূরণ হয়নি।");
  const claimRef = adminDb.ref(`campaignProgress/${uid}/${id}/claimedAt`);
  const claim = await claimRef.transaction((value) => (value ? undefined : Date.now()));
  if (!claim.committed) return fail(res, 409, "পুরস্কার আগেই নেওয়া হয়েছে।");
  try {
    await creditCoins(uid, campaign.rewardCoins, `Campaign reward: ${campaign.title}`);
  } catch (error) {
    await claimRef.remove();
    throw error;
  }
  res.json({ ok: true });
});

function superOnly(req: AuthenticatedRequest, res: Response) {
  if (req.firebaseUser!.uid === EXAM_SUPER_ADMIN_UID) return true;
  fail(res, 403, "শুধু Super Admin এটি করতে পারেন।");
  return false;
}

const list = (node: any) => Object.entries<any>(node || {}).map(([id, item]) => ({ id, ...item }));

router.get("/ads/admin", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  if (!superOnly(req, res)) return;
  const [ads, gates, campaigns] = await Promise.all([read("appAds"), read("appGates"), read("appCampaigns")]);
  res.json({
    ads: list(ads).map((ad) => ({ imageUrl: "", linkUrl: "", ...ad })),
    gates: SECTION_PLACEMENTS.map((section) => ({
      section,
      required: Number(gates?.[section]?.required) || 0,
      unlockHours: Number(gates?.[section]?.unlockHours) || 24,
    })),
    campaigns: list(campaigns).map((c) => ({ ...c, endsAt: c.endsAt || 0 })),
  });
});

const isWebUrl = (value: string) => value === "" || /^https:\/\/\S+$/i.test(value);

router.put("/ads/admin/ads/:id", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  if (!superOnly(req, res)) return;
  const id = String(req.params.id);
  const body = SaveAdBody.safeParse(req.body);
  if (!ID.test(id) || !body.success) return fail(res, 400, "Ad-এর তথ্য ঠিক করে দিন।");
  const { imageUrl, linkUrl } = body.data;
  if (!isWebUrl(imageUrl) || !isWebUrl(linkUrl) || (!imageUrl && !linkUrl)) {
    return fail(res, 400, "ছবি বা link দিন; দুটোই https:// দিয়ে শুরু হবে।");
  }
  await adminDb.ref(`appAds/${id === "new" ? randomUUID() : id}`).set(body.data);
  res.json({ ok: true });
});

router.put("/ads/admin/gates/:section", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  if (!superOnly(req, res)) return;
  const section = String(req.params.section);
  const body = SaveAdGateBody.safeParse(req.body);
  if (!SECTION_PLACEMENTS.includes(section) || !body.success) return fail(res, 400, "Invalid gate");
  await adminDb.ref(`appGates/${section}`).set(body.data);
  res.json({ ok: true });
});

router.put("/ads/admin/campaigns/:id", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  if (!superOnly(req, res)) return;
  const id = String(req.params.id);
  const body = SaveAdCampaignBody.safeParse(req.body);
  if (!ID.test(id) || !body.success) return fail(res, 400, "Campaign-এর তথ্য ঠিক করে দিন।");
  const key = id === "new" ? randomUUID() : id;
  const createdAt = Number(await read(`appCampaigns/${key}/createdAt`)) || Date.now();
  await adminDb.ref(`appCampaigns/${key}`).set({ ...body.data, createdAt });
  res.json({ ok: true });
});

export default router;
