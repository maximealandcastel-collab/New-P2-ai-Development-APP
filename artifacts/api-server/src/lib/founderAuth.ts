import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

function configuredJwtSecret(): string {
  const secret = process.env["JWT_SECRET"] || process.env["SESSION_SECRET"];
  if (!secret) {
    throw new Error("JWT_SECRET or SESSION_SECRET must be configured");
  }
  return secret;
}

/**
 * Protects Founder Console / global-admin routes.
 *
 * The token must be issued by the existing Founder Console login flow and
 * carry the explicit admin claim. A bearer header alone is never sufficient.
 * Missing signing configuration is a server configuration error, not an
 * authorization bypass.
 */
export function requireFounderAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const claims = jwt.verify(auth.slice(7), configuredJwtSecret());
    if (
      typeof claims !== "object" ||
      claims === null ||
      (claims as { admin?: unknown }).admin !== true
    ) {
      res.status(403).json({ error: "Global administrator access required" });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired founder token" });
  }
}
