import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { Request, Response } from "express";
import { Storage } from "@google-cloud/storage";
import { UserPostModel } from "./userPost.model";
import { JwtPayloadWithUser } from "../../middlewares/userVerification";

const _SIDECAR     = "http://127.0.0.1:1106";
const _BACKEND_URL = (process.env.API_ORIGIN || "https://p2pfitechai.com").replace(/\/$/, "");
const _GCS_BUCKET  = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID || "";

const gcs = new Storage({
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

async function uploadToGCS(
  buffer: Buffer,
  mimetype: string,
  gcsPath: string,
): Promise<string> {
  await gcs.bucket(_GCS_BUCKET).file(gcsPath).save(buffer, {
    metadata: { contentType: mimetype, cacheControl: "public, max-age=31536000" },
  });
  return `${_BACKEND_URL}/api/v1/content/video-stream/${gcsPath}`;
}

// POST /user-posts  — authenticated user
// multipart fields: beforeImage (optional), afterImage (optional), caption (body)
export const createUserPost = async (req: Request, res: Response): Promise<void> => {
  try {
    const user    = req.user as JwtPayloadWithUser;
    const files   = req.files as Record<string, Express.Multer.File[]> | undefined;
    const caption = typeof req.body?.caption === "string" ? req.body.caption.trim() : "";
    if (caption.length > 1600) {
      res.status(400).json({ success: false, message: "Caption too long." });
      return;
    }

    const beforeFile = files?.beforeImage?.[0];
    const afterFile  = files?.afterImage?.[0];

    const video = files?.video?.[0];
    if (video && (beforeFile || afterFile || video.buffer.length < 24 ||
        video.buffer.toString("ascii", 4, 8) !== "ftyp" ||
        !/^(qt  |isom|iso[2-9]|mp4[12]|avc1|M4V )$/.test(video.buffer.toString("ascii", 8, 12)) ||
        !video.buffer.includes(Buffer.from("moov")) || !video.buffer.includes(Buffer.from("mdat")))) {
      res.status(400).json({ success: false, message: "Choose an MP4 or MOV video." });
      return;
    }
    if (!beforeFile && !afterFile && !video && !caption) {
      res.status(400).json({ success: false, message: "Provide at least one image or caption." });
      return;
    }

    // Decode real image bytes, honor EXIF orientation, and strip location
    // metadata before public storage. Never crop or constrain the aspect ratio.
    const normalize = async (file?: Express.Multer.File) => {
      if (!file) return null;
      const image = sharp(file.buffer, { limitInputPixels: 64000000 });
      const { format } = await image.metadata();
      if (format !== "jpeg" && format !== "png") throw new Error("Invalid photo");
      return {
        buffer: await (format === "jpeg" ? image.rotate().jpeg({ quality: 96 }) : image.rotate()).toBuffer(),
        format,
      };
    };
    let before, after;
    try {
      before = await normalize(beforeFile);
      after = await normalize(afterFile);
    } catch {
      res.status(400).json({ success: false, message: "Choose a valid JPEG or PNG photo." });
      return;
    }
    const ts = randomUUID();
    const mov = video?.buffer.toString("ascii", 8, 12) === "qt  ";
    const videoUrl = video ? await uploadToGCS(
      video.buffer, mov ? "video/quicktime" : "video/mp4",
      `user-posts/${ts}.${mov ? "mov" : "mp4"}`,
    ) : "";
    const save = (photo: Awaited<ReturnType<typeof normalize>>, side: string) =>
      photo ? uploadToGCS(
        photo.buffer,
        `image/${photo.format}`,
        `user-posts/${user.id}-${side}-${ts}.${photo.format}`,
      ) : "";
    const beforeImageUrl = await save(before, "before");
    const afterImageUrl = await save(after, "after");

    const post = await UserPostModel.create({
      userId: user.id,
      caption,
      videoUrl,
      beforeImageUrl,
      afterImageUrl,
    });

    res.status(201).json({ success: true, data: { post } });
  } catch (err: any) {
    res.status(500).json({ success: false, message: "Community posts unavailable." });
  }
};

// GET /user-posts — public, paginated
export const getUserPosts = async (req: Request, res: Response): Promise<void> => {
  try {
    const requestedPage = Number(req.query.page);
    const requestedLimit = Number(req.query.limit);
    const page = Number.isSafeInteger(requestedPage) &&
      requestedPage >= 1 && requestedPage <= Number.MAX_SAFE_INTEGER / 50
      ? requestedPage : 1;
    const limit = Number.isSafeInteger(requestedLimit) && requestedLimit >= 1
      ? Math.min(50, requestedLimit)
      : 20;
    const skip  = (page - 1) * limit;

    const [posts, total] = await Promise.all([
      UserPostModel.find({ isActive: true, isPublished: true })
        .populate("userId", "firstName")
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit),
      UserPostModel.countDocuments({ isActive: true, isPublished: true }),
    ]);

    res.set("Cache-Control", "no-store");
    res.json({
      success: true,
      data: { posts, total, page, pages: Math.ceil(total / limit) },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: "Community posts unavailable." });
  }
};
