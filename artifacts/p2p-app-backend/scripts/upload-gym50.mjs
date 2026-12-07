/**
 * upload-gym50.mjs — uploads 50 gym stock photos to GCS then blends them
 * into the trainer profileImage pool alongside the existing 238.
 */
import fs from "fs";
import path from "path";
import { Storage } from "@google-cloud/storage";
import mongoose from "mongoose";

const BUCKET    = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID || "";
const MONGO_URI = process.env.MONGO_URI || "";
const SIDECAR   = "http://127.0.0.1:1106";
const PREFIX    = "trainer-stock-photos/";
const IMG_DIR   = "/tmp/gym50";
const BASE_URL  = "https://fit-tech-ai.replit.app";

if (!BUCKET)    { console.error("DEFAULT_OBJECT_STORAGE_BUCKET_ID not set"); process.exit(1); }
if (!MONGO_URI) { console.error("MONGO_URI not set"); process.exit(1); }

const storage = new Storage({
  credentials: {
    audience: "replit", subject_token_type: "access_token",
    token_url:  `${SIDECAR}/token`, type: "external_account",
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

async function main() {
  // 1. Upload 50 new images (offset index from 251 to avoid clashing with 1-238)
  const files = fs.readdirSync(IMG_DIR)
    .filter(f => /\.(jpg|jpeg|png)$/i.test(f))
    .sort((a, b) => {
      const na = parseInt(a.replace(/\D/g, ""));
      const nb = parseInt(b.replace(/\D/g, ""));
      return na - nb;
    });

  console.log(`\n📤 Uploading ${files.length} gym stock photos...`);
  const newUrls = [];
  const CONC = 8;
  for (let i = 0; i < files.length; i += CONC) {
    const batch = files.slice(i, i + CONC);
    await Promise.all(batch.map(async (f, bi) => {
      const idx      = 251 + i + bi;
      const gcsName  = `gym-stock-${idx:03d}.jpg`.replace(/:03d/, String(idx).padStart(3, "0"));
      const gcsPath  = `${PREFIX}${idx.toString().padStart(3,"0")}-gym.jpg`;
      const local    = path.join(IMG_DIR, f);
      await storage.bucket(BUCKET).upload(local, {
        destination: gcsPath,
        metadata: { contentType: "image/jpeg", cacheControl: "public, max-age=31536000" },
      });
      const url = `${BASE_URL}/api/v1/content/video-stream/${gcsPath}`;
      newUrls[i + bi] = url;
    }));
    process.stdout.write(`\r  ✅ ${Math.min(i + CONC, files.length)}/${files.length} uploaded...`);
  }
  console.log(`\n\n✅ Uploaded ${newUrls.filter(Boolean).length} new photos`);

  // 2. Re-assign ALL seeded trainers using the combined pool (original 238 + 50 new)
  await mongoose.connect(MONGO_URI);
  console.log("✅ Connected to MongoDB");

  // Reconstruct the original 238 URLs
  const oldUrls = Array.from({ length: 238 }, (_, i) => {
    const n = i + 1;
    const ext = [7,9,10].includes(n) ? "jpeg" : "jpg"; // rough approximation — actual names vary
    return `${BASE_URL}/api/v1/content/video-stream/${PREFIX}${n}.jpg`;
  });

  // Actually just query GCS for exact names — easier: list the bucket prefix
  const [gcsFiles] = await storage.bucket(BUCKET).getFiles({ prefix: PREFIX });
  const allUrls = gcsFiles
    .map(f => `${BASE_URL}/api/v1/content/video-stream/${f.name}`)
    .sort();

  console.log(`\n🖼  Combined pool: ${allUrls.length} unique photos`);

  const seeded = await Trainer.find({ isBuiltIn: { $ne: true } })
    .sort({ createdAt: 1 })
    .select("_id gender imageIndex")
    .lean();

  const males   = seeded.filter(t => (t.gender || (t.imageIndex < 80 ? "male" : "female")) === "male");
  const females = seeded.filter(t => (t.gender || (t.imageIndex < 80 ? "male" : "female")) !== "male");

  // Split pool roughly 50/50 by gender
  const half = Math.ceil(allUrls.length / 2);
  const malePool   = allUrls.slice(0, half);
  const femalePool = allUrls.slice(half);

  const ops = [
    ...males.map((t, i) => ({
      updateOne: { filter: { _id: t._id }, update: { $set: { profileImage: malePool[i % malePool.length] } } },
    })),
    ...females.map((t, i) => ({
      updateOne: { filter: { _id: t._id }, update: { $set: { profileImage: femalePool[i % femalePool.length] } } },
    })),
  ];

  const BATCH = 100;
  for (let i = 0; i < ops.length; i += BATCH) {
    await Trainer.bulkWrite(ops.slice(i, i + BATCH), { ordered: false });
    process.stdout.write(`\r  ✍️  ${Math.min(i + BATCH, ops.length)}/${ops.length} trainers updated...`);
  }

  console.log(`\n\n🎉 Done!`);
  console.log(`   Total photos in pool: ${allUrls.length}`);
  console.log(`   Males  (${males.length}): each photo repeats ~${Math.ceil(males.length / malePool.length)}x`);
  console.log(`   Females (${females.length}): each photo repeats ~${Math.ceil(females.length / femalePool.length)}x`);
  await mongoose.disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
