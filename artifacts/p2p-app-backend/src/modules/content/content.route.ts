import { Router, Request, Response } from "express";
import { handleContentUpload } from "../../multer/contentUpload";
import { guardRole } from "../../middlewares/roleGuard";
import {
  createContent,
  getContent,
  getMyContentController,
  getContentByCategory,
  getContentById,
  updateContent,
  publishContent,
  deleteContent,
} from "./content.controller";
import { TrainerModel } from "../trainer/trainer.model";
import { ContentModel } from "./content.model";
import { Storage } from "@google-cloud/storage";

const _SIDECAR     = "http://127.0.0.1:1106";
const _BACKEND_URL = "https://fit-tech-ai.replit.app";
const _GCS_BUCKET  = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID || "";
const _gcsUpload   = new Storage({
  credentials: {
    audience: "replit",
    subject_token_type: "access_token",
    token_url: `${_SIDECAR}/token`,
    type: "external_account",
    credential_source: {
      url: `${_SIDECAR}/credential`,
      format: { type: "json", subject_token_field_name: "access_token" },
    },
    universe_domain: "googleapis.com",
  },
  projectId: "",
});

const router = Router();

// Public — users can browse + watch published content
router.get("/", getContent);
router.get("/my-content", guardRole(["trainer"]), getMyContentController);
router.get("/category/:categoryId", getContentByCategory);
router.get("/content/:id", getContentById);

// Trainer only — multipart/form-data with video file upload (iOS-safe)
router.post("/content", guardRole(["trainer"]), handleContentUpload, createContent);
router.put("/content/:id", guardRole(["trainer"]), handleContentUpload, updateContent);
router.patch("/content/:id/publish", guardRole(["trainer"]), publishContent);
router.delete("/content/:id", guardRole(["trainer"]), deleteContent);

// ── Admin: list all content across all trainers (paginated, searchable) ──
router.get("/admin-all", guardRole("admin"), async (req: Request, res: Response): Promise<void> => {
  try {
    const page  = Math.max(1, parseInt(req.query.page  as string) || 1);
    const limit = Math.min(100, parseInt(req.query.limit as string) || 50);
    const search = ((req.query.search as string) || "").trim();

    const query: Record<string, unknown> = { isActive: true };
    if (search) {
      query.$or = [
        { title:       { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];
    }

    const [content, total] = await Promise.all([
      ContentModel.find(query)
        .populate("trainerId", "name profileImage")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select("-searchText"),
      ContentModel.countDocuments(query),
    ]);

    res.json({ success: true, data: { content, total, page, limit } });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/admin-create", guardRole("admin"), async (req: Request, res: Response): Promise<void> => {
  try {
    const { trainerId, title, description, videoUrl, thumbnailUrl, durationSeconds,
            contentType, audience, muscleGroups, difficulty, equipment, tags } = req.body;

    if (!trainerId) { res.status(400).json({ success: false, message: "trainerId required" }); return; }
    if (!title) { res.status(400).json({ success: false, message: "title required" }); return; }
    if (!videoUrl) { res.status(400).json({ success: false, message: "videoUrl required" }); return; }

    const trainer = await TrainerModel.findById(trainerId);
    if (!trainer) { res.status(404).json({ success: false, message: "Trainer not found" }); return; }

    const content = await ContentModel.create({
      trainerId,
      categoryId: "000000000000000000000000", // placeholder — admin can supply real one
      title,
      description: description || title,
      videoUrl,
      thumbnailUrl: thumbnailUrl || "",
      durationSeconds: durationSeconds ? Number(durationSeconds) : 0,
      contentType: contentType || "video",
      audience: audience || "community",
      muscleGroups: muscleGroups || [],
      difficulty: difficulty || "beginner",
      equipment: equipment || [],
      tags: tags || [],
      isPublished: true,
      isActive: true,
    });

    res.status(201).json({ success: true, data: { content } });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ── Admin: trainer-upload — multipart video upload on behalf of a trainer ──
// Used by the trainer portal; requires an authenticated platform administrator.
import { memoryUpload } from "../../multer/multer";

router.post(
  "/trainer-upload",
  guardRole("admin"),
  memoryUpload.fields([
    { name: "video", maxCount: 1 },
    { name: "thumbnail", maxCount: 1 },
  ]),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const files     = req.files as Record<string, Express.Multer.File[]> | undefined;
      const videoFile = files?.video?.[0];
      const thumbFile = files?.thumbnail?.[0];
      const { trainerId, title, description, audience, categoryId } = req.body;

      if (!trainerId) { res.status(400).json({ success: false, message: "trainerId required" }); return; }
      if (!title)     { res.status(400).json({ success: false, message: "title required" }); return; }
      if (!videoFile) { res.status(400).json({ success: false, message: "video file required" }); return; }

      const trainer = await TrainerModel.findById(trainerId);
      if (!trainer) { res.status(404).json({ success: false, message: "Trainer not found" }); return; }

      const ts  = Date.now();
      const ext = videoFile.originalname.split(".").pop()?.toLowerCase() || "mp4";

      // Upload video to GCS — persists across restarts
      const videoGcsPath = `trainer-uploads/${trainerId}-${ts}.${ext}`;
      await _gcsUpload.bucket(_GCS_BUCKET).file(videoGcsPath).save(videoFile.buffer, {
        metadata: { contentType: videoFile.mimetype, cacheControl: "public, max-age=31536000" },
      });
      const videoUrl = `${_BACKEND_URL}/api/v1/content/video-stream/${videoGcsPath}`;

      let thumbnailUrl = "";
      if (thumbFile) {
        const thumbExt = thumbFile.originalname.split(".").pop()?.toLowerCase() || "jpg";
        const thumbGcsPath = `trainer-uploads/${trainerId}-${ts}-thumb.${thumbExt}`;
        await _gcsUpload.bucket(_GCS_BUCKET).file(thumbGcsPath).save(thumbFile.buffer, {
          metadata: { contentType: thumbFile.mimetype, cacheControl: "public, max-age=31536000" },
        });
        thumbnailUrl = `${_BACKEND_URL}/api/v1/content/video-stream/${thumbGcsPath}`;
      }

      const content = await ContentModel.create({
        trainerId,
        categoryId: categoryId || "000000000000000000000000",
        title,
        description: description || title,
        videoUrl,
        thumbnailUrl,
        contentType: "video",
        audience:    audience || "trainer",
        isPublished: true,
        isActive:    true,
      });

      res.status(201).json({ success: true, data: { content } });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  },
);

export const ContentRoutes = router;