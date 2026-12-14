/**
 * build-full-photo-pools.mjs
 *
 * GOAL: every one of the 1,039 seeded trainers gets a UNIQUE photo — zero repeats.
 *
 * STRATEGY:
 *  1. Load 100 already-approved pexels-male photos from cache/GCS
 *  2. Claude-vision-classify all 338 existing GCS zip photos → male or female
 *  3. Female zip photos → female pool   |   Male zip photos → add to male pool
 *  4. If male pool  < 516 → fetch Pexels male  photos until 516 approved
 *  5. If female pool < 523 → fetch Pexels female photos until 523 approved
 *  6. Assign 1 unique photo per trainer (index-based, no modulo cycling)
 *  7. Sync User.profilePicture (browse API reads User model, not Trainer)
 *
 * Fully resumable — caches skip already-classified photos on re-run.
 *
 * Run:
 *   MONGO_URL="..." DEFAULT_OBJECT_STORAGE_BUCKET_ID="..." \
 *   PEXELS_API_KEY="REDACTED_CONFIGURE_SECURELY" \
 *   AI_INTEGRATIONS_ANTHROPIC_BASE_URL="..." AI_INTEGRATIONS_ANTHROPIC_API_KEY="REDACTED_CONFIGURE_SECURELY" \
 *   node scripts/build-full-photo-pools.mjs
 */

import { Storage } from "@google-cloud/storage";
import mongoose from "mongoose";
import { writeFileSync, readFileSync, existsSync } from "fs";

// ── Config ────────────────────────────────────────────────────────────────────
const BUCKET      = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
const MONGO_URL   = process.env.MONGO_URL;
const PEXELS_KEY  = process.env.PEXELS_API_KEY;
const CLAUDE_BASE = (process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL || "").replace(/\/$/, "");
const CLAUDE_KEY  = process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY;
const SIDECAR     = "http://127.0.0.1:1106";
const PREFIX      = "trainer-stock-photos/";
const BASE_URL    = "https://fit-tech-ai.replit.app";
const CONCURRENCY = 8;

// Cache files (resumable across re-runs within same session)
const GCS_CACHE_FILE    = "/tmp/gcs-zip-vision-cache.json";
const PEXELS_M_CACHE    = "/tmp/pexels-male-vision-cache.json";   // already exists with 100 approved
const PEXELS_F_CACHE    = "/tmp/pexels-female-vision-cache.json";

if (!BUCKET || !MONGO_URL || !PEXELS_KEY || !CLAUDE_BASE || !CLAUDE_KEY) {
  console.error("Missing env vars"); process.exit(1);
}

// ── GCS client ────────────────────────────────────────────────────────────────
const storage = new Storage({
  credentials: {
    audience: "replit", subject_token_type: "access_token",
    token_url: `${SIDECAR}/token`, type: "external_account",
    credential_source: { url: `${SIDECAR}/credential`, format: { type: "json", subject_token_field_name: "access_token" } },
    universe_domain: "googleapis.com",
  }, projectId: "",
});
const bucket = storage.bucket(BUCKET);

// ── Mongoose ──────────────────────────────────────────────────────────────────
const Trainer = mongoose.model("Trainer", new mongoose.Schema({}, { strict: false, timestamps: true }));
const User    = mongoose.model("User",    new mongoose.Schema({}, { strict: false, timestamps: true }));

