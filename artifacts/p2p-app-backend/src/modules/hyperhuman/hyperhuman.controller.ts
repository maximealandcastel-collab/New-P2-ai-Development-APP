import { Request, Response } from "express";
import { SubscriptionModel } from "../subscription/subscription.model";
import { TrainerModel } from "../trainer/trainer.model";
import { UserModel } from "../user/user.model";
import * as HH from "../../services/hyperhuman.service";

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────

/**
 * Verify the requesting user has an active paid subscription.
 * Returns the subscription (with populated trainer) or null.
 */
async function requireActiveSubscription(userId: string) {
  const sub = await SubscriptionModel.findOne({
    userId,
    status: "active",
  })
    .populate("trainerId", "name specialty category gender")
    .lean();
  return sub;
}

/** Build a UserProfile from the User document */
function buildUserProfile(user: any): HH.UserProfile {
  return {
    age: user.age || 25,
    gender:
      user.gender === "male" || user.gender === "female"
        ? user.gender
        : "other",
    fitnessLevels: [
      user.fitnessLevel ||
        (user.primaryGoal === "muscle-building"
          ? "intermediate"
          : "beginner"),
    ] as any,
    trainingDaysPerWeek: user.trainingDaysPerWeek || 3,
  };
}

function hhError(res: Response, err: any) {
  const status = err.status || 500;
  const message = err.message || "HyperHuman API error";
  console.error("[HyperHuman]", message, err.body || "");
  return res.status(status).json({ success: false, message });
}

// ─────────────────────────────────────────────────────────────
// GET WORKOUT METADATA
// Public — no auth needed (just lists categories/difficulties)
// ─────────────────────────────────────────────────────────────

export const getWorkoutMetadata = async (req: Request, res: Response) => {
  try {
    const data = await HH.getWorkoutMetadata();
    res.json({ success: true, data });
  } catch (err: any) {
    hhError(res, err);
  }
};

// ─────────────────────────────────────────────────────────────
// GENERATE PERSONALISED WORKOUT
// Requires: active subscription
// POST /api/v1/hyperhuman/workout/generate
// Body: { durationMin?, durationMax?, userRequirements? }
// ─────────────────────────────────────────────────────────────

export const generateWorkout = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id || (req as any).user?._id;

    const sub = await requireActiveSubscription(userId);
    if (!sub) {
      return res.status(403).json({
        success: false,
        message: "An active subscription is required to generate workouts.",
      });
    }

    const user = await UserModel.findById(userId).lean();
    const trainer = sub.trainerId as any;

    const workout = await HH.generateWorkout({
      userProfile: buildUserProfile(user),
      trainerCategory: trainer?.category,
      trainerSpecialty: trainer?.specialty,
      durationMinutes: {
        min: req.body.durationMin || 20,
        max: req.body.durationMax || 45,
      },
      userRequirements: req.body.userRequirements,
    });

    res.json({ success: true, data: workout, trainerName: trainer?.name });
  } catch (err: any) {
    hhError(res, err);
  }
};

// ─────────────────────────────────────────────────────────────
// RECOMMEND WORKOUTS
// POST /api/v1/hyperhuman/workout/recommend
// ─────────────────────────────────────────────────────────────

export const recommendWorkouts = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id || (req as any).user?._id;

    const sub = await requireActiveSubscription(userId);
    if (!sub) {
      return res.status(403).json({
        success: false,
        message: "An active subscription is required.",
      });
    }

    const user = await UserModel.findById(userId).lean();
    const trainer = sub.trainerId as any;

    const workouts = await HH.recommendWorkouts({
      userProfile: buildUserProfile(user),
      trainerCategory: trainer?.category,
      trainerSpecialty: trainer?.specialty,
      limit: req.body.limit || 5,
    });

    res.json({ success: true, data: workouts, trainerName: trainer?.name });
  } catch (err: any) {
    hhError(res, err);
  }
};

// ─────────────────────────────────────────────────────────────
// AI COACH CHAT — START CONVERSATION
// POST /api/v1/hyperhuman/chat/start
// Body: { message }
// ─────────────────────────────────────────────────────────────

export const startChat = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id || (req as any).user?._id;
    const { message } = req.body;

    if (!message?.trim()) {
      return res.status(400).json({ success: false, message: "message is required" });
    }

    const sub = await requireActiveSubscription(userId);
    if (!sub) {
      return res.status(403).json({
        success: false,
        message: "An active subscription is required to chat with your AI trainer.",
      });
    }

    const user = await UserModel.findById(userId).lean();

    const conversation = await HH.startChatConversation({
      userExternalUUID: userId.toString(),
      message,
      userProfile: buildUserProfile(user),
    });

    res.status(201).json({ success: true, data: conversation });
  } catch (err: any) {
    hhError(res, err);
  }
};

