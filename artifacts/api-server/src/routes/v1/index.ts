import { Router } from "express";
import { runV1Migration } from "./schema.js";
import authRouter from "./auth.js";
import onboardRouter from "./onboard.js";
import adminRouter from "./admin.js";
import gymRouter from "./gym.js";
import groupRouter from "./group.js";
import memberRouter from "./member.js";
import watchRouter from "./watch.js";
import messagesRouter from "./messages.js";
import devicesRouter from "./devices.js";

// Run DB migration on startup
runV1Migration();

const router = Router();

// ── Auth ──────────────────────────────────────────────────────────────────────
router.use("/auth", authRouter);

// ── Onboarding (public — gym/group apply) ─────────────────────────────────────
router.use("/onboard", onboardRouter);

// ── Admin (requires x-admin-key header) ──────────────────────────────────────
router.use("/admin", adminRouter);

// ── Gym endpoints (requires JWT) ──────────────────────────────────────────────
router.use("/gym", gymRouter);

// ── Group endpoints (requires JWT) ────────────────────────────────────────────
router.use("/group", groupRouter);

// ── Member endpoints (requires JWT) ──────────────────────────────────────────
router.use("/member", memberRouter);

// ── Watch/health data (requires JWT) ─────────────────────────────────────────
// Routes live on /member/:id/watch/* — mounted here as pass-through
router.use("/member", watchRouter);

// ── Messaging (requires JWT) ──────────────────────────────────────────────────
router.use("/messages", messagesRouter);

// ── Devices & push (register = JWT, send = admin key) ────────────────────────
router.use("/devices", devicesRouter);
router.use("/notifications", devicesRouter);

// ── Health check ──────────────────────────────────────────────────────────────
router.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    version: "1.0.0",
    api: "P2P FitTech AI",
    timestamp: new Date().toISOString(),
  });
});

export default router;
