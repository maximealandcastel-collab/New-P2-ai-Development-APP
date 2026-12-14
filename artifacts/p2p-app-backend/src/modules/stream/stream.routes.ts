/**
 * Stream Chat Routes
 *
 * POST /api/v1/stream/token          – get a Stream user token (auth required)
 * POST /api/v1/stream/channel        – create/get trainer↔subscriber channel (trainer auth)
 * POST /api/v1/stream/share-plan     – send a workout/meal plan as a chat message (trainer auth)
 */

import express, { Request, Response } from "express";
import { protect } from "../../middlewares/auth";
import { guardRole } from "../../middlewares/roleGuard";
import {
  isStreamConfigured,
  generateStreamToken,
  upsertStreamUser,
  getOrCreateChannel,
  sendSystemMessage,
} from "./stream.service";
import { UserModel } from "../user/user.model";
import { TrainerModel } from "../trainer/trainer.model";

const router = express.Router();

// Guard: reject if Stream is not configured
router.use((_req, res, next) => {
  if (!isStreamConfigured()) {
    res.status(503).json({ success: false, message: "Stream Chat is not configured" });
    return;
  }
  next();
});

// ── POST /token ───────────────────────────────────────────────────────────────
// Called on app launch after login. Returns a Stream token so the Flutter
// StreamChatClient can connect as this user.
router.post("/token", protect, async (req: Request, res: Response) => {
  try {
    const me = (req as any).user;
    const userId = me._id.toString();

    // Resolve display name and photo
    let name  = me.name || me.email || "User";
    let image: string | undefined;

    if (me.role === "trainer") {
      const trainer = await TrainerModel.findOne({ userId })
        .select("firstName lastName profileImage")
        .lean();
      if (trainer) {
        name  = `${(trainer as any).firstName} ${(trainer as any).lastName}`.trim() || name;
        image = (trainer as any).profileImage;
      }
    } else {
      const user = await UserModel.findById(userId)
        .select("name profileImage")
        .lean();
      if (user) {
        name  = (user as any).name || name;
        image = (user as any).profileImage;
      }
    }

    // Upsert in Stream so display name stays fresh
    await upsertStreamUser({ id: userId, name, image, role: me.role });

    const token = generateStreamToken(userId);
    res.status(200).json({
      success: true,
      data: {
        userId,
        token,
        name,
        image,
        apiKey: process.env.STREAM_API_KEY,
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /channel ─────────────────────────────────────────────────────────────
// Trainer calls this to open (or reopen) a direct channel with a subscriber.
// Returns the channelId + channelType the Flutter app uses to open the chat.
router.post("/channel", protect, guardRole(["trainer"]), async (req: Request, res: Response) => {
  try {
    const me       = (req as any).user;
    const trainerId = me._id.toString();
    const { subscriberId } = req.body as { subscriberId?: string };

    if (!subscriberId) {
      res.status(400).json({ success: false, message: "subscriberId is required" });
      return;
    }

    // Fetch trainer profile for display name
    const trainer = await TrainerModel.findOne({ userId: trainerId })
      .select("firstName lastName profileImage")
      .lean();
    const trainerName = trainer
      ? `${(trainer as any).firstName} ${(trainer as any).lastName}`.trim()
      : "Trainer";

    // Fetch subscriber profile
    const subscriber = await UserModel.findById(subscriberId)
      .select("name profileImage")
      .lean();
    if (!subscriber) {
      res.status(404).json({ success: false, message: "Subscriber not found" });
      return;
    }

    const result = await getOrCreateChannel({
      trainerId,
      trainerName,
      trainerImage: (trainer as any)?.profileImage,
      userId:       subscriberId,
      userName:     (subscriber as any).name || "Subscriber",
      userImage:    (subscriber as any).profileImage,
    });

    res.status(200).json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /share-plan ──────────────────────────────────────────────────────────
// Trainer shares a workout or meal plan into their channel with a subscriber.
// Appears as a special message card in the chat thread.
router.post("/share-plan", protect, guardRole(["trainer"]), async (req: Request, res: Response) => {
  try {
    const me       = (req as any).user;
    const trainerId = me._id.toString();
    const { subscriberId, planType, planTitle, planContent } =
      req.body as {
        subscriberId: string;
        planType: "workout" | "meal";
        planTitle: string;
        planContent: string;
      };

    if (!subscriberId || !planType || !planTitle) {
      res.status(400).json({ success: false, message: "subscriberId, planType, planTitle required" });
      return;
    }

    const channelId   = `t_${trainerId}_u_${subscriberId}`;
    const channelType = "messaging";
    const emoji       = planType === "meal" ? "🥗" : "💪";

    await sendSystemMessage({
      channelId,
      channelType,
      senderId: trainerId,
      text: `${emoji} ${planType === "meal" ? "Meal Plan" : "Workout Plan"}: **${planTitle}**`,
      attachments: [
        {
          type:      planType === "meal" ? "meal_plan" : "workout_plan",
          title:     planTitle,
          text:      planContent,
          asset_url: "",
        },
      ],
    });

    res.status(200).json({ success: true, message: "Plan shared in chat" });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export const StreamRoutes = router;
