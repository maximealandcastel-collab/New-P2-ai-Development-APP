/**
 * uploadAndAssignAIPhotos.mjs
 *
 * Reads AI-generated photos from /tmp/ai-photos/{gender}-{skin_slug}-{n}.jpg,
 * uploads each to GCS under "ai-trainer-photos/", then assigns them to the
 * 350 catalog trainers in Atlas (matched by gender + skin_tone tag).
 *
 * Usage:
 *   MONGO_URL="..." DEFAULT_OBJECT_STORAGE_BUCKET_ID="..." \
 *   node scripts/uploadAndAssignAIPhotos.mjs
 */

import dns from "dns/promises";
import { readFileSync, readdirSync, existsSync } from "fs";
import { join } from "path";
import mongoose from "mongoose";
import { Storage } from "@google-cloud/storage";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname } from "path";

dotenv.config({ path: join(dirname(fileURLToPath(import.meta.url)), "../.env") });
dns.setServers(["1.1.1.1", "1.0.0.1"]);

const MONGO_URL = process.env.MONGO_URL || process.env.MONGO_URI;
const BUCKET_ID = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
const PHOTOS_DIR = "/home/runner/workspace/tmp/ai-photos";

if (!BUCKET_ID) throw new Error("DEFAULT_OBJECT_STORAGE_BUCKET_ID not set");
if (!MONGO_URL)  throw new Error("MONGO_URL not set");

const SIDECAR = "http://127.0.0.1:1106";
const storage = new Storage({
  credentials: {
    audience: "replit", subject_token_type: "access_token",
    token_url: `${SIDECAR}/token`, type: "external_account",
    credential_source: { url: `${SIDECAR}/credential`, format: { type: "json", subject_token_field_name: "access_token" } },
    universe_domain: "googleapis.com",
  },
  projectId: "",
});
const bucket = storage.bucket(BUCKET_ID);

const trainerSchema = new mongoose.Schema({}, { strict: false });
const userSchema    = new mongoose.Schema({}, { strict: false });
const Trainer = mongoose.models.Trainer || mongoose.model("Trainer", trainerSchema, "trainers");
const User    = mongoose.models.User    || mongoose.model("User",    userSchema,    "users");

// skin_tone value → filename slug (must match what CodeExecution uses)
const SLUG_MAP = {
  "fair skin tone":        "fair",
  "light skin tone":       "light",
  "olive skin tone":       "olive",
  "tan skin tone":         "tan",
  "medium-dark skin tone": "mediumdark",
  "brown skin tone":       "brown",
  "deep skin tone":        "deep",
};

async function uploadFile(localPath, gcsName) {
  const buf  = readFileSync(localPath);
  const file = bucket.file(gcsName);
  await file.save(buf, {
    metadata: { contentType: "image/jpeg", cacheControl: "public, max-age=31536000" }
  });
  return `https://storage.googleapis.com/${BUCKET_ID}/${gcsName}`;
}