// ─────────────────────────────────────────────────────────────
// AI COACH CHAT — SEND MESSAGE
// POST /api/v1/hyperhuman/chat/:conversationId/message
// Body: { message }
// ─────────────────────────────────────────────────────────────

export const sendMessage = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id || (req as any).user?._id;
    const { conversationId } = req.params;
    const { message } = req.body;

    if (!message?.trim()) {
      return res.status(400).json({ success: false, message: "message is required" });
    }

    const sub = await requireActiveSubscription(userId);
    if (!sub) {
      return res.status(403).json({ success: false, message: "Subscription required." });
    }

    const response = await HH.sendChatMessage({ conversationId, message });
    res.json({ success: true, data: response });
  } catch (err: any) {
    hhError(res, err);
  }
};

// ─────────────────────────────────────────────────────────────
// GET CHAT MESSAGES
// GET /api/v1/hyperhuman/chat/:conversationId/messages
// ─────────────────────────────────────────────────────────────

export const getMessages = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id || (req as any).user?._id;
    const { conversationId } = req.params;

    const sub = await requireActiveSubscription(userId);
    if (!sub) {
      return res.status(403).json({ success: false, message: "Subscription required." });
    }

    const messages = await HH.getChatMessages(conversationId);
    res.json({ success: true, data: messages });
  } catch (err: any) {
    hhError(res, err);
  }
};

// ─────────────────────────────────────────────────────────────
// GET USER'S CONVERSATIONS
// GET /api/v1/hyperhuman/chat/conversations
// ─────────────────────────────────────────────────────────────

export const getConversations = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id || (req as any).user?._id;

    const sub = await requireActiveSubscription(userId);
    if (!sub) {
      return res.status(403).json({ success: false, message: "Subscription required." });
    }

    const conversations = await HH.getUserConversations(userId.toString());
    res.json({ success: true, data: conversations });
  } catch (err: any) {
    hhError(res, err);
  }
};

// ─────────────────────────────────────────────────────────────
// CONFIRM PENDING CHAT ACTION (e.g. "generate workout" proposed by AI)
// POST /api/v1/hyperhuman/chat/:conversationId/confirm
// Body: { actionId }
// ─────────────────────────────────────────────────────────────

export const confirmAction = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id || (req as any).user?._id;
    const { conversationId } = req.params;
    const { actionId } = req.body;

    const sub = await requireActiveSubscription(userId);
    if (!sub) {
      return res.status(403).json({ success: false, message: "Subscription required." });
    }

    const result = await HH.confirmChatAction(conversationId, actionId);
    res.json({ success: true, data: result });
  } catch (err: any) {
    hhError(res, err);
  }
};

// ─────────────────────────────────────────────────────────────
// SYNC END USER (register subscriber into HyperHuman org)
// Called automatically when a user subscribes to a trainer
// POST /api/v1/hyperhuman/user/sync
// ─────────────────────────────────────────────────────────────

export const syncEndUser = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id || (req as any).user?._id;
    const user = await UserModel.findById(userId).lean();
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    // Try to find them first (avoid duplicate invite errors)
    let endUser: any = null;
    try {
      endUser = await HH.findEndUser(userId.toString());
    } catch {
      // Not found → invite them
    }

    if (!endUser) {
      endUser = await HH.inviteEndUser({
        email: (user as any).email,
        externalUUID: userId.toString(),
        firstName: (user as any).firstName,
        lastName: (user as any).lastName,
      });
    }

    res.json({ success: true, data: endUser });
  } catch (err: any) {
    hhError(res, err);
  }
};

// ─────────────────────────────────────────────────────────────
// GET WORKOUT DETAILS + PLAYLIST
// GET /api/v1/hyperhuman/workout/:workoutId
// ─────────────────────────────────────────────────────────────

export const getWorkout = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id || (req as any).user?._id;
    const sub = await requireActiveSubscription(userId);
    if (!sub) {
      return res.status(403).json({ success: false, message: "Subscription required." });
    }

    const { workoutId } = req.params;
    const [details, playlist] = await Promise.all([
      HH.getWorkoutDetails(workoutId),
      HH.getWorkoutPlaylist(workoutId).catch(() => null),
    ]);

    res.json({ success: true, data: { ...details, playlist } });
  } catch (err: any) {
    hhError(res, err);
  }
};
