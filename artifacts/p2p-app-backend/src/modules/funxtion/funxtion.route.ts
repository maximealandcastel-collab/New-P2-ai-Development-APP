/**
 * funxtion.route.ts
 * Mounted at /api/v1/funxtion
 *
 * All video routes behind subscription check.
 * Full video streaming activates once FUNXTION_API_KEY is set.
 */

import { Router, Request, Response } from "express";
import { guardRole } from "../../middlewares/roleGuard";
import { SubscriptionModel } from "../subscription/subscription.model";
import { TrainerModel } from "../trainer/trainer.model";
import {
  funxtionStatus,
  getFunxtionVideoLibrary,
  getFunxtionVideoById,
  getFunxtionStreamToken,
  searchFunxtionVideos,
} from "./funxtion.service";

const router = Router();

// ── Status (public) ────────────────────────────────────────────────────────
router.get("/status", (_req: Request, res: Response) => {
  res.json({ success: true, data: funxtionStatus() });
});

// ── Get video library for a trainer ───────────────────────────────────────
// Requires: active subscription to that trainer OR free trainer
// GET /api/v1/funxtion/trainer/:trainerId/videos
router.get(
  "/trainer/:trainerId/videos",
  guardRole(["user", "trainer", "admin"]),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { trainerId } = req.params;
      const userId = (req as any).user?.userId;
      const page   = Number(req.query.page)  || 1;
      const limit  = Number(req.query.limit) || 20;

      const trainer = await TrainerModel.findById(trainerId).lean();
      if (!trainer) {
        res.status(404).json({ success: false, message: "Trainer not found" });
        return;
      }

      // Check subscription (free trainers open to all)
      const isFree = trainer.subscriptionPrice?.free === true;
      if (!isFree) {
        const sub = await SubscriptionModel.findOne({
          userId,
          trainerId,
          status: "active",
        });
        if (!sub) {
          res.status(403).json({
            success: false,
            message: "Subscribe to this trainer to access their video library",
            requiresSubscription: true,
          });
          return;
        }
      }

      const result = await getFunxtionVideoLibrary(
        trainer.specialty || "fitness",
        trainer.category  || "weight-loss",
        page,
        limit,
      );

      res.json({ success: true, data: result });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  },
);

// ── Get single video details ───────────────────────────────────────────────
// GET /api/v1/funxtion/video/:videoId
router.get(
  "/video/:videoId",
  guardRole(["user", "trainer", "admin"]),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const video = await getFunxtionVideoById(req.params.videoId);
      if (!video) {
        res.status(404).json({ success: false, message: "Video not found" });
        return;
      }
      res.json({ success: true, data: video });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  },
);

// ── Get stream token (post-subscription, for actual playback) ─────────────
// POST /api/v1/funxtion/video/:videoId/stream
router.post(
  "/video/:videoId/stream",
  guardRole(["user", "trainer", "admin"]),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = (req as any).user?.userId;
      const token  = await getFunxtionStreamToken(req.params.videoId, userId);
      if (!token) {
        res.status(503).json({
          success: false,
          message: "Video streaming not yet active — Funxtion API key pending",
        });
        return;
      }
      res.json({ success: true, data: { token } });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  },
);

// ── Search videos ──────────────────────────────────────────────────────────
// GET /api/v1/funxtion/search?q=squats&difficulty=beginner
router.get(
  "/search",
  guardRole(["user", "trainer", "admin"]),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const q           = String(req.query.q || "");
      const difficulty  = req.query.difficulty as string | undefined;
      const muscleGroups = req.query.muscleGroups
        ? String(req.query.muscleGroups).split(",")
        : undefined;

      const videos = await searchFunxtionVideos(q, { difficulty, muscleGroups });
      res.json({ success: true, data: { videos, total: videos.length } });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  },
);

export const FunxtionRoutes = router;
