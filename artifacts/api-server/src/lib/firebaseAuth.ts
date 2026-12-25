import type { NextFunction, Request, Response } from "express";
import { adminAuth } from "./firebaseAdmin";

export interface AuthenticatedRequest extends Request {
  firebaseUser?: {
    uid: string;
    email?: string;
    role?: string;
    authTime?: number;
  };
}

export function hasRecentAuth(authTime: number, nowSeconds = Math.floor(Date.now() / 1000)): boolean {
  const ageSeconds = nowSeconds - authTime;
  return Number.isFinite(authTime) && ageSeconds >= 0 && ageSeconds <= 5 * 60;
}

export async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const header = req.header("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) {
    res.status(401).json({ error: "Firebase authentication is required" });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = {
      uid: decoded.uid,
      email: decoded.email,
      role: decoded.role,
      authTime: decoded.auth_time,
    };
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired Firebase session" });
  }
}

/** Requires a non-revoked Firebase session reauthenticated within five minutes. */
export async function requireRecentFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const header = req.header("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) {
    res.status(401).json({ error: "Firebase authentication is required" });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token, true);
    const authTime = Number(decoded.auth_time);
    if (!hasRecentAuth(authTime)) {
      res.status(401).json({ error: "Please reauthenticate before deleting your account" });
      return;
    }
    req.firebaseUser = {
      uid: decoded.uid,
      email: decoded.email,
      role: decoded.role,
      authTime,
    };
    next();
  } catch {
    res.status(401).json({ error: "Invalid or revoked Firebase session" });
  }
}