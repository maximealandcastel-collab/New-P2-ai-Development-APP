/**
 * gender-match-photos.mjs
 *
 * 1. Lists every photo in GCS trainer-stock-photos/
 * 2. Downloads each and classifies it as male/female via GPT vision (gpt-5-nano)
 * 3. Queries Atlas for all seeded trainers with their gender field
 * 4. Assigns male photos → male trainers, female photos → female trainers
 *
 * Run:
 *   MONGO_URL="..." DEFAULT_OBJECT_STORAGE_BUCKET_ID="..." \
 *   AI_INTEGRATIONS_OPENAI_BASE_URL="..." AI_INTEGRATIONS_OPENAI_API_KEY="REDACTED_CONFIGURE_SECURELY" \
 *   node scripts/gender-match-photos.mjs
 */

import { Storage } from "@google-cloud/storage";
import mongoose from "mongoose";

const BUCKET    = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
const MONGO_URL = process.env.MONGO_URL;
const OPENAI_BASE = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL?.replace(/\/$/, "");
const OPENAI_KEY  = process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
const SIDECAR     = "http://127.0.0.1:1106";
const PREFIX      = "trainer-stock-photos/";
const BASE_URL    = "https://fit-tech-ai.replit.app";
const CONCURRENCY = 8;   // parallel GPT calls at a time
const BATCH_DELAY_MS = 300; // pause between batches

if (!BUCKET || !MONGO_URL || !OPENAI_BASE || !OPENAI_KEY) {
  console.error("Missing env vars. Need: BUCKET, MONGO_URL, OPENAI_BASE, OPENAI_KEY");
  process.exit(1);
}

// ── GCS storage ──────────────────────────────────────────────────────────────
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

// ── Mongoose ──────────────────────────────────────────────────────────────────
const TrainerSchema = new mongoose.Schema(
  { profileImage: String, gender: String, isBuiltIn: Boolean },
  { timestamps: true, strict: false }
);
const Trainer = mongoose.model("Trainer", TrainerSchema);

// ── GPT vision classification ─────────────────────────────────────────────────
async function classifyGender(fileName, buffer, retries = 5) {
  const ext    = fileName.split(".").pop().toLowerCase();
  const mime   = ext === "png" ? "image/png" : "image/jpeg";
  const base64 = buffer.toString("base64");

  const body = {
    model: "gpt-5-nano",
    max_completion_tokens: 5,
    messages: [{
      role: "user",
      content: [
        {
          type: "image_url",
          image_url: { url: `data:${mime};base64,${base64}`, detail: "low" },
        },
        {
          type: "text",
          text: 'This is a fitness/gym stock photo. Is the primary person male or female? Reply with exactly one word: "male" or "female".',
        },
      ],
    }],
  };

  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(`${OPENAI_BASE}/chat/completions`, {
      method:  "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${OPENAI_KEY}` },
      body:    JSON.stringify(body),
    });

    if (res.status === 429) {
      const retryAfter = parseInt(res.headers.get("retry-after") || "0", 10);
      const wait = retryAfter > 0 ? retryAfter * 1000 : Math.min(1500 * Math.pow(2, attempt), 20000);
      await new Promise(r => setTimeout(r, wait));
      continue;
    }

    if (!res.ok) {
      // 400 and other non-retryable errors — throw immediately
      const text = await res.text();
      throw new Error(`OpenAI ${res.status}: ${text.slice(0, 300)}`);
    }

    const json   = await res.json();
    const answer = json.choices?.[0]?.message?.content?.trim().toLowerCase() ?? "";
    return answer.includes("female") ? "female" : "male";
  }

  throw new Error(`Gave up after ${retries} retries (rate limit)`);
}