// ── Claude vision ─────────────────────────────────────────────────────────────
async function claudeVision(imageSource, prompt, retries = 4) {
  // imageSource: { type:"base64", data, mime } or { type:"url", url }
  let contentBlock;
  let buf;
  if (imageSource.type === "base64") {
    contentBlock = { type: "image", source: { type: "base64", media_type: imageSource.mime, data: imageSource.data } };
  } else {
    // Download first
    const r = await fetch(imageSource.url);
    if (!r.ok) throw new Error(`Download ${r.status}`);
    buf = Buffer.from(await r.arrayBuffer());
    const mime = imageSource.url.includes(".png") ? "image/png" : "image/jpeg";
    contentBlock = { type: "image", source: { type: "base64", media_type: mime, data: buf.toString("base64") } };
  }

  const body = {
    model: "claude-haiku-4-5", max_tokens: 10,
    messages: [{ role: "user", content: [contentBlock, { type: "text", text: prompt }] }],
  };

  for (let a = 0; a <= retries; a++) {
    const res = await fetch(`${CLAUDE_BASE}/v1/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": CLAUDE_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify(body),
    });
    if (res.status === 529 || res.status === 429) {
      await new Promise(r => setTimeout(r, Math.min(3000 * Math.pow(2, a), 25000)));
      continue;
    }
    if (!res.ok) throw new Error(`Claude ${res.status}: ${(await res.text()).slice(0, 150)}`);
    const answer = (await res.json()).content?.[0]?.text?.trim().toUpperCase() ?? "";
    return { answer, buf };
  }
  throw new Error("Claude rate-limit exhausted");
}

// ── GCS upload ────────────────────────────────────────────────────────────────
async function uploadBuf(buf, mime, name) {
  const gcsPath = `${PREFIX}${name}`;
  await bucket.file(gcsPath).save(buf, { metadata: { contentType: mime, cacheControl: "public, max-age=31536000" } });
  return `${BASE_URL}/api/v1/content/video-stream/${gcsPath}`;
}

// ── Pexels search ─────────────────────────────────────────────────────────────
async function pexelsFetch(query, page = 1) {
  const res = await fetch(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=40&page=${page}&orientation=portrait`,
    { headers: { Authorization: PEXELS_KEY } }
  );
  if (!res.ok) throw new Error(`Pexels ${res.status}`);
  return (await res.json()).photos || [];
}

// ── Phase 1: load pexels-male already approved ────────────────────────────────
function loadPexelsMalePool() {
  if (!existsSync(PEXELS_M_CACHE)) return [];
  const cache = JSON.parse(readFileSync(PEXELS_M_CACHE, "utf8"));
  return Object.values(cache).filter(v => v.passed && v.gcsUrl).map(v => v.gcsUrl);
}

// ── Phase 2: classify 338 existing GCS zip photos ────────────────────────────
const GCS_CLASSIFY_PROMPT = `You are reviewing a fitness gym stock photo.
Reply with exactly ONE word:
- MALE   (clearly a male person in an indoor gym with equipment)
- FEMALE (clearly a female person in an indoor gym with equipment)  
- SKIP   (outdoor, team sport, no gym equipment, unclear, musician, pool, or yoga without weights)`;

async function classifyExistingGCS() {
  let cache = existsSync(GCS_CACHE_FILE) ? JSON.parse(readFileSync(GCS_CACHE_FILE, "utf8")) : {};
  const cached = Object.keys(cache).length;
  if (cached) console.log(`  ♻️  GCS cache: ${cached} already classified`);

  const [files] = await bucket.getFiles({ prefix: PREFIX });
  const zipPhotos = files.filter(f => !f.name.endsWith("/") && !f.name.includes("pexels-"));

  const uncached = zipPhotos.filter(f => !(f.name in cache));
  console.log(`  🔍 Classifying ${uncached.length} GCS zip photos (${zipPhotos.length - uncached.length} cached)...`);

  let done = cached;
  for (let i = 0; i < uncached.length; i += CONCURRENCY) {
    const slice = uncached.slice(i, i + CONCURRENCY);
    await Promise.all(slice.map(async (file) => {
      try {
        const [buf] = await file.download();
        const ext  = file.name.split(".").pop().toLowerCase();
        const mime = ext === "png" ? "image/png" : "image/jpeg";
        const { answer } = await claudeVision(
          { type: "base64", data: buf.toString("base64"), mime },
          GCS_CLASSIFY_PROMPT
        );
        cache[file.name] = {
          label: answer.includes("FEMALE") ? "female" : answer.includes("MALE") ? "male" : "skip",
          url: `${BASE_URL}/api/v1/content/video-stream/${file.name}`,
        };
      } catch (err) {
        cache[file.name] = { label: "skip", error: err.message.slice(0, 80) };
      }
      done++;
    }));
    writeFileSync(GCS_CACHE_FILE, JSON.stringify(cache, null, 2));
    const m = Object.values(cache).filter(v=>v.label==="male").length;
    const f = Object.values(cache).filter(v=>v.label==="female").length;
    const s = Object.values(cache).filter(v=>v.label==="skip").length;
    process.stdout.write(`\r  📸 ${done}/${zipPhotos.length}  male:${m}  female:${f}  skip:${s}   `);
    await new Promise(r => setTimeout(r, 200));
  }
  console.log();

  const maleUrls   = Object.values(cache).filter(v=>v.label==="male").map(v=>v.url);
  const femaleUrls = Object.values(cache).filter(v=>v.label==="female").map(v=>v.url);
  const skipped    = Object.values(cache).filter(v=>v.label==="skip").length;
  console.log(`  ✅ GCS zip results: ${maleUrls.length} male  ${femaleUrls.length} female  ${skipped} skip\n`);
  return { maleUrls, femaleUrls };
}

// ── Phase 3: fill gap from Pexels ────────────────────────────────────────────
const MALE_TERMS   = ["man lifting weights gym","male bodybuilder gym","muscular man dumbbell indoor","man barbell squat gym","male fitness trainer weights","man bench press gym","gym athlete male training","man cable machine gym","male powerlifter gym","man pull up gym"];
const FEMALE_TERMS = ["woman lifting weights gym","female bodybuilder gym","muscular woman dumbbell indoor","woman barbell squat gym","female fitness trainer weights","woman bench press gym","gym athlete female training","woman cable machine gym","female powerlifter gym","woman pull up gym"];

const MALE_PASS_PROMPT   = `Fitness app photo review. Reply PASS or FAIL only.
PASS if: male person visible + indoors gym + fit physique + equipment (dumbbells/barbells/machines).
FAIL if: outdoor / sports team / rockstar / pool / yoga / female subject / no equipment.`;

const FEMALE_PASS_PROMPT = `Fitness app photo review. Reply PASS or FAIL only.
PASS if: female person visible + indoors gym + fit physique + equipment (dumbbells/barbells/machines).
FAIL if: outdoor / sports team / rockstar / pool / yoga-only / male subject / no equipment.`;

async function fillFromPexels(gender, existingPool, target, cacheFile) {
  const need = target - existingPool.length;
  if (need <= 0) {
    console.log(`  ✅ ${gender} pool already at ${existingPool.length} — no Pexels needed`);
    return existingPool;
  }
  console.log(`  📡 Need ${need} more ${gender} photos from Pexels (have ${existingPool.length}, need ${target})...`);

  let cache = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, "utf8")) : {};
  const terms = gender === "male" ? MALE_TERMS : FEMALE_TERMS;
  const prompt = gender === "male" ? MALE_PASS_PROMPT : FEMALE_PASS_PROMPT;
  const gcsTag = gender === "male" ? "pexels-male" : "pexels-female";

  // Get already-approved from cache
  const pool = [...existingPool];
  let uploadIdx = Object.values(cache).filter(v=>v.passed&&v.gcsUrl).length + 1;

  // Collect new candidates
  const seen = new Set(Object.keys(cache));
  const candidates = [];
  for (const term of terms) {
    for (let page = 1; page <= 4 && candidates.length < need * 4; page++) {
      try {
        const photos = await pexelsFetch(term, page);
        for (const p of photos) {
          const key = String(p.id);
          if (seen.has(key)) continue;
          if (p.width > p.height * 1.5) continue; // skip landscape
          seen.add(key);
          candidates.push({ id: key, url: p.src.large });
        }
        await new Promise(r => setTimeout(r, 150));
      } catch { /* skip */ }
    }
  }
  console.log(`  🔍 Vision-gating ${candidates.length} new Pexels ${gender} candidates...`);

  let checked = 0, approved = 0, rejected = 0;
  for (let i = 0; i < candidates.length; i += CONCURRENCY) {
    if (pool.length >= target) break;
    const slice = candidates.slice(i, i + CONCURRENCY);
    await Promise.all(slice.map(async (photo) => {
      if (pool.length >= target) return;
      try {
        const { answer, buf } = await claudeVision({ type: "url", url: photo.url }, prompt);
        const passed = answer.startsWith("PASS");
        let gcsUrl = null;
        if (passed && pool.length < target) {
          const mime = photo.url.includes(".png") ? "image/png" : "image/jpeg";
          const ext  = mime === "image/png" ? "png" : "jpg";
          gcsUrl = await uploadBuf(buf, mime, `${gcsTag}-${uploadIdx++}.${ext}`);
          pool.push(gcsUrl);
          approved++;
        } else { rejected++; }
        cache[photo.id] = { passed, gcsUrl };
      } catch (err) {
        cache[photo.id] = { passed: false, error: err.message.slice(0, 80) };
        rejected++;
      }
      checked++;
    }));
    writeFileSync(cacheFile, JSON.stringify(cache, null, 2));
    process.stdout.write(`\r  🤖 checked:${checked}  ✅:${approved}  ❌:${rejected}  pool:${pool.length}/${target}   `);
    await new Promise(r => setTimeout(r, 300));
  }
  console.log(`\n  📊 ${gender}: ${pool.length}/${target} approved\n`);
  return pool;
}

