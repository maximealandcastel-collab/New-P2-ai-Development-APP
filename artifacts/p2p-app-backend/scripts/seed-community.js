/**
 * Upload a folder of community reels to GCS and seed Content docs
 * with audience:"community" so they appear in the app's Community tab.
 *
 * Usage: node scripts/seed-community.js <localDir> <gcsSubdir> <titlePrefix>
 * e.g.   node scripts/seed-community.js /tmp/gdrive/bundleC health-ai "Health AI Reel"
 * Idempotent: skips existing GCS objects, upserts by videoUrl. Parallel uploads.
 */
const fs = require("fs");
const path = require("path");
const { Storage } = require("@google-cloud/storage");
const mongoose = require("mongoose");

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

const BUCKET = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
const MONGO = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/p2p-fittech";
const VIDEO_EXT = new Set([".mp4", ".mov", ".m4v"]);
const CONCURRENCY = 8;

async function main() {
  const [dir, sub, titlePrefix] = process.argv.slice(2);
  if (!dir || !sub || !titlePrefix || !BUCKET) throw new Error("usage: seed-community.js <dir> <gcsSubdir> <titlePrefix>");
  await mongoose.connect(MONGO);
  const db = mongoose.connection.db;
  const trainer = await db.collection("trainers").findOne({ name: "Coach Max" });
  let cat = await db.collection("categories").findOne({ trainerId: trainer._id, slug: "community" });
  if (!cat) throw new Error("community category missing");

  const files = fs.readdirSync(dir)
    .filter((f) => VIDEO_EXT.has(path.extname(f).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  console.log("videos:", files.length);

  // Track uploaded originals so the downloader can skip re-fetching them
  // after local files are deleted to stay under the /tmp disk quota.
  const doneFile = dir.replace(/\/$/, "") + ".done";
  const deleteLocal = process.argv.includes("--delete");

  const bucket = storage.bucket(BUCKET);
  let uploaded = 0, skipped = 0, idx = 0;

  async function worker() {
    while (true) {
      const i = idx++;
      if (i >= files.length) return;
      const f = files[i];
      const ext = path.extname(f).toLowerCase();
      // Stable key from the original filename (digits kept for ordering/title)
      const slug = path.basename(f, ext).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(-60) || `v${i}`;
      const digits = (path.basename(f, ext).match(/(\d+)(?!.*\d)/) || [])[1];
      const n = digits ? parseInt(digits, 10) : i + 1;
      const key = `p2p-app-videos/community/${sub}/${slug}${ext}`;
      const gcsFile = bucket.file(key);
      const [exists] = await gcsFile.exists();
      if (!exists) {
        await bucket.upload(path.join(dir, f), {
          destination: key,
          resumable: true,
          metadata: { contentType: ext === ".mov" ? "video/quicktime" : "video/mp4" },
        });
        uploaded++;
      } else skipped++;
      await db.collection("contents").updateOne(
        { videoUrl: `/api/v1/content/video-stream/${key}` },
        {
          $setOnInsert: {
            trainerId: trainer._id,
            categoryId: cat._id,
            title: `${titlePrefix} ${n}`,
            description: "Community fitness reel",
            contentType: "video",
            audience: "community",
            videoUrl: `/api/v1/content/video-stream/${key}`,
            muscleGroups: ["full_body"],
            difficulty: "all",
            equipment: [],
            isPublished: true,
            isActive: true,
            status: "published",
            createdAt: new Date(),
            updatedAt: new Date(),
            __v: 0,
          },
        },
        { upsert: true },
      );
      fs.appendFileSync(doneFile, f + "\n");
      if (deleteLocal) { try { fs.unlinkSync(path.join(dir, f)); } catch {} }
      const t = uploaded + skipped;
      if (t % 50 === 0) console.log("progress:", t, "/", files.length);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log("done. uploaded:", uploaded, "skipped:", skipped);
  await mongoose.disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
