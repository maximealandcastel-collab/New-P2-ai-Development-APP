/**
 * Seed Content docs from existing GCS objects — no local files needed.
 * Uses bulkWrite for speed. Safe to re-run (upsert by videoUrl).
 *
 * Usage: MONGO_URI=$MONGO_URL node scripts/seed-from-gcs.js
 */
const { Storage } = require("@google-cloud/storage");
const mongoose = require("mongoose");
const path = require("path");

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

const BUCKET_ID = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
const MONGO = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/p2p-fittech";
const VIDEO_EXT = new Set([".mp4", ".mov", ".m4v", ".webm"]);

async function ensureDoc(db, col, filter, doc) {
  const r = await db.collection(col).findOneAndUpdate(
    filter, { $setOnInsert: doc }, { upsert: true, returnDocument: "after" }
  );
  return r.value || await db.collection(col).findOne(filter);
}

async function main() {
  if (!BUCKET_ID) throw new Error("DEFAULT_OBJECT_STORAGE_BUCKET_ID not set");
  console.log("Connecting to:", MONGO.replace(/\/\/.*@/, "//***@"));

  await mongoose.connect(MONGO, { serverSelectionTimeoutMS: 15000, connectTimeoutMS: 15000 });
  const db = mongoose.connection.db;
  console.log("Connected ✓");

  // Ensure Coach Max trainer
  let trainer = await db.collection("trainers").findOne({ name: "Coach Max" });
  if (!trainer) {
    const r = await db.collection("trainers").insertOne({
      name: "Coach Max", bio: "Your AI personal trainer",
      isActive: true, createdAt: new Date(), updatedAt: new Date(), __v: 0,
    });
    trainer = { _id: r.insertedId };
    console.log("Created Coach Max");
  }

  // Ensure categories
  async function ensureCat(slug, name) {
    let c = await db.collection("categories").findOne({ trainerId: trainer._id, slug });
    if (!c) {
      const r = await db.collection("categories").insertOne({
        trainerId: trainer._id, category: name, slug, description: name,
        isActive: true, createdAt: new Date(), updatedAt: new Date(), __v: 0,
      });
      c = { _id: r.insertedId };
      console.log("Created category:", slug);
    }
    return c;
  }
  const legsCat = await ensureCat("legs", "Legs");
  const commCat = await ensureCat("community", "Community");

  // List GCS objects
  console.log("Listing GCS objects...");
  const [files] = await storage.bucket(BUCKET_ID).getFiles({ prefix: "p2p-app-videos/" });
  const videoFiles = files.filter(f => VIDEO_EXT.has(path.extname(f.name).toLowerCase()));
  console.log(`Found ${videoFiles.length} video files in GCS`);

  // Build bulkWrite ops
  const now = new Date();
  const ops = videoFiles.map((file, i) => {
    const key = file.name;
    const videoUrl = `/api/v1/content/video-stream/${key}`;
    const parts = key.split("/");
    const subdir = parts[1] || "community";
    const audience = subdir === "legs" ? "trainer" : "community";
    const catId = subdir === "legs" ? legsCat._id : commCat._id;
    const basename = path.basename(key, path.extname(key));
    const n = (basename.match(/(\d+)(?!.*\d)/) || [])[1];
    const title = subdir === "legs"
      ? `Coach Max — Leg Session ${n || basename}`
      : `Coach Max Session ${n || basename}`;

    return {
      updateOne: {
        filter: { videoUrl },
        update: {
          $setOnInsert: { createdAt: now },
          $set: {
            trainerId: trainer._id, categoryId: catId,
            title, videoUrl, audience,
            isActive: true, updatedAt: now, __v: 0,
          },
        },
        upsert: true,
      },
    };
  });

  // Execute in batches of 500
  const BATCH = 500;
  let totalUpserted = 0, totalMatched = 0;
  for (let i = 0; i < ops.length; i += BATCH) {
    const batch = ops.slice(i, i + BATCH);
    const r = await db.collection("contents").bulkWrite(batch, { ordered: false });
    totalUpserted += r.upsertedCount;
    totalMatched  += r.matchedCount;
    console.log(`Batch ${Math.floor(i/BATCH)+1}/${Math.ceil(ops.length/BATCH)}: +${r.upsertedCount} new, ${r.matchedCount} existed`);
  }

  const total = await db.collection("contents").countDocuments({ isActive: true });
  console.log(`\n✅ Seeded: ${totalUpserted} new, ${totalMatched} existed`);
  console.log(`Production 'contents' collection: ${total} active docs`);
  await mongoose.disconnect();
}

main().catch(e => { console.error("❌", e.message); process.exit(1); });
