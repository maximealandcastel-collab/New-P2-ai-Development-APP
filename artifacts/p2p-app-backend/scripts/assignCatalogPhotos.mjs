/**
 * assignCatalogPhotos.mjs
 *
 * Assigns photos ONLY to the 350 new catalog trainers (those without a
 * profileImage). Uses the approved pools already built in /tmp caches and
 * the GCS zip cache — no new Claude vision calls needed.
 *
 * Usage:
 *   MONGO_URL="..." node scripts/assignCatalogPhotos.mjs
 */

import dns from "dns/promises";
import { readFileSync, existsSync } from "fs";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

dotenv.config({ path: join(dirname(fileURLToPath(import.meta.url)), "../.env") });
dns.setServers(["1.1.1.1", "1.0.0.1"]);

const MONGO_URL = process.env.MONGO_URL || process.env.MONGO_URI;
const PEXELS_M_CACHE  = "/tmp/pexels-male-vision-cache.json";
const PEXELS_F_CACHE  = "/tmp/pexels-female-vision-cache.json";
const GCS_CACHE_FILE  = "/tmp/gcs-zip-vision-cache.json";

// ── Minimal schemas ───────────────────────────────────────────────────────────
const trainerSchema = new mongoose.Schema({}, { strict: false });
const userSchema    = new mongoose.Schema({}, { strict: false });

const Trainer = mongoose.models.Trainer || mongoose.model("Trainer", trainerSchema, "trainers");
const User    = mongoose.models.User    || mongoose.model("User",    userSchema,    "users");

// ── Build photo pools from caches ─────────────────────────────────────────────
function buildPool(gender) {
  const pool = [];

  // GCS zip photos
  if (existsSync(GCS_CACHE_FILE)) {
    const gcs = JSON.parse(readFileSync(GCS_CACHE_FILE, "utf8"));
    for (const v of Object.values(gcs)) {
      if (v.label === gender && v.url) pool.push(v.url);
    }
  }

  // Pexels approved photos
  const pexelsFile = gender === "male" ? PEXELS_M_CACHE : PEXELS_F_CACHE;
  if (existsSync(pexelsFile)) {
    const px = JSON.parse(readFileSync(pexelsFile, "utf8"));
    for (const v of Object.values(px)) {
      if (v.passed && v.gcsUrl) pool.push(v.gcsUrl);
    }
  }

  return pool;
}

