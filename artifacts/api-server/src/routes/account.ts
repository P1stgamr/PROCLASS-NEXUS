import { Router, type IRouter } from "express";
import { DeleteOwnAccountResponse } from "@workspace/api-zod";
import { adminAuth, adminDb, adminStorage } from "../lib/firebaseAdmin";
import { deleteAccountOwnedData } from "../lib/accountDeletion";
import { requireRecentFirebaseAuth, type AuthenticatedRequest } from "../lib/firebaseAuth";

const router: IRouter = Router();

router.delete(
  "/account",
  requireRecentFirebaseAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const uid = req.firebaseUser?.uid;
    if (!uid) {
      res.status(401).json({ error: "Firebase authentication is required" });
      return;
    }

    try {
      await deleteAccountOwnedData(uid, adminDb, adminStorage);
      await adminAuth.deleteUser(uid);
      res.json(DeleteOwnAccountResponse.parse({ deleted: true }));
    } catch (error) {
      req.log?.error?.({ err: error }, "Account deletion did not complete");
      res.status(500).json({
        error: "Account deletion could not be completed. Please sign in again and retry.",
      });
    }
  },
);

export default router;
