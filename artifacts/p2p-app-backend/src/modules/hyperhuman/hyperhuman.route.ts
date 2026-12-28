import { Router, Request, Response } from "express";
import { SubscriptionModel } from "../subscription/subscription.model";
import * as HH from "../../services/hyperhuman.service";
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

// The full-training library is shared published workspace content, not
// trainer-owned exercise snippets. Require the requested trainer entitlement.
async function canWatch(req: Request) {
  const userId = (req as any).user?.id;
  const trainerId = req.query.trainerId;
  if (!userId || typeof trainerId !== "string" || !/^[a-f0-9]{24}$/i.test(trainerId)) return false;
  return !!await SubscriptionModel.exists({ userId, trainerId, status: "active", endDate: { $gt: new Date() } });
}

async function publishedCatalog() {
  const rows: any[] = [];
  let offset = 0;
  for (let page = 0; page < 20; page++) {
    const result = await HH.listPublishedWorkouts(offset, 50);
    if (!Array.isArray(result?.data)) throw new Error("Invalid workout catalog");
    rows.push(...result.data);
    if (!result.links?.next || result.data.length === 0) break;
    offset += result.data.length;
  }
  return rows.filter(row => typeof row?.id === "string" && /^[a-f0-9]{24}$/i.test(row.id));
}

router.get("/shared-workouts", async (req: Request, res: Response) => {
  try {
    if (!await canWatch(req)) return res.status(403).json({ success: false, message: "Active trainer subscription required." });
    const catalog = await publishedCatalog();
    const offset = Math.max(0, Math.floor(Number(req.query.offset) || 0));
    const limit = Math.min(50, Math.max(1, Math.floor(Number(req.query.limit) || 20)));
    const items = catalog.slice(offset, offset + limit).map(row => ({
      id: row.id, title: row.name || row.title || "Workout",
      category: Array.isArray(row.categories) ? row.categories.map((c: any) => typeof c === "string" ? c : c?.name).filter(Boolean).join(" · ") : undefined,
      durationSeconds: typeof row.durationSeconds === "number" ? row.durationSeconds : undefined,
    }));
    return res.json({ success: true, data: { items, nextOffset: offset + limit < catalog.length ? offset + limit : null, total: catalog.length } });
  } catch (_) {
    return res.status(503).json({ success: false, message: "Hyperhuman workout catalog unavailable." });
  }
});

router.get("/shared-workouts/:id/play", async (req: Request, res: Response) => {
  try {
    if (!await canWatch(req)) return res.status(403).json({ success: false, message: "Active trainer subscription required." });
    const id = req.params.id;
    if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ success: false, message: "Invalid workout." });
    const catalog = await publishedCatalog();
    const row = catalog.find(item => item.id === id);
    if (!row) return res.status(404).json({ success: false, message: "Workout is not in the published library." });
    const url = await HH.getWorkoutVideoUrl(id);
    if (typeof url !== "string") throw new Error("Invalid media response");
    const parsed = new URL(url.trim());
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error("Invalid media URL");
    return res.json({ success: true, data: { id, type: "full_workout", segments: [
      { type: "class", title: row.name || row.title || "Workout", videoUrl: url.trim(), durationSeconds: 0, loop: false },
    ] } });
  } catch (error: any) {
    return res.status(error?.status === 404 ? 404 : 503).json({ success: false, message: "Full workout export unavailable. Please retry." });
  }
});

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
