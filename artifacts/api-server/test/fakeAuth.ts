export type AuthenticatedRequest = any;
export const requireFirebaseAuth = (req: any, _res: unknown, next: () => void) => {
  req.firebaseUser = { uid: req.headers["x-uid"] };
  next();
};
export const requireRecentFirebaseAuth = (req: any, res: any, next: () => void) => {
  const uid = req.headers["x-uid"];
  if (!uid || req.headers["x-recent-auth"] === "false") {
    res.status(401).json({ error: "Please reauthenticate before deleting your account" });
    return;
  }
  req.firebaseUser = { uid };
  next();
};
export const hasRecentAuth = (authTime: number, nowSeconds = Math.floor(Date.now() / 1000)) => {
  const ageSeconds = nowSeconds - authTime;
  return Number.isFinite(authTime) && ageSeconds >= 0 && ageSeconds <= 5 * 60;
};
