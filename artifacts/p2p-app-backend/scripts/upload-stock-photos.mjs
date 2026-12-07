/**
 * upload-stock-photos.mjs
 * Uploads 250 workout stock images to GCS under trainer-stock-photos/
 * then updates every seeded trainer's profileImage in MongoDB.
 *
 * Run: DEFAULT_OBJECT_STORAGE_BUCKET_ID=<id> MONGO_URI=<uri> node scripts/upload-stock-photos.mjs
 */

import fs from "fs";
import path from "path";
import { Storage } from "@google-cloud/storage";
import mongoose from "mongoose";

const BUCKET    = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID || "";
const MONGO_URI = process.env.MONGO_URI || "";
const SIDECAR   = "http://127.0.0.1:1106";
const PREFIX    = "trainer-stock-photos/";
const IMG_DIR   = "/tmp/workout-images/workout";
const BASE_URL  = process.env.BACKEND_BASE_URL || "https://fit-tech-ai.replit.app";

if (!BUCKET)    { console.error("DEFAULT_OBJECT_STORAGE_BUCKET_ID not set"); process.exit(1); }
if (!MONGO_URI) { console.error("MONGO_URI not set"); process.exit(1); }

const storage = new Storage({
  credentials: {
    audience: "replit",
    subject_token_type: "access_token",
    token_url:  `${SIDECAR}/token`,
    type: "external_account",
    credential_source: {
      url: `${SIDECAR}/credential`,
      format: { type: "json", subject_token_field_name: "access_token" },
    },
    universe_domain: "googleapis.com",
  },
  projectId: "",
});

const trainerSchema = new mongoose.Schema(
  { profileImage: String, gender: String, imageIndex: Number, isBuiltIn: Boolean },
  { timestamps: true, strict: false }
);
const Trainer = mongoose.models.Trainer || mongoose.model("Trainer", trainerSchema);

async function uploadAll() {
  const files = fs.readdirSync(IMG_DIR)
    .filter(f => /\.(jpg|jpeg|png)$/i.test(f))
    .sort((a, b) => {
      const na = parseInt(a), nb = parseInt(b);
      return na - nb;
    });

  console.log(`\n📤 Uploading ${files.length} images to GCS bucket: ${BUCKET}\n`);

  const uploaded = [];
  const CONCURRENCY = 10;

  for (let i = 0; i < files.length; i += CONCURRENCY) {
    const batch = files.slice(i, i + CONCURRENCY);
    await Promise.all(batch.map(async (file) => {
      const localPath = path.join(IMG_DIR, file);
      const ext       = path.extname(file).toLowerCase();
      const gcsName   = file.replace(/\.(jpeg)$/i, ".jpg"); // normalize jpeg→jpg
      const gcsPath   = `${PREFIX}${gcsName}`;
      const mimeType  = ext === ".png" ? "image/png" : "image/jpeg";

      try {
        await storage.bucket(BUCKET).upload(localPath, {
          destination: gcsPath,
          metadata: { contentType: mimeType, cacheControl: "public, max-age=31536000" },
        });
        const url = `${BASE_URL}/api/v1/content/video-stream/${gcsPath}`;
        uploaded.push(url);
      } catch (err) {
        console.error(`  ❌ ${file}: ${err.message?.slice(0, 80)}`);
      }
    }));
    process.stdout.write(`\r  ✍️  ${Math.min(i + CONCURRENCY, files.length)}/${files.length} uploaded...`);
  }

  console.log(`\n\n✅ Uploaded ${uploaded.length} images to GCS\n`);
  return uploaded;
}

async function updateTrainers(photoUrls) {
  await mongoose.connect(MONGO_URI);
  console.log("✅ Connected to MongoDB");

  const seeded = await Trainer.find({ isBuiltIn: { $ne: true } })
    .sort({ createdAt: 1 })
    .select("_id gender imageIndex")
    .lean();

  console.log(`\n🖼  Assigning ${photoUrls.length} unique GCS photos to ${seeded.length} trainers...`);

  // Split by gender to keep consistent gender-appropriate photos
  const maleTrainers   = seeded.filter(t => (t.gender || (t.imageIndex < 80 ? "male" : "female")) === "male");
  const femaleTrainers = seeded.filter(t => (t.gender || (t.imageIndex < 80 ? "male" : "female")) !== "male");

  // First 150 photos → male (1.jpg - 150.jpg), last 100 → female (151.jpg - 250.jpg)
  // (rough split based on typical fitness stock packs which skew male-heavy)
  // We'll do a simple interleaved split based on total count
  const half   = Math.ceil(photoUrls.length / 2);
  const malePhotos   = photoUrls.slice(0, half);
  const femalePhotos = photoUrls.slice(half);

  const BATCH = 100;
  const ops   = [];

  for (let i = 0; i < maleTrainers.length; i++) {
    ops.push({
      updateOne: {
        filter: { _id: maleTrainers[i]._id },
        update: { $set: { profileImage: malePhotos[i % malePhotos.length] } },
      },
    });
  }
  for (let i = 0; i < femaleTrainers.length; i++) {
    ops.push({
      updateOne: {
        filter: { _id: femaleTrainers[i]._id },
        update: { $set: { profileImage: femalePhotos[i % femalePhotos.length] } },
      },
    });
  }

  for (let i = 0; i < ops.length; i += BATCH) {
    await Trainer.bulkWrite(ops.slice(i, i + BATCH), { ordered: false });
    process.stdout.write(`\r  ✍️  ${Math.min(i + BATCH, ops.length)}/${ops.length} updated...`);
  }

  // CRITICAL: sync User.profilePicture ← Trainer.profileImage.
  // The browse API populates userId.profilePicture from the User model, not Trainer.profileImage.
  // Without this sync, photo updates are invisible to the mobile client.
  console.log(`\n\n🔄 Syncing User.profilePicture...`);
  const User = mongoose.models.User || mongoose.model("User", new mongoose.Schema({}, { strict: false }));
  const allUpdated = await Trainer.find({ isBuiltIn: { $ne: true } }).select("userId profileImage").lean();
  const userOps = allUpdated.filter(t => t.userId && t.profileImage).map(t => ({
    updateOne: { filter: { _id: t.userId }, update: { $set: { profilePicture: t.profileImage } } },
  }));
  for (let i = 0; i < userOps.length; i += BATCH) {
    await User.bulkWrite(userOps.slice(i, i + BATCH), { ordered: false });
  }
  console.log(`  ✅ Synced ${userOps.length} User.profilePicture fields`);

  console.log(`\n\n✅ All trainers updated!`);
  console.log(`   Male trainers: ${maleTrainers.length} → cycling ${malePhotos.length} photos (~${Math.ceil(maleTrainers.length/malePhotos.length)} repeats each)`);
  console.log(`   Female trainers: ${femaleTrainers.length} → cycling ${femalePhotos.length} photos (~${Math.ceil(femaleTrainers.length/femalePhotos.length)} repeats each)`);

  await mongoose.disconnect();
}

async function main() {
  const photoUrls = await uploadAll();
  if (photoUrls.length === 0) {
    console.error("No photos uploaded — aborting DB update");
    process.exit(1);
  }
  await updateTrainers(photoUrls);
}

main().catch(e => { console.error(e); process.exit(1); });
