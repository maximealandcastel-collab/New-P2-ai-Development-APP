import express, { Request, Response } from "express";
import { Storage } from "@google-cloud/storage";

/**
 * Streams workout videos from GCS object storage with HTTP range support
 * (required for iOS/Android video players to seek).
 * Mounted at /api/v1/content/video-stream/<gcs-object-path>
 */
const SIDECAR = "http://127.0.0.1:1106";
const storage = new Storage({
  credentials: {
    audience: "replit",
    subject_token_type: "access_token",
    token_url: `${SIDECAR}/token`,
    type: "external_account",
    credential_source: {
      url: `${SIDECAR}/credential`,
      format: { type: "json", subject_token_field_name: "access_token" },
    },
    universe_domain: "googleapis.com",
  },
  projectId: "",
});

const BUCKET = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID || "";

// Only objects under these prefixes may be streamed — everything else in the
// bucket (private uploads, other apps' assets) stays inaccessible.
const ALLOWED_PREFIXES = ["p2p-app-videos/", "trainer-headshots/", "trainer-stock-photos/", "user-photos/", "trainer-uploads/", "user-posts/", "gym-assets/logos/"];

const router = express.Router();

router.get(/^\/video-stream\/(.+)$/, async (req: Request, res: Response) => {
  try {
    const objectPath = (req.params as any)[0] as string;
    if (
      !BUCKET ||
      !objectPath ||
      objectPath.includes("..") ||
      !ALLOWED_PREFIXES.some((p) => objectPath.startsWith(p))
    ) {
      res.status(400).json({ success: false, message: "Bad video path" });
      return;
    }


    const file = storage.bucket(BUCKET).file(objectPath);
    const [exists] = await file.exists();
    if (!exists) {
      res.status(404).json({ success: false, message: "Video not found" });
      return;
    }
    const [meta] = await file.getMetadata();
    const size = Number(meta.size);
    const contentType = (meta.contentType as string) || "video/mp4";

    const range = req.headers.range;
    if (range) {
      // Strict single-range parsing: bytes=N-, bytes=N-M, bytes=-N
      const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      let start: number, end: number;
      if (m && m[1] === "" && m[2] !== "") {
        // suffix range: last N bytes
        const suffix = parseInt(m[2], 10);
        if (suffix === 0) {
          res.status(416).set("Content-Range", `bytes */${size}`).end();
          return;
        }
        start = Math.max(size - suffix, 0);
        end = size - 1;
      } else if (m && m[1] !== "") {
        start = parseInt(m[1], 10);
        end = m[2] !== "" ? Math.min(parseInt(m[2], 10), size - 1) : size - 1;
      } else {
        res.status(416).set("Content-Range", `bytes */${size}`).end();
        return;
      }
      if (start >= size || start > end) {
        res.status(416).set("Content-Range", `bytes */${size}`).end();
        return;
      }
      res.status(206).set({
        "Content-Range": `bytes ${start}-${end}/${size}`,
        "Accept-Ranges": "bytes",
        "Content-Length": end - start + 1,
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
      });
      file.createReadStream({ start, end }).on("error", () => res.end()).pipe(res);
    } else {
      res.status(200).set({
        "Content-Length": size,
        "Content-Type": contentType,
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=3600",
      });
      file.createReadStream().on("error", () => res.end()).pipe(res);
    }
  } catch (err: any) {
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
});

export const VideoStreamRoutes = router;
