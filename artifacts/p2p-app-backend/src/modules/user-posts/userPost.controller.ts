import sharp from "sharp";
import { Request, Response } from "express";
import { Storage } from "@google-cloud/storage";
import { UserPostModel } from "./userPost.model";
import { JwtPayloadWithUser } from "../../middlewares/userVerification";

const _SIDECAR     = "http://127.0.0.1:1106";
const _BACKEND_URL = (process.env.API_ORIGIN || "https://fit-tech-ai.replit.app").replace(/\/$/, "");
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
    const caption = (req.body.caption as string) || "";

    const beforeFile = files?.beforeImage?.[0];
    const afterFile  = files?.afterImage?.[0];

    if (!beforeFile && !afterFile && !caption) {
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
    const ts = Date.now();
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
      beforeImageUrl,
      afterImageUrl,
    });

    res.status(201).json({ success: true, data: { post } });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /user-posts — public, paginated
export const getUserPosts = async (req: Request, res: Response): Promise<void> => {
  try {
    const page  = Math.max(1, Number(req.query.page)  || 1);
    const limit = Math.min(50, Number(req.query.limit) || 20);
    const skip  = (page - 1) * limit;

    const [posts, total] = await Promise.all([
      UserPostModel.find({ isActive: true, isPublished: true })
        .populate("userId", "name profilePicture")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      UserPostModel.countDocuments({ isActive: true, isPublished: true }),
    ]);

    res.json({
      success: true,
      data: { posts, total, page, pages: Math.ceil(total / limit) },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};
