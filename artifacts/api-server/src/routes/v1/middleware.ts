import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

// Never ship a signing-key fallback. The API must fail closed until deployment
// supplies one of the supported secret names.
export const JWT_SECRET = process.env["JWT_SECRET"] || process.env["SESSION_SECRET"] || "";
export const ADMIN_API_KEY = process.env["ADMIN_API_KEY"] || "";

export interface AuthRequest extends Request {
  userId?: string;
  userType?: string;
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  if (!JWT_SECRET) {
    res.status(503).json({ error: "Authentication is not configured", code: "AUTH_NOT_CONFIGURED", statusCode: 503 });
    return;
  }
  const auth = req.headers["authorization"];
  if (!auth?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized — missing token", code: "UNAUTHORIZED", statusCode: 401 });
    return;
  }
  try {
    const payload = jwt.verify(auth.slice(7), JWT_SECRET) as {
      userId?: unknown;
      accountType?: unknown;
      tokenType?: unknown;
    };
    // Existing V1 issuance has userId/accountType but no issuer/audience or
    // tokenType. Validate the stable claims now and accept tokenType when a
    // newer issuer includes it; never accept reset tokens as API sessions.
    if (
      typeof payload.userId !== "string" ||
      !payload.userId.trim() ||
      typeof payload.accountType !== "string" ||
      !payload.accountType.trim() ||
      payload.accountType === "reset" ||
      (payload.tokenType !== undefined && payload.tokenType !== "v1")
    ) {
      throw new Error("Invalid V1 token claims");
    }
    req.userId = payload.userId;
    req.userType = payload.accountType;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token", code: "UNAUTHORIZED", statusCode: 401 });
  }
}

export function requireAdminKey(req: Request, res: Response, next: NextFunction) {
  const key = req.headers["x-admin-key"];
  if (!key || key !== ADMIN_API_KEY) {
    res.status(401).json({ error: "Invalid admin key", code: "UNAUTHORIZED", statusCode: 401 });
    return;
  }
  next();
}

export function generateToken(userId: string, accountType: string): string {
  if (!JWT_SECRET) throw new Error("JWT_SECRET or SESSION_SECRET must be configured");
  return jwt.sign({ userId, accountType }, JWT_SECRET, { expiresIn: "30d" });
}

export function errorResponse(res: Response, status: number, message: string, code: string) {
  return res.status(status).json({ error: message, code, statusCode: status });
}