async function main() {
  if (!existsSync(PHOTOS_DIR)) throw new Error(`No photos dir at ${PHOTOS_DIR}`);

  const files = readdirSync(PHOTOS_DIR).filter(f => f.endsWith(".jpg") || f.endsWith(".png"));
  console.log(`📁 Found ${files.length} generated photos in ${PHOTOS_DIR}`);

  // Build map: "male-fair" → [url1, url2, ...]
  const poolMap = {};  // key = "gender-slug"

  console.log("☁️  Uploading to GCS...");
  let uploaded = 0;
  for (const file of files) {
    const gcsName = `ai-trainer-photos/${file}`;
    const localPath = join(PHOTOS_DIR, file);
    try {
      const url = await uploadFile(localPath, gcsName);
      // Parse key from filename: male-fair-1.jpg → "male-fair"
      const key = file.replace(/-\d+\.(jpg|png)$/, "");
      if (!poolMap[key]) poolMap[key] = [];
      poolMap[key].push(url);
      uploaded++;
      process.stdout.write(`\r  ${uploaded}/${files.length}`);
    } catch (err) {
      console.error(`\n  ❌ ${file}: ${err.message}`);
    }
  }
  console.log(`\n✅ Uploaded ${uploaded} photos\n`);
  console.log("Pools:", Object.fromEntries(Object.entries(poolMap).map(([k,v]) => [k, v.length])));

  // Connect to Atlas
  console.log("\n🔗 Connecting to Atlas...");
  await mongoose.connect(MONGO_URL);
  console.log("✅ Connected\n");

  // Find the 350 catalog trainers (by email domain)
  const catalogTrainers = await Trainer
    .find({ isBuiltIn: { $ne: true } })
    .select("_id userId name gender trainingStyleTags")
    .sort({ createdAt: -1 })
    .lean();

  // We need to get skin_tone from the User model (stored via trainingStyleTags or we join from seeded data)
  // Better: match by querying users whose email ends in @p2pfitechai-catalog.com and joining
  const catalogEmails = await User
    .find({ email: /@p2pfitechai-catalog\.com$/ })
    .select("_id gender")
    .lean();
  const catalogUserIds = new Set(catalogEmails.map(u => String(u._id)));

  const newTrainers = catalogTrainers.filter(t => catalogUserIds.has(String(t.userId)));
  console.log(`👥 Catalog trainers found: ${newTrainers.length}`);

  // Load the original JSON to get skin_tone per trainer name
  const jsonPath = "/home/runner/workspace/attached_assets/trainers_1786738927958.json";
  const rawJson  = JSON.parse(readFileSync(jsonPath, "utf8"));
  const skinToneByName = {};
  for (const t of rawJson) {
    skinToneByName[t.name] = t.tags.skin_tone;
  }

  // Assign photos
  const poolCursors = {};  // key → current index
  const ops = [];

  for (const trainer of newTrainers) {
    const skinTone = skinToneByName[trainer.name];
    const slug     = SLUG_MAP[skinTone] || "light";
    const key      = `${trainer.gender}-${slug}`;
    const pool     = poolMap[key] || Object.values(poolMap).flat();  // fallback

    if (!poolCursors[key]) poolCursors[key] = 0;
    const url = pool[poolCursors[key] % pool.length];
    poolCursors[key]++;

    ops.push({
      updateOne: {
        filter: { _id: trainer._id },
        update: { $set: { profileImage: url } }
      }
    });
  }

  console.log(`✍️  Assigning ${ops.length} photos...`);
  for (let i = 0; i < ops.length; i += 100) {
    await Trainer.bulkWrite(ops.slice(i, i + 100), { ordered: false });
  }

  // Sync User.profilePicture
  console.log("🔄 Syncing User.profilePicture...");
  const updated = await Trainer
    .find({ _id: { $in: newTrainers.map(t => t._id) } })
    .select("userId profileImage").lean();

  const userOps = updated.filter(t => t.userId && t.profileImage).map(t => ({
    updateOne: {
      filter: { _id: t.userId },
      update: { $set: { profilePicture: t.profileImage } }
    }
  }));
  for (let i = 0; i < userOps.length; i += 100) {
    await User.bulkWrite(userOps.slice(i, i + 100), { ordered: false });
  }
  console.log(`  ✅ Synced ${userOps.length} users`);

  // Summary
  console.log("\n📊 Assignment summary:");
  for (const [key, idx] of Object.entries(poolCursors)) {
    const pool = poolMap[key] || [];
    const trainersInGroup = idx;
    const repeats = pool.length > 0 ? Math.ceil(trainersInGroup / pool.length) : "N/A";
    console.log(`   ${key.padEnd(20)} ${trainersInGroup} trainers / ${pool.length} photos → ~${repeats}× repeats`);
  }

  await mongoose.disconnect();
  console.log("\n✅ Done.");
}

main().catch(err => {
  console.error("❌ Failed:", err.message);
  process.exit(1);
});
