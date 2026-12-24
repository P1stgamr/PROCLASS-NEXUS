import { randomUUID } from "node:crypto";
import { Router, type IRouter } from "express";
import { SavePartnerCourseBody } from "@workspace/api-zod";
import { adminDb } from "../lib/firebaseAdmin";
import { requireFirebaseAuth, type AuthenticatedRequest } from "../lib/firebaseAuth";
import { EXAM_SUPER_ADMIN_UID } from "../lib/examLogic";

/** Other academies' courses: a picture and a link. Buying happens on their side. */
const router: IRouter = Router();

router.get("/partner-courses", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  const canManage = req.firebaseUser!.uid === EXAM_SUPER_ADMIN_UID;
  const node = (await adminDb.ref("partnerCourses").get()).val() || {};
  const courses = Object.entries<any>(node)
    .map(([id, item]) => ({ imageUrl: "", ...item, id }))
    .filter((item) => canManage || item.active);
  res.json({ canManage, courses });
});

router.put("/partner-courses/:id", requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  if (req.firebaseUser!.uid !== EXAM_SUPER_ADMIN_UID) {
    res.status(403).json({ error: "শুধু Super Admin এটি করতে পারেন।" });
    return;
  }
  const id = String(req.params.id);
  const body = SavePartnerCourseBody.safeParse(req.body);
  const https = /^https:\/\/\S+$/i;
  if (
    !/^[A-Za-z0-9_-]{1,64}$/.test(id) ||
    !body.success ||
    !https.test(body.data.linkUrl) ||
    (body.data.imageUrl !== "" && !https.test(body.data.imageUrl))
  ) {
    res.status(400).json({ error: "নাম, academy ও https:// link ঠিক করে দিন।" });
    return;
  }
  await adminDb.ref(`partnerCourses/${id === "new" ? randomUUID() : id}`).set(body.data);
  res.json({ ok: true });
});

export default router;