import { readFileSync, writeFileSync, existsSync } from "fs";
const CACHE_FILE = "/tmp/trainer-photo-gender-cache.json";

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  // 1. List all photos
  const [files] = await storage.bucket(BUCKET).getFiles({ prefix: PREFIX });
  const photoFiles = files.filter(f => !f.name.endsWith("/") && f.name !== PREFIX);
  console.log(`\n📸 Found ${photoFiles.length} photos in GCS ${PREFIX}\n`);

  // Load existing cache (for resumability)
  let cache = {};
  if (existsSync(CACHE_FILE)) {
    cache = JSON.parse(readFileSync(CACHE_FILE, "utf8"));
    const cached = Object.keys(cache).length;
    console.log(`♻️  Resuming — ${cached} already classified\n`);
  }

  // 2. Classify every photo (skip cached)
  const uncached = photoFiles.filter(f => !(f.name in cache));
  console.log(`🤖 Classifying ${uncached.length} photos via GPT vision...\n`);

  let done = Object.keys(cache).length;

  for (let i = 0; i < uncached.length; i += CONCURRENCY) {
    const slice = uncached.slice(i, i + CONCURRENCY);
    await Promise.all(
      slice.map(async (file) => {
        let gender = "unknown";
        try {
          const [buf] = await file.download();
          gender = await classifyGender(file.name, buf);
        } catch (err) {
          console.error(`\n  ⚠️  Failed ${file.name}: ${err.message}`);
        }
        cache[file.name] = gender;
        done++;
        const m = Object.values(cache).filter(g=>g==="male").length;
        const f = Object.values(cache).filter(g=>g==="female").length;
        const u = Object.values(cache).filter(g=>g==="unknown").length;
        process.stdout.write(`\r  🔍 ${done}/${photoFiles.length}  male: ${m}  female: ${f}  unknown: ${u}   `);
      })
    );
    // Save cache after each batch (for resumability)
    writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
    if (i + CONCURRENCY < uncached.length) {
      await new Promise(r => setTimeout(r, BATCH_DELAY_MS));
    }
  }
  console.log("\n");

  const classified = photoFiles.map(f => ({ name: f.name, gender: cache[f.name] ?? "unknown" }));

  const malePhotos   = classified.filter(r => r.gender === "male")
                                 .map(r => `${BASE_URL}/api/v1/content/video-stream/${r.name}`);
  const femalePhotos = classified.filter(r => r.gender === "female")
                                 .map(r => `${BASE_URL}/api/v1/content/video-stream/${r.name}`);
  const unknown      = classified.filter(r => r.gender === "unknown").map(r => r.name);

  console.log(`📊 Classification results:`);
  console.log(`   Male photos:    ${malePhotos.length}`);
  console.log(`   Female photos:  ${femalePhotos.length}`);
  console.log(`   Unknown/failed: ${unknown.length}`);
  if (unknown.length) console.log(`   Unknown files:  ${unknown.join(", ")}`);

  if (malePhotos.length === 0 || femalePhotos.length === 0) {
    console.error("\n❌ One pool is empty — aborting to prevent bad assignments.");
    process.exit(1);
  }

  // 3. Connect to Atlas and load trainers
  console.log("\n🔗 Connecting to Atlas...");
  await mongoose.connect(MONGO_URL);

  const maleTrainers   = await Trainer
    .find({ isBuiltIn: { $ne: true }, gender: "male" })
    .sort({ createdAt: 1 }).select("_id name").lean();

  const femaleTrainers = await Trainer
    .find({ isBuiltIn: { $ne: true }, gender: { $nin: ["male", null] } })
    .sort({ createdAt: 1 }).select("_id name").lean();

  // Catch any gender:null or missing → treat by name gender
  const ungenderedTrainers = await Trainer
    .find({ isBuiltIn: { $ne: true }, gender: null })
    .sort({ createdAt: 1 }).select("_id name gender").lean();

  console.log(`\n👥 Trainer breakdown in Atlas:`);
  console.log(`   Male trainers:       ${maleTrainers.length}`);
  console.log(`   Female trainers:     ${femaleTrainers.length}`);
  console.log(`   Ungendered (null):   ${ungenderedTrainers.length}`);

  // For ungendered, guess from name
  const FEMALE_FIRST = new Set([
    "Sarah","Amanda","Lauren","Megan","Olivia","Kayla","Rachel","Brittany","Ashley","Emily",
    "Jasmine","Natalie","Sophia","Chloe","Paige","Isabella","Madison","Taylor","Jessica","Nicole",
    "Samantha","Alexis","Hannah","Morgan","Kennedy","Destiny","Brianna","Aaliyah","Monique","Tiffany",
    "Danielle","Simone","Ebony","Latoya","Keisha","Vanessa","Camille","Priya","Leila","Nadia",
    "Aria","Jade","Faith","Trinity","Summer","Autumn","Brooklyn","Savannah","Haley","Amber",
    "Christina","Melissa","Stephanie","Courtney","Whitney","Gabrielle","Renee","Lydia","Bianca","Diana",
  ]);

  const extraMale   = ungenderedTrainers.filter(t => !FEMALE_FIRST.has(t.name?.split(" ")[0]));
  const extraFemale = ungenderedTrainers.filter(t => FEMALE_FIRST.has(t.name?.split(" ")[0]));

  const allMale   = [...maleTrainers,   ...extraMale];
  const allFemale = [...femaleTrainers, ...extraFemale];

  console.log(`   → After name inference: ${allMale.length} male, ${allFemale.length} female\n`);

  // 4. Build bulk ops
  const ops = [
    ...allMale.map((t, i) => ({
      updateOne: {
        filter: { _id: t._id },
        update: { $set: { profileImage: malePhotos[i % malePhotos.length], gender: "male" } },
      },
    })),
    ...allFemale.map((t, i) => ({
      updateOne: {
        filter: { _id: t._id },
        update: { $set: { profileImage: femalePhotos[i % femalePhotos.length], gender: "female" } },
      },
    })),
  ];

  console.log(`✍️  Writing ${ops.length} trainer updates...`);
  for (let i = 0; i < ops.length; i += 100) {
    await Trainer.bulkWrite(ops.slice(i, i + 100), { ordered: false });
    process.stdout.write(`\r  ${Math.min(i + 100, ops.length)}/${ops.length}`);
  }

  // Sync User.profilePicture ← Trainer.profileImage so browse API returns correct photos.
  // The browse endpoint populates userId.profilePicture from the User model, NOT Trainer.profileImage.
  console.log(`\n\n🔄 Syncing User.profilePicture...`);
  const User = mongoose.models.User || mongoose.model("User", new mongoose.Schema({}, { strict: false }));
  const userOps = [...allMale, ...allFemale].map(t => ({
    updateOne: {
      filter: { _id: t.userId },
      update: { $set: { profilePicture: t.profileImage } },
    },
  })).filter(op => op.updateOne.filter._id);
  // Reload profileImage from DB since ops above only have _id
  const updated = await Trainer.find({ _id: { $in: [...allMale, ...allFemale].map(t => t._id) } })
    .select("userId profileImage").lean();
  const userSyncOps = updated.filter(t => t.userId && t.profileImage).map(t => ({
    updateOne: { filter: { _id: t.userId }, update: { $set: { profilePicture: t.profileImage } } },
  }));
  for (let i = 0; i < userSyncOps.length; i += 100) {
    await User.bulkWrite(userSyncOps.slice(i, i + 100), { ordered: false });
  }
  console.log(`  ✅ Synced ${userSyncOps.length} User.profilePicture fields`);

  console.log(`\n\n🎉 Done!`);
  console.log(`   Male:   ${allMale.length} trainers × ${malePhotos.length} photos = ~${Math.ceil(allMale.length / malePhotos.length)}x repeats`);
  console.log(`   Female: ${allFemale.length} trainers × ${femalePhotos.length} photos = ~${Math.ceil(allFemale.length / femalePhotos.length)}x repeats`);

  // 5. Spot-check: sample 5 male and 5 female trainers
  console.log("\n🔬 Spot-check (5 male + 5 female trainers):");
  const sampleM = await Trainer.find({ gender: "male",   isBuiltIn: { $ne: true } }).limit(5).select("name gender profileImage").lean();
  const sampleF = await Trainer.find({ gender: "female", isBuiltIn: { $ne: true } }).limit(5).select("name gender profileImage").lean();
  [...sampleM, ...sampleF].forEach(t => {
    const filename = t.profileImage?.split("/").pop() ?? "none";
    console.log(`  [${t.gender?.padEnd(6)}] ${t.name?.padEnd(28)} → ${filename}`);
  });

  await mongoose.disconnect();
}

main().catch(e => { console.error("\n❌", e); process.exit(1); });
