/**
 * Mux Routes
 *
 * POST /api/v1/mux/upload-url   – get a direct-upload URL (auth required)
 * POST /api/v1/mux/webhook      – receive Mux webhook events (signature verified)
 * POST /api/v1/mux/migrate/:id  – trigger legacy→Mux migration for one video (admin only)
 * GET  /api/v1/mux/status/:id   – check processing status of a content item
 */

import express, { NextFunction, Request, Response } from "express";
import crypto from "crypto";
import mongoose from "mongoose";
import {
  isMuxConfigured,
  createDirectUpload,
  handleMuxWebhook,
  migrateLegacyVideoToMux,
  runMigrationBackground,
  migrationState,
  startMuxStatusPoller,
} from "./mux.service";
import { ContentModel } from "../content/content.model";
import { TrainerModel } from "../trainer/trainer.model";
import { guardRole } from "../../middlewares/roleGuard";

const router = express.Router();

type AuthenticatedRequest = Request & {
  user?: { id?: string; role?: string };
  rawBody?: Buffer;
};

// Mux retries are expected (for example when a deployment briefly returns a
// non-2xx response).  Keep verified signatures for the freshness window so a
// duplicate is acknowledged without running the webhook side effect twice.
const seenWebhookSignatures = new Map<string, number>();
const MAX_SEEN_WEBHOOK_SIGNATURES = 5000;

/**
 * Mux upload/status endpoints operate on trainer-owned content.  Platform
 * admins can operate on any content; trainers may only operate on content
 * belonging to their Trainer record.  Do not add tenant fields here: Content
 * and Trainer currently have no tenant ownership field in this schema.
 */
const contentOwnerOrAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) => {
  const contentId = req.params.id || req.body?.contentId;
  if (!contentId || !mongoose.isValidObjectId(contentId)) {
    res.status(400).json({ success: false, message: "Invalid contentId" });
    return;
  }

  if (req.user?.role === "admin") {
    next();
    return;
  }

  try {
    const trainer = await TrainerModel.findOne({ userId: req.user?.id })
      .select("_id")
      .lean();
    if (!trainer) {
      res.status(403).json({ success: false, message: "Trainer profile required" });
      return;
    }

    const content = await ContentModel.findOne({
      _id: contentId,
      trainerId: trainer._id,
    })
      .select("_id")
      .lean();
    if (!content) {
      // Avoid revealing whether another trainer owns this content.
      res.status(403).json({ success: false, message: "Not authorized for this content" });
      return;
    }
    next();
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Guard: reject all Mux routes if credentials are missing ──────────────────
router.use((_req, res, next) => {
  if (!isMuxConfigured()) {
    res
      .status(503)
      .json({ success: false, message: "Mux is not configured on this server" });
    return;
  }
  next();
});

// ── POST /upload-url ─────────────────────────────────────────────────────────
// Client sends the contentId of an already-created Content document.
// Backend returns a signed direct-upload URL; client uploads directly to Mux.
// Never expose MUX_TOKEN_SECRET to the client.
router.post(
  "/upload-url",
  guardRole(["trainer", "admin"]),
  contentOwnerOrAdmin,
  async (req: Request, res: Response) => {
  try {
    const { contentId } = req.body as { contentId?: string };
    if (!contentId) {
      res.status(400).json({ success: false, message: "contentId is required" });
      return;
    }
    const result = await createDirectUpload(contentId);
    res.status(200).json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
  },
);

// ── POST /webhook ─────────────────────────────────────────────────────────────
// Mux sends webhook events here. We verify the signature before processing.
router.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  async (req: AuthenticatedRequest, res: Response) => {
    const webhookSecret = process.env.MUX_WEBHOOK_SECRET;
    if (!webhookSecret) {
      res.status(503).json({ message: "Webhook secret not configured" });
      return;
    }

    // Verify Mux signature
    const signatureHeader = req.headers["mux-signature"];
    const signature = Array.isArray(signatureHeader)
      ? undefined
      : signatureHeader;
    if (!signature) {
      res.status(401).json({ message: "Missing Mux-Signature header" });
      return;
    }

    try {
      // app.ts preserves the original bytes because express.json() runs
      // before the router. Direct router tests and alternate mounts may still
      // provide a Buffer directly through express.raw().
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body
        : req.rawBody;
      if (!rawBody) {
        res.status(400).json({ message: "Raw webhook body is required" });
        return;
      }

      // Mux signature format: t=<timestamp>,v1=<hmac>[,v1=<older-hmac>].
      // Split only on the first "=" so malformed values cannot be silently
      // truncated.
      const parts = new Map<string, string[]>();
      let malformedPart = false;
      for (const part of signature.split(",")) {
        const separator = part.indexOf("=");
        if (separator <= 0) {
          malformedPart = true;
          continue;
        }
        const key = part.slice(0, separator).trim();
        const value = part.slice(separator + 1).trim();
        if (!key || !value) {
          malformedPart = true;
          continue;
        }
        const values = parts.get(key) || [];
        values.push(value);
        parts.set(key, values);
      }

      const timestamp = parts.get("t")?.[0];
      const expectedSigs = parts.get("v1") || [];
      const timestampSeconds = timestamp ? Number(timestamp) : NaN;
      const configuredTolerance = Number(
        process.env.MUX_WEBHOOK_TOLERANCE_SECONDS || 300,
      );
      const toleranceSeconds = Number.isFinite(configuredTolerance)
        ? Math.max(1, configuredTolerance)
        : 300;
      if (
        malformedPart ||
        !timestamp ||
        (parts.get("t") || []).length !== 1 ||
        !/^\d+$/.test(timestamp) ||
        !Number.isSafeInteger(timestampSeconds) ||
        Math.abs(Math.floor(Date.now() / 1000) - timestampSeconds) >
          toleranceSeconds ||
        expectedSigs.length === 0
      ) {
        res.status(401).json({ message: "Invalid or expired webhook signature" });
        return;
      }

      const payload = `${timestamp}.${rawBody.toString("utf8")}`;
      const computed = crypto
        .createHmac("sha256", webhookSecret)
        .update(payload)
        .digest("hex");

      const computedBuffer = Buffer.from(computed, "hex");
      const matchingSignature = expectedSigs.find((expectedSig) => {
        if (!/^[a-fA-F0-9]{64}$/.test(expectedSig)) return false;
        const expectedBuffer = Buffer.from(expectedSig, "hex");
        return (
          expectedBuffer.length === computedBuffer.length &&
          crypto.timingSafeEqual(computedBuffer, expectedBuffer)
        );
      });
      if (!matchingSignature) {
        res.status(401).json({ message: "Signature mismatch" });
        return;
      }

      const event = JSON.parse(rawBody.toString("utf8"));
      const now = Date.now();
      for (const [key, expiresAt] of seenWebhookSignatures) {
        if (expiresAt <= now) seenWebhookSignatures.delete(key);
      }
      const replayKey = `${timestamp}:${matchingSignature.toLowerCase()}`;
      if (seenWebhookSignatures.has(replayKey)) {
        res.status(200).json({ received: true, replay: true });
        return;
      }
      if (seenWebhookSignatures.size >= MAX_SEEN_WEBHOOK_SIGNATURES) {
        // Map insertion order is oldest-first; evict one bounded entry.
        const oldest = seenWebhookSignatures.keys().next().value;
        if (oldest) seenWebhookSignatures.delete(oldest);
      }
      seenWebhookSignatures.set(
        replayKey,
        now + toleranceSeconds * 1000,
      );

      try {
        await handleMuxWebhook(event);
      } catch (err) {
        // Do not poison the replay cache when processing failed; Mux can
        // retry the event and the next attempt should be allowed through.
        seenWebhookSignatures.delete(replayKey);
        throw err;
      }
      res.status(200).json({ received: true });
    } catch (err: any) {
      console.error("[Mux webhook]", err);
      res.status(400).json({ message: err.message || "Invalid webhook payload" });
    }
  }
);

// ── POST /migrate/:id ─────────────────────────────────────────────────────────
// Admin-only: migrate a single legacy GCS video to Mux.
// Protected by the admin key header.
router.post("/migrate/:id", async (req: Request, res: Response) => {
  const adminKey = req.headers["x-admin-key"];
  const validKey = process.env.ADMIN_KEY;
  if (!validKey || adminKey !== validKey) {
    res.status(403).json({ success: false, message: "Forbidden" });
    return;
  }
  try {
    await migrateLegacyVideoToMux(req.params.id);
    res.status(200).json({ success: true, message: "Migration started" });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /run-migration ───────────────────────────────────────────────────────
// Starts the full legacy→Mux migration as a background task inside this process.
// Returns immediately; poll GET /migration-status for progress.
router.post("/run-migration", (req: Request, res: Response) => {
  const adminKey = req.headers["x-admin-key"];
  const validKey = process.env.ADMIN_KEY;
  if (!validKey || adminKey !== validKey) {
    res.status(403).json({ success: false, message: "Forbidden" });
    return;
  }
  if (migrationState.running) {
    res.status(200).json({ success: true, message: "Already running", state: migrationState });
    return;
  }
  // Fire and forget — runs in the background, no await
  runMigrationBackground().catch(err =>
    console.error("[MuxMigrate] Fatal:", err.message)
  );
  // Start the status poller (no-op if already running)
  startMuxStatusPoller();
  res.status(200).json({ success: true, message: "Migration started in background", state: migrationState });
});

// ── GET /migration-status ─────────────────────────────────────────────────────
router.get("/migration-status", (_req: Request, res: Response) => {
  const elapsed = migrationState.startedAt
    ? Math.round((Date.now() - migrationState.startedAt) / 1000)
    : null;
  res.status(200).json({ success: true, state: { ...migrationState, elapsedSeconds: elapsed } });
});

// ── GET /status/:id ───────────────────────────────────────────────────────────
router.get(
  "/status/:id",
  guardRole(["trainer", "admin"]),
  contentOwnerOrAdmin,
  async (req: Request, res: Response) => {
  try {
    const content = await ContentModel.findById(req.params.id)
      .select("processingStatus muxPlaybackId muxAssetId videoUrl")
      .lean();
    if (!content) {
      res.status(404).json({ success: false, message: "Not found" });
      return;
    }
    res.status(200).json({ success: true, data: content });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
  },
);

export const MuxRoutes = router;
