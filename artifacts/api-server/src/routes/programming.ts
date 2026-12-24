import { Router, type IRouter } from "express";
import {
  AwardProgrammingXpBody,
  AwardProgrammingXpResponse,
} from "@workspace/api-zod";
import { adminDb } from "../lib/firebaseAdmin";
import {
  applyProgrammingAward,
  type ProgrammingAwardProfile,
} from "../lib/programmingAward";
import { requireFirebaseAuth, type AuthenticatedRequest } from "../lib/firebaseAuth";

const router: IRouter = Router();

const PROBLEM_REWARDS: Record<string, number> = {
  p1: 50,
  p2: 50,
  p3: 60,
  p4: 80,
  p5: 80,
  p6: 120,
  p7: 150,
};

function countSolved(value: unknown): number {
  if (!value || typeof value !== "object" || Array.isArray(value)) return 0;
  return Object.values(value as Record<string, unknown>).filter((solved) => solved === true).length;
}

router.post(
  "/programming/awards",
  requireFirebaseAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const parsed = AwardProgrammingXpBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "A valid problemId is required" });
      return;
    }

    const { problemId } = parsed.data;
    const reward = PROBLEM_REWARDS[problemId];
    if (reward === undefined) {
      res.status(404).json({ error: "Programming problem not found" });
      return;
    }

    const uid = req.firebaseUser!.uid;
    const userRef = adminDb.ref(`users/${uid}`);
    try {
      const transaction = await userRef.transaction((current) => {
        const decision = applyProgrammingAward(
          current as ProgrammingAwardProfile | null,
          problemId,
          reward,
        );
        return decision.kind === "awarded" ? decision.profile : undefined;
      });

      const profile = transaction.snapshot.val() as ProgrammingAwardProfile | null;
      if (!profile) {
        res.status(404).json({ error: "Student profile not found" });
        return;
      }
      if (
        profile.role !== "student" ||
        profile.banned === true ||
        profile.suspended === true
      ) {
        res.status(403).json({ error: "Only active student accounts can claim XP" });
        return;
      }

      const solved = profile.programmingSolved as Record<string, unknown> | undefined;
      const alreadyAwarded = !transaction.committed && solved?.[problemId] === true;
      if (!transaction.committed && !alreadyAwarded) {
        res.status(409).json({ error: "The programming XP award could not be applied" });
        return;
      }

      const totalXp =
        typeof profile.xp === "number" && Number.isFinite(profile.xp) && profile.xp >= 0
          ? Math.floor(profile.xp)
          : 0;
      const publicProfileRef = adminDb.ref(`publicProfiles/${uid}`);
      const publicProfile = await publicProfileRef.get();
      if (publicProfile.exists()) {
        await publicProfileRef.update({ xp: totalXp });
      }

      const response = AwardProgrammingXpResponse.parse({
        awarded: transaction.committed,
        alreadyAwarded,
        xpAwarded: transaction.committed ? reward : 0,
        totalXp,
        solvedProblemCount: countSolved(solved),
      });
      res.json(response);
    } catch (error) {
      req.log?.error?.({ err: error }, "Could not apply programming XP award");
      res.status(500).json({ error: "Could not apply programming XP award" });
    }
  },
);

export default router;