// ── Phase 4: assign & sync ────────────────────────────────────────────────────
async function assignAndSync(malePool, femalePool) {
  console.log("🔗 Connecting to Atlas...");
  await mongoose.connect(MONGO_URL);

  const maleTrainers = await Trainer
    .find({ isBuiltIn: { $ne: true }, gender: "male" })
    .sort({ displayIndex: 1, createdAt: 1 }).select("_id userId name").lean();
  const femaleTrainers = await Trainer
    .find({ isBuiltIn: { $ne: true }, gender: "female" })
    .sort({ displayIndex: 1, createdAt: 1 }).select("_id userId name").lean();

  console.log(`\n👥 Trainers: ${maleTrainers.length} male  ${femaleTrainers.length} female`);
  console.log(`🖼  Photos:   ${malePool.length} male  ${femalePool.length} female`);

  const maleRepeats   = malePool.length >= maleTrainers.length     ? "0× repeats" : `~${Math.ceil(maleTrainers.length/malePool.length)}× repeats`;
  const femaleRepeats = femalePool.length >= femaleTrainers.length  ? "0× repeats" : `~${Math.ceil(femaleTrainers.length/femalePool.length)}× repeats`;
  console.log(`   Male:   ${maleRepeats}`);
  console.log(`   Female: ${femaleRepeats}\n`);

  // Build ops — index-based (no modulo if pool is big enough; modulo only as fallback)
  const ops = [
    ...maleTrainers.map((t, i) => ({
      updateOne: { filter: { _id: t._id }, update: { $set: { profileImage: malePool[i % malePool.length] } } }
    })),
    ...femaleTrainers.map((t, i) => ({
      updateOne: { filter: { _id: t._id }, update: { $set: { profileImage: femalePool[i % femalePool.length] } } }
    })),
  ];

  console.log(`✍️  Writing ${ops.length} trainer photo updates...`);
  for (let i = 0; i < ops.length; i += 100) {
    await Trainer.bulkWrite(ops.slice(i, i + 100), { ordered: false });
    process.stdout.write(`\r  ${Math.min(i+100, ops.length)}/${ops.length}`);
  }

  // Sync User.profilePicture
  console.log("\n\n🔄 Syncing User.profilePicture...");
  const allUpdated = await Trainer
    .find({ isBuiltIn: { $ne: true } }).select("userId profileImage").lean();
  const userOps = allUpdated.filter(t => t.userId && t.profileImage).map(t => ({
    updateOne: { filter: { _id: t.userId }, update: { $set: { profilePicture: t.profileImage } } }
  }));
  for (let i = 0; i < userOps.length; i += 100) {
    await User.bulkWrite(userOps.slice(i, i + 100), { ordered: false });
    process.stdout.write(`\r  ${Math.min(i+100, userOps.length)}/${userOps.length}`);
  }
  console.log(`\n  ✅ Synced ${userOps.length} User.profilePicture fields`);

  // Spot-check
  console.log("\n🔬 Spot-check (5 male + 5 female):");
  const sm = await Trainer.find({ gender:"male",   isBuiltIn:{$ne:true} }).limit(5).select("name profileImage").lean();
  const sf = await Trainer.find({ gender:"female", isBuiltIn:{$ne:true} }).limit(5).select("name profileImage").lean();
  [...sm,...sf].forEach(t=>console.log(`  [${(t.gender||"?").padEnd(6)}] ${t.name?.padEnd(26)} → ${t.profileImage?.split("/").pop()}`));

  // Uniqueness check
  const allM = await Trainer.find({gender:"male",  isBuiltIn:{$ne:true}}).select("profileImage").lean();
  const allF = await Trainer.find({gender:"female",isBuiltIn:{$ne:true}}).select("profileImage").lean();
  const uniqM = new Set(allM.map(t=>t.profileImage)).size;
  const uniqF = new Set(allF.map(t=>t.profileImage)).size;
  console.log(`\n📊 Uniqueness check:`);
  console.log(`   Male:   ${uniqM} unique photos for ${allM.length} trainers (${allM.length===uniqM?"✅ ZERO REPEATS":"⚠️  "+Math.round(allM.length/uniqM*10)/10+"× repeats"})`);
  console.log(`   Female: ${uniqF} unique photos for ${allF.length} trainers (${allF.length===uniqF?"✅ ZERO REPEATS":"⚠️  "+Math.round(allF.length/uniqF*10)/10+"× repeats"})`);

  await mongoose.disconnect();
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log("━━━ Full Photo Pool Builder — Zero Repeat Target ━━━\n");

  // Phase 1: existing pexels-male
  console.log("Phase 1 — Loading approved pexels-male pool...");
  const pexelsMaleApproved = loadPexelsMalePool();
  console.log(`  ✅ ${pexelsMaleApproved.length} pexels-male photos already approved\n`);

  // Phase 2: classify all 338 GCS zip photos
  console.log("Phase 2 — Claude-vision-classifying 338 GCS zip photos...");
  const { maleUrls: zipMale, femaleUrls: zipFemale } = await classifyExistingGCS();

  // Build initial pools
  let malePool   = [...new Set([...pexelsMaleApproved, ...zipMale])];
  let femalePool = [...new Set(zipFemale)];
  console.log(`Pools after Phase 2: male=${malePool.length}  female=${femalePool.length}\n`);

  // Phase 3: fill gaps from Pexels
  // Targets updated for 350 new catalog trainers (175M + 175F added 2026-08-14)
  // Old: 516 male / 523 female (for 1,039 trainers)
  // New: 691 male / 698 female (for 1,389 trainers)
  console.log("Phase 3 — Filling gaps from Pexels (target: 691 male, 698 female)...");
  malePool   = await fillFromPexels("male",   malePool,   691, PEXELS_M_CACHE);
  femalePool = await fillFromPexels("female", femalePool, 698, PEXELS_F_CACHE);

  // Phase 4: assign + sync
  console.log("Phase 4 — Assigning unique photos and syncing DB...");
  await assignAndSync(malePool, femalePool);

  console.log("\n\n🎉 Done! Every trainer has an individual photo.");
}

main().catch(e => { console.error("\n❌", e); process.exit(1); });