async function main() {
  if (!MONGO_URL) throw new Error("MONGO_URL not set");

  const malePool   = buildPool("male");
  const femalePool = buildPool("female");
  console.log(`📸 Pool loaded: ${malePool.length} male  ${femalePool.length} female`);

  console.log("🔗 Connecting to Atlas...");
  await mongoose.connect(MONGO_URL);
  console.log("✅ Connected\n");

  // Get all existing trainers with photos (to know which URLs are taken)
  const withPhotos = await Trainer
    .find({ isBuiltIn: { $ne: true }, profileImage: { $exists: true, $ne: null } })
    .select("profileImage gender")
    .lean();

  const usedMale   = new Set(withPhotos.filter(t => t.gender === "male").map(t => t.profileImage));
  const usedFemale = new Set(withPhotos.filter(t => t.gender === "female").map(t => t.profileImage));
  console.log(`🔍 Already assigned: ${usedMale.size} male  ${usedFemale.size} female`);

  // Available (unused) photos
  const availMale   = malePool.filter(url => !usedMale.has(url));
  const availFemale = femalePool.filter(url => !usedFemale.has(url));
  console.log(`✅ Available:        ${availMale.length} male  ${availFemale.length} female`);

  // New catalog trainers without photos
  const newMale = await Trainer
    .find({ isBuiltIn: { $ne: true }, gender: "male",
            $or: [{ profileImage: null }, { profileImage: { $exists: false } }] })
    .select("_id userId name profileImage")
    .sort({ createdAt: -1 })
    .lean();

  const newFemale = await Trainer
    .find({ isBuiltIn: { $ne: true }, gender: "female",
            $or: [{ profileImage: null }, { profileImage: { $exists: false } }] })
    .select("_id userId name profileImage")
    .sort({ createdAt: -1 })
    .lean();

  console.log(`\n👥 Trainers needing photos: ${newMale.length} male  ${newFemale.length} female`);

  if (newMale.length === 0 && newFemale.length === 0) {
    console.log("✅ All catalog trainers already have photos. Nothing to do.");
    await mongoose.disconnect();
    return;
  }

  if (availMale.length < newMale.length) {
    console.warn(`⚠️  Only ${availMale.length} unused male photos for ${newMale.length} trainers — some will repeat`);
  }
  if (availFemale.length < newFemale.length) {
    console.warn(`⚠️  Only ${availFemale.length} unused female photos for ${newFemale.length} trainers — some will repeat`);
  }

  // Build bulk ops
  const ops = [
    ...newMale.map((t, i) => ({
      updateOne: {
        filter: { _id: t._id },
        update: { $set: { profileImage: availMale[i % availMale.length] } }
      }
    })),
    ...newFemale.map((t, i) => ({
      updateOne: {
        filter: { _id: t._id },
        update: { $set: { profileImage: availFemale[i % availFemale.length] } }
      }
    })),
  ];

  console.log(`\n✍️  Writing ${ops.length} photo assignments...`);
  for (let i = 0; i < ops.length; i += 100) {
    await Trainer.bulkWrite(ops.slice(i, i + 100), { ordered: false });
    process.stdout.write(`\r  ${Math.min(i + 100, ops.length)}/${ops.length}`);
  }

  // Sync User.profilePicture
  console.log("\n\n🔄 Syncing User.profilePicture for new trainers...");
  const allNew = await Trainer
    .find({ _id: { $in: [...newMale, ...newFemale].map(t => t._id) } })
    .select("userId profileImage")
    .lean();

  const userOps = allNew.filter(t => t.userId && t.profileImage).map(t => ({
    updateOne: {
      filter: { _id: t.userId },
      update: { $set: { profilePicture: t.profileImage } }
    }
  }));

  for (let i = 0; i < userOps.length; i += 100) {
    await User.bulkWrite(userOps.slice(i, i + 100), { ordered: false });
    process.stdout.write(`\r  ${Math.min(i + 100, userOps.length)}/${userOps.length}`);
  }
  console.log(`\n  ✅ Synced ${userOps.length} User.profilePicture fields`);

  // Uniqueness check
  const allM = await Trainer.find({ gender: "male",   isBuiltIn: { $ne: true } }).select("profileImage").lean();
  const allF = await Trainer.find({ gender: "female", isBuiltIn: { $ne: true } }).select("profileImage").lean();
  const uniqM = new Set(allM.map(t => t.profileImage)).size;
  const uniqF = new Set(allF.map(t => t.profileImage)).size;

  console.log(`\n📊 Final uniqueness check:`);
  console.log(`   Male:   ${uniqM} unique for ${allM.length} trainers  ${allM.length === uniqM ? "✅ ZERO REPEATS" : "⚠️  " + (allM.length - uniqM) + " repeats"}`);
  console.log(`   Female: ${uniqF} unique for ${allF.length} trainers  ${allF.length === uniqF ? "✅ ZERO REPEATS" : "⚠️  " + (allF.length - uniqF) + " repeats"}`);

  // Spot-check
  console.log("\n🔬 Spot-check 3 new male + 3 new female:");
  const sm = await Trainer.find({ _id: { $in: newMale.slice(0,3).map(t=>t._id) } }).select("name profileImage").lean();
  const sf = await Trainer.find({ _id: { $in: newFemale.slice(0,3).map(t=>t._id) } }).select("name profileImage").lean();
  [...sm, ...sf].forEach(t =>
    console.log(`  ${t.name?.padEnd(28)} → ${t.profileImage ? t.profileImage.split("/").pop() : "❌ MISSING"}`)
  );

  await mongoose.disconnect();
  console.log("\n✅ Done.");
}

main().catch(err => {
  console.error("❌ Failed:", err.message);
  process.exit(1);
});
