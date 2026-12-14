import { Router } from "express";
import { guardRole } from "../../middlewares/roleGuard";
import {
  getWorkoutMetadata,
  generateWorkout,
  recommendWorkouts,
  startChat,
  sendMessage,
  getMessages,
  getConversations,
  confirmAction,
  syncEndUser,
  getWorkout,
} from "./hyperhuman.controller";

const router = Router();

// ── Public metadata (no auth) ────────────────────────────────
router.get("/workout/metadata", getWorkoutMetadata);

// ── All remaining routes require authenticated user ──────────
router.use(guardRole(["user"]));

// Workout routes
router.post("/workout/generate", generateWorkout);
router.post("/workout/recommend", recommendWorkouts);
router.get("/workout/:workoutId", getWorkout);

// AI Coach Chat
router.post("/chat/start", startChat);
router.post("/chat/:conversationId/message", sendMessage);
router.get("/chat/:conversationId/messages", getMessages);
router.get("/chat/conversations", getConversations);
router.post("/chat/:conversationId/confirm", confirmAction);

// End-user sync (called on subscribe)
router.post("/user/sync", syncEndUser);

export const HyperHumanRoutes = router;
