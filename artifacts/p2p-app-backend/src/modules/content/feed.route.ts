import express, { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { ContentModel } from "./content.model";
import { UserModel } from "../user/user.model";
import { getSessionSecret } from "../../config";

/**
 * GET /api/v1/content/feed
 *
 * Returns the paginated video feed for the Community and My Trainer tabs.
 *
 * Query params:
 *   page  – community page number (default 1)
 *   limit – community page size   (default 20, max 50)
 *
 * Auth (optional Bearer token):
 *   With a valid token, `trainer` holds the subscribed trainer's videos.
 *   Without a token, `trainer` is an empty array.
 *
 * Response:
 *   { success: true, data: { community: [...], trainer: [...], hasMore: bool } }
 */
const router = express.Router();

// Fields projected in every feed response — keep payload lean.
// muxPlaybackId + processingStatus drive the Flutter fallback logic
// (Phase 19: Mux HLS first, legacy videoUrl second).
const FEED_PROJECT = {
  title: 1,
  description: 1,
  videoUrl: 1,
  thumbnailUrl: 1,
  muscleGroups: 1,
  difficulty: 1,
  trainerId: 1,
  categoryId: 1,
  durationSeconds: 1,
  muxPlaybackId: 1,
  processingStatus: 1,
};

/**
 * A content document is playable when it has either:
 *   - a ready Mux playback ID, or
 *   - a non-empty legacy URL which has not been marked failed.
 *
 * In particular, documents which only have a pending/uploading/processing
 * Mux asset are not eligible.  A legacy URL remains a useful fallback while
 * that asset is being migrated.
 */
const PLAYABLE_MATCH = {
  $or: [
    {
      processingStatus: "ready",
      muxPlaybackId: { $exists: true, $type: "string", $nin: [""] },
    },
    {
      videoUrl: { $exists: true, $type: "string", $nin: [""] },
      processingStatus: { $ne: "failed" },
    },
  ],
};

const PLAYABLE_TIER = {
  $addFields: {
    // Ready Mux assets are preferred; legacy URLs provide deterministic
    // backfill rather than allowing pending assets into the feed.
    _playableTier: {
      $cond: [
        {
          $and: [
            { $eq: ["$processingStatus", "ready"] },
            { $ne: [{ $ifNull: ["$muxPlaybackId", ""] }, ""] },
          ],
        },
        0,
        1,
      ],
    },
  },
};

router.get("/feed", async (req: Request, res: Response) => {
  try {
    const page  = Math.max(1, parseInt((req.query.page  as string) || "1",  10));
    const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || "20", 10)));
    const skip = (page - 1) * limit;

    const fullWorkouts = req.query.type === "full-workouts";
    const durationFilter = fullWorkouts ? {
      $and: [{ $or: [
        { durationSeconds: { $gte: 900 } },
        { durationSeconds: { $exists: false } },
        { durationSeconds: null },
        { durationSeconds: 0 },
      ] }],
    } : {};
    const order: Record<string, 1 | -1> = fullWorkouts
      ? { durationSeconds: -1, _playableTier: 1, createdAt: -1, _id: -1 }
      : { _playableTier: 1, createdAt: -1, _id: -1 };
    const baseQuery = {
      isActive: true,
      isPublished: true,
      contentType: "video",
      feedEligibility: "eligible",
      contentLanguage: "en-US",
      market: "US",
      themes: "fitness",
      ...durationFilter,
    };

    // ── Community feed ───────────────────────────────────────────────────────
    // Stable tier/createdAt/_id ordering means page N does not reshuffle on
    // every request and hasMore reflects an actual extra playable document.
    const communityRows = await ContentModel.aggregate([
      {
        $match: {
          ...baseQuery,
          audience: "community",
          ...PLAYABLE_MATCH,
        },
      },
      PLAYABLE_TIER,
      { $sort: order },
      { $skip: skip },
      { $limit: limit + 1 },
      { $project: FEED_PROJECT },
    ]);
    const hasMore = communityRows.length > limit;
    // The released Flutter ContentModel expects a category object (or null),
    // not an ObjectId string. Keep the same contract as the trainer feed:
    // one unpopulated category otherwise makes parsing the whole page fail.
    const community = await ContentModel.populate(
      communityRows.slice(0, limit),
      { path: "categoryId", select: "category slug" },
    );

    // ── Trainer feed (subscribed trainer only) ───────────────────────────────
    let trainer: any[] = [];
    const auth = req.headers.authorization;
    if (auth?.startsWith("Bearer ")) {
      try {
        const sessionSecret = getSessionSecret();
        if (!sessionSecret) throw new Error("SESSION_SECRET is not configured");
        const payload = jwt.verify(auth.slice(7), sessionSecret) as any;
        const user = await UserModel.findById(payload.id)
          .select("subscribedTrainer trainerId")
          .lean();
        const trainerId =
          (user as any)?.subscribedTrainer || (user as any)?.trainerId;
        if (trainerId) {
          const trainerRows = await ContentModel.aggregate([
            {
              $match: {
                ...baseQuery,
                trainerId,
                ...PLAYABLE_MATCH,
              },
            },
            PLAYABLE_TIER,
            { $sort: order },
            { $limit: 100 },
            { $project: FEED_PROJECT },
          ]);
          // Keep the category shape returned by the previous find().populate()
          // implementation without sacrificing the stable playable ordering.
          trainer = await ContentModel.populate(trainerRows, {
            path: "categoryId",
            select: "category slug",
          });
        }
      } catch {
        // Invalid / expired token → anonymous
      }
    }

    res.status(200).json({
      success: true,
      data: { community, trainer, hasMore },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export const ContentFeedRoutes = router;
