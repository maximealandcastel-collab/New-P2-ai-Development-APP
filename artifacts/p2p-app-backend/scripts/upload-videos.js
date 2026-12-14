/**
 * One-off: upload the founder's Dropbox video dump to GCS object storage
 * and seed Content docs so the app's video feed serves real videos.
 *
 * Usage: node scripts/upload-videos.js /tmp/dbx/extracted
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

async function main() {
  const root = process.argv[2];
  if (!root || !BUCKET) throw new Error("need root dir arg and DEFAULT_OBJECT_STORAGE_BUCKET_ID");
  await mongoose.connect(MONGO);
  const db = mongoose.connection.db;

  const trainer = await db.collection("trainers").findOne({ name: "Coach Max" });
  if (!trainer) throw new Error("Coach Max trainer not found");

  // Find (or create) Coach Max's categories for legs + community
  async function ensureCategory(name, slug, description) {
    let cat = await db.collection("categories").findOne({ trainerId: trainer._id, slug });
    if (!cat) {
      const r = await db.collection("categories").insertOne({
        trainerId: trainer._id, category: name, slug, description,
        isActive: true, createdAt: new Date(), updatedAt: new Date(), __v: 0,
      });
      cat = { _id: r.insertedId };
      console.log("created category", slug);
    }
    return cat._id;
  }
  const legsCat = await ensureCategory("Legs", "legs", "Leg day training videos");
  const commCat = await ensureCategory("Community", "community", "Community workout videos");

  const bucket = storage.bucket(BUCKET);
  const entries = [];
  (function walk(dir, rel) {
    for (const f of fs.readdirSync(dir)) {
      const full = path.join(dir, f);
      const r = rel ? rel + "/" + f : f;
      if (fs.statSync(full).isDirectory()) walk(full, r);
      else entries.push({ full, rel: r });
    }
  })(root, "");

  const videos = entries.filter((e) => VIDEO_EXT.has(path.extname(e.rel).toLowerCase()));
  console.log("videos to upload:", videos.length);

  let legsN = 0, commN = 0, uploaded = 0, skipped = 0;
  for (const v of videos) {
    const isLegs = /^legs\//i.test(v.rel);
    const n = isLegs ? ++legsN : ++commN;
    const ext = path.extname(v.rel).toLowerCase();
    const key = `p2p-app-videos/${isLegs ? "legs" : "community"}/${String(n).padStart(3, "0")}${ext}`;
    const gcsFile = bucket.file(key);
    const [exists] = await gcsFile.exists();
    if (!exists) {
      await bucket.upload(v.full, {
        destination: key,
        resumable: true,
        metadata: { contentType: ext === ".mov" ? "video/quicktime" : "video/mp4" },
      });
      uploaded++;
    } else skipped++;

    const title = isLegs ? `Leg Day — Drill ${n}` : `Coach Max Session ${n}`;
    await db.collection("contents").updateOne(
      { videoUrl: `/api/v1/content/video-stream/${key}` },
      {
        $setOnInsert: {
          trainerId: trainer._id,
          categoryId: isLegs ? legsCat : commCat,
          title,
          description: isLegs ? "Lower-body training video" : "Community workout video",
          contentType: "video",
          audience: "trainer", // trainer library by default; community links come separately
          videoUrl: `/api/v1/content/video-stream/${key}`,
          muscleGroups: isLegs ? ["legs", "lower_body"] : ["full_body"],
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
    if ((uploaded + skipped) % 10 === 0) console.log("progress:", uploaded + skipped, "/", videos.length);
  }
  console.log("done. uploaded:", uploaded, "skipped(existing):", skipped, "legs:", legsN, "community:", commN);
  await mongoose.disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
