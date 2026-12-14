/**
 * upload-collage-crops.mjs
 * Uploads all /tmp/trainer-crops/*.jpg to GCS under trainer-stock-photos/collage/
 * then updates every non-built-in trainer's profileImage in MongoDB.
 *
 * Run:
 *   DEFAULT_OBJECT_STORAGE_BUCKET_ID=<id> MONGO_URI=<uri> \
 *   node scripts/upload-collage-crops.mjs
 */

import fs   from "fs";
import path from "path";
import { Storage } from "@google-cloud/storage";
import mongoose from "mongoose";

const BUCKET    = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID || "";
const MONGO_URI = process.env.MONGO_URI || "";
const SIDECAR   = "http://127.0.0.1:1106";
const PREFIX    = "trainer-stock-photos/collage/";
const CROPS_DIR = "/tmp/trainer-crops";
const BASE_URL  = "https://fit-tech-ai.replit.app";

if (!BUCKET)    { console.error("DEFAULT_OBJECT_STORAGE_BUCKET_ID not set"); process.exit(1); }
if (!MONGO_URI) { console.error("MONGO_URI not set"); process.exit(1); }

const storage = new Storage({
  credentials: {
    audience:           "replit",
    subject_token_type: "access_token",
    token_url:          `${SIDECAR}/token`,
    type:               "external_account",
    credential_source: {
      url:    `${SIDECAR}/credential`,
      format: { type: "json", subject_token_field_name: "access_token" },
    },
    universe_domain: "googleapis.com",
  },
  projectId: "",
});

const trainerSchema = new mongoose.Schema(
  { profileImage: String, gender: String, isBuiltIn: Boolean, isPinned: Boolean },
  { timestamps: true, strict: false }
);
const Trainer = mongoose.models.Trainer || mongoose.model("Trainer", trainerSchema);

// ── Step 1: upload all crop files to GCS ────────────────────────────────────
async function uploadAll() {
  const files = fs.readdirSync(CROPS_DIR)
    .filter(f => /\.jpg$/i.test(f))
    .sort();

  console.log(`\n📤  Uploading ${files.length} crop images to GCS …`);

  const urls = [];
  const CONCURRENCY = 12;

  for (let i = 0; i < files.length; i += CONCURRENCY) {
    const batch = files.slice(i, i + CONCURRENCY);
    const results = await Promise.all(batch.map(async (file) => {
      const localPath = path.join(CROPS_DIR, file);
      const gcsPath   = `${PREFIX}${file}`;
      try {
        await storage.bucket(BUCKET).upload(localPath, {
          destination: gcsPath,
          metadata: { contentType: "image/jpeg" },
        });
        const url = `${BASE_URL}/api/v1/content/video-stream/${gcsPath}`;
        return url;
      } catch (err) {
        console.error(`  ❌ ${file}: ${err.message}`);
        return null;
      }
    }));
    const good = results.filter(Boolean);
    urls.push(...good);
    process.stdout.write(`\r  ✅  ${urls.length} / ${files.length} uploaded`);
  }

  console.log(`\n  Done — ${urls.length} URLs ready.\n`);
  return urls;
}

// ── Step 2: assign photos to every seeded trainer ────────────────────────────
async function assignPhotos(photoUrls) {
  await mongoose.connect(MONGO_URI);
  console.log("🔗  Connected to MongoDB");

  // Get all non-built-in trainers (seeded catalog)
  const trainers = await Trainer.find({ isBuiltIn: { $ne: true } })
    .select("_id gender profileImage")
    .lean();

  console.log(`👥  Found ${trainers.length} seeded trainers`);
  console.log(`🖼️   Photo pool: ${photoUrls.length} unique images`);

  // Split pool by colour keyword for balanced variety:
  // We want each trainer to get ONE specific url; cycle through the full pool
  // so no two adjacent trainers look identical.
  let updated = 0;
  const errors = [];
  const BATCH = 50;

  for (let i = 0; i < trainers.length; i += BATCH) {
    const slice = trainers.slice(i, i + BATCH);
    await Promise.all(slice.map(async (t, j) => {
      const idx  = (i + j) % photoUrls.length;
      const url  = photoUrls[idx];
      try {
        await Trainer.updateOne({ _id: t._id }, { $set: { profileImage: url } });
        updated++;
      } catch (err) {
        errors.push(`${t._id}: ${err.message}`);
      }
    }));
    process.stdout.write(`\r  ✅  ${updated} / ${trainers.length} trainers updated`);
  }

  console.log(`\n\n📊  Assignment complete:`);
  console.log(`   ✅ Updated : ${updated}`);
  if (errors.length) {
    console.log(`   ❌ Errors  : ${errors.length}`);
    errors.slice(0, 5).forEach(e => console.log(`      ${e}`));
  }

  await mongoose.disconnect();
}

async function main() {
  const urls = await uploadAll();
  if (urls.length === 0) { console.error("No images uploaded — aborting."); process.exit(1); }
  await assignPhotos(urls);
  console.log("\n🎉  All done!\n");
}

main().catch(err => { console.error(err); process.exit(1); });
