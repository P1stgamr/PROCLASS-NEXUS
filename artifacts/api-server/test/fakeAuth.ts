export type AuthenticatedRequest = any;
export const requireFirebaseAuth = (req: any, _res: unknown, next: () => void) => {
  req.firebaseUser = { uid: req.headers["x-uid"] };
  next();
};
