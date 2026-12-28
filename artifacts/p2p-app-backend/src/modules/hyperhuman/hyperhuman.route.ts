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


function mediaUrl(value: unknown): string {
  if (typeof value !== "string") throw new Error("Missing workout media");
  const parsed = new URL(value);
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error("Invalid media URL");
  return value;
}

// Hyperhuman playlists contain ordered single-key segment objects.
// Preserve signed URLs verbatim and keep each exercise's planned work window.
function normalizePlaylist(response: any) {
  if (!Array.isArray(response?.data)) throw new Error("Invalid workout playlist");
  const segments: any[] = [];
  for (const entry of response.data) {
    const keys = Object.keys(entry || {});
    if (keys.length !== 1) throw new Error("Invalid playlist segment");
    const kind = keys[0];
    const item = entry[kind];
    const duration = typeof item?.duration === "number" && Number.isFinite(item.duration)
      ? Math.max(0, Math.round(item.duration)) : 0;
    const title = item?.name || item?.title || kind;
    if (kind === "break") {
      if (duration <= 0) throw new Error("Invalid break duration");
      segments.push({ type: "rest", title: "Rest", durationSeconds: duration, loop: false });
      continue;
    }
    if (!["intro", "exercise", "multiExercise", "class", "promo", "educational", "outro"].includes(kind)) {
      throw new Error("Unsupported playlist segment");
    }
    const intro = item?.intro?.video;
    if (intro?.url) segments.push({ type: "intro", title: "Up next · " + title, videoUrl: mediaUrl(intro.url), durationSeconds: 0, loop: false });
    const main = item?.main?.video || item?.video;
    if (kind === "exercise" && duration <= 0) throw new Error("Invalid exercise duration");
    segments.push({
      type: kind, title, videoUrl: mediaUrl(main?.url),
      durationSeconds: kind === "exercise" ? duration : 0,
      loop: kind === "exercise" && main?.loop === -1,
    });
  }
  if (!segments.some(s => s.videoUrl)) throw new Error("Empty workout playlist");
  return segments;
}

router.get("/shared-workouts/:id/play", async (req: Request, res: Response) => {
  try {
    if (!await canWatch(req)) return res.status(403).json({ success: false, message: "Active trainer subscription required." });
    const id = req.params.id;
    if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ success: false, message: "Invalid workout." });
    const catalog = await publishedCatalog();
    const row = catalog.find(item => item.id === id);
    if (!row) return res.status(404).json({ success: false, message: "Workout is not in the published library." });
    // Prefer the actual published session playlist. A rendered export is optional.
    let segments: any[];
    try {
      segments = normalizePlaylist(await HH.getWorkoutPlaylist(id));
    } catch (_) {
      const url = mediaUrl(await HH.getWorkoutVideoUrl(id));
      segments = [{ type: "class", title: row.name || row.title || "Workout",
        videoUrl: url, durationSeconds: 0, loop: false }];
    }
    res.setHeader("Cache-Control", "private, no-store");
    return res.json({ success: true, data: { id, type: "full_workout", segments } });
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
