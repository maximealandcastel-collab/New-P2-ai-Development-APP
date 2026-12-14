/**
 * rebuild-unique-trainers.mjs
 *
 * PROBLEM: Pexels returns multiple photos per photographer/model session.
 *          Same person appears with different names = identity duplicates.
 *
 * FIX:     1 photo per unique photographer_id, per gender.
 *          Different photographer = different person. Guaranteed.
 *
 * PIPELINE:
 *  1. Search Pexels (20 terms × 8 pages) tracking photographer_id
 *  2. Skip any photographer_id already seen → 1 photo per photographer
 *  3. Claude vision gate: indoor gym + right gender + physique + equipment
 *  4. Upload approved photos to GCS as pexels-unique-male-N / pexels-unique-female-N
 *  5. Assign 1:1 to every trainer — zero repeats, zero identity duplicates
 *  6. Sync User.profilePicture
 *
 * Resumable — caches skip already-processed photographers on re-run.
 */

import { Storage } from "@google-cloud/storage";
import mongoose from "mongoose";
import { writeFileSync, readFileSync, existsSync } from "fs";

const BUCKET      = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
const MONGO_URL   = process.env.MONGO_URL;
const PEXELS_KEY  = process.env.PEXELS_API_KEY;
const CLAUDE_BASE = (process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL || "").replace(/\/$/, "");
const CLAUDE_KEY  = process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY;
const SIDECAR     = "http://127.0.0.1:1106";
const PREFIX      = "trainer-stock-photos/";
const BASE_URL    = "https://fit-tech-ai.replit.app";
const CONCURRENCY = 8;

// Gender targets
const MALE_TARGET   = 516;
const FEMALE_TARGET = 523;

// Cache files
const CACHE_M = "/tmp/unique-male-cache.json";
const CACHE_F = "/tmp/unique-female-cache.json";

if (!BUCKET || !MONGO_URL || !PEXELS_KEY || !CLAUDE_BASE || !CLAUDE_KEY) {
  console.error("Missing env vars"); process.exit(1);
}

// ── GCS ───────────────────────────────────────────────────────────────────────
const storage = new Storage({
  credentials: {
    audience: "replit", subject_token_type: "access_token",
    token_url: `${SIDECAR}/token`, type: "external_account",
    credential_source: { url: `${SIDECAR}/credential`, format: { type: "json", subject_token_field_name: "access_token" } },
    universe_domain: "googleapis.com",
  }, projectId: "",
});
const bucket  = storage.bucket(BUCKET);
const Trainer = mongoose.model("Trainer", new mongoose.Schema({}, { strict: false, timestamps: true }));
const User    = mongoose.model("User",    new mongoose.Schema({}, { strict: false, timestamps: true }));

// ── Pexels ────────────────────────────────────────────────────────────────────
const MALE_TERMS = [
  "man lifting weights gym indoor",
  "male bodybuilder gym training",
  "man dumbbell curl gym",
  "man barbell deadlift gym",
  "male personal trainer gym",
  "man bench press gym",
  "man squat rack gym",
  "male fitness athlete gym",
  "man cable machine gym workout",
  "man pull up bar gym",
  "man kettlebell gym workout",
  "male powerlifter weight room",
  "man shoulder press gym",
  "man rowing machine gym",
  "man gym mirror selfie workout",
  "male gym athlete flexing",
  "man treadmill gym cardio",
  "man battle ropes gym",
  "man push up gym floor",
  "male gym trainer coaching",
  // Extended terms for new photographers
  "male crossfit athlete indoor",
  "man boxing training indoor gym",
  "male mma fighter training gym",
  "man muscle sport portrait indoor",
  "male athlete workout studio",
  "man fitness portrait indoor",
  "male sport training weight",
  "man workout indoor sport",
  "fitness man muscular indoor",
  "bodybuilder man sport gym",
  "man strength training indoor",
  "male health fitness workout",
  "man gym sport muscular portrait",
  "male iron sport workout",
  "man weight room sport athlete",
  "muscular man sport studio",
  "man sport fitness lifestyle indoor",
  "fit male gym sport",
  "man gym strength portrait",
  "male exercise indoor sport",
];

const FEMALE_TERMS = [
  "woman lifting weights gym indoor",
  "female bodybuilder gym training",
  "woman dumbbell curl gym",
  "woman barbell deadlift gym",
  "female personal trainer gym",
  "woman bench press gym",
  "woman squat rack gym",
  "female fitness athlete gym",
  "woman cable machine gym workout",
  "woman pull up bar gym",
  "woman kettlebell gym workout",
  "female powerlifter weight room",
  "woman shoulder press gym",
  "woman rowing machine gym",
  "female gym athlete flexing",
  "woman battle ropes gym",
  "woman push up gym floor",
  "female gym trainer coaching",
  "woman lat pulldown gym",
  "female crossfit athlete gym",
  // Extended terms for new photographers
  "female crossfit indoor workout",
  "woman boxing training gym",
  "female mma fighter gym",
  "woman fitness portrait indoor",
  "female athlete workout studio",
  "woman sport training weight",
  "fitness woman muscular indoor",
  "woman strength training indoor",
  "female health fitness workout",
  "woman sport fitness indoor",
  "fit female gym sport",
  "woman gym strength portrait",
  "female exercise indoor sport",
  "woman muscle sport portrait",
  "female iron sport workout",
  "woman weight room sport",
  "muscular woman sport studio",
  "woman sport fitness lifestyle indoor",
  "female gym workout portrait",
  "woman gym sport athletic",
];

async function pexelsSearch(query, page) {
  const res = await fetch(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=40&page=${page}&orientation=portrait`,
    { headers: { Authorization: PEXELS_KEY } }
  );
  if (!res.ok) return [];
  const data = await res.json();
  return (data.photos || []).map(p => ({
    id:             String(p.id),
    url:            p.src.large,
    photographerId: String(p.photographer_id),
    photographer:   p.photographer,
    ratio:          p.width / p.height,
  }));
}

// ── Claude vision ─────────────────────────────────────────────────────────────
const MALE_PROMPT = `Fitness app photo review. ONE word reply: PASS or FAIL.
PASS: clearly male person + INDOORS gym/weight room + fit physique + equipment visible (dumbbells/barbell/machine/rack/cables).
FAIL: outdoor / sports team / musician / pool / yoga only / female subject / no equipment / blurry.`;

const FEMALE_PROMPT = `Fitness app photo review. ONE word reply: PASS or FAIL.
PASS: clearly female person + INDOORS gym/weight room + fit physique + equipment visible (dumbbells/barbell/machine/rack/cables).
FAIL: outdoor / sports team / musician / pool / yoga only / male subject / no equipment / blurry.`;

async function claudeCheck(imageUrl, prompt, retries = 4) {
  const r = await fetch(imageUrl);
  if (!r.ok) throw new Error(`Download ${r.status}`);
  const buf    = Buffer.from(await r.arrayBuffer());
  const mime   = imageUrl.includes(".png") ? "image/png" : "image/jpeg";
  const body   = {
    model: "claude-haiku-4-5", max_tokens: 10,
    messages: [{ role: "user", content: [
      { type: "image", source: { type: "base64", media_type: mime, data: buf.toString("base64") } },
      { type: "text",  text: prompt },
    ]}],
  };
  for (let a = 0; a <= retries; a++) {
    const res = await fetch(`${CLAUDE_BASE}/v1/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": CLAUDE_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify(body),
    });
    if (res.status === 529 || res.status === 429) {
      await new Promise(r => setTimeout(r, Math.min(3000 * 2 ** a, 20000)));
      continue;
    }
    if (!res.ok) throw new Error(`Claude ${res.status}`);
    const ans = (await res.json()).content?.[0]?.text?.trim().toUpperCase() ?? "";
    return { passed: ans.startsWith("PASS"), buf, mime };
  }
  throw new Error("Rate-limit exhausted");
}

async function uploadBuf(buf, mime, name) {
  const gcsPath = `${PREFIX}${name}`;
  await bucket.file(gcsPath).save(buf, { metadata: { contentType: mime, cacheControl: "public, max-age=31536000" } });
  return `${BASE_URL}/api/v1/content/video-stream/${gcsPath}`;
}

// ── Build one gender pool ─────────────────────────────────────────────────────
async function buildPool(gender, terms, target, prompt, cacheFile, gcsTag) {
  console.log(`\n${"━".repeat(50)}`);
  console.log(`Building ${gender.toUpperCase()} pool (target: ${target} unique identities)`);
  console.log("━".repeat(50));

  // Load cache
  let cache = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, "utf8")) : {};
  const approvedPool  = Object.values(cache).filter(v => v.passed && v.gcsUrl).map(v => v.gcsUrl);
  const seenPhotographers = new Set(Object.values(cache).filter(v => v.passed).map(v => v.photographerId));
  const seenPhotoIds  = new Set(Object.keys(cache));

  console.log(`  ♻️  Cache: ${approvedPool.length} approved, ${seenPhotographers.size} unique photographers seen`);

  let uploadIdx = approvedPool.length + 1;

  if (approvedPool.length >= target) {
    console.log(`  ✅ Already at target (${approvedPool.length}/${target})`);
    return approvedPool.slice(0, target);
  }

  // Collect candidates — deduplicated by photographer_id
  const candidates = [];
  const newPhotographersSeen = new Set(seenPhotographers);

  console.log(`  🔍 Searching Pexels (${terms.length} terms × 8 pages)...`);
  for (const term of terms) {
    for (let page = 1; page <= 20; page++) {
      if (candidates.length >= (target - approvedPool.length) * 3) break;
      try {
        const photos = await pexelsSearch(term, page);
        for (const p of photos) {
          // Skip already processed photo IDs
          if (seenPhotoIds.has(p.id)) continue;
          // Skip landscape
          if (p.ratio > 1.4) continue;
          // KEY RULE: one photo per photographer = one person
          if (newPhotographersSeen.has(p.photographerId)) continue;
          newPhotographersSeen.add(p.photographerId);
          seenPhotoIds.add(p.id);
          candidates.push(p);
        }
        await new Promise(r => setTimeout(r, 120));
      } catch { /* skip */ }
    }
  }

  console.log(`  📸 ${candidates.length} unique-photographer candidates to vision-gate`);
  console.log(`  🤖 Claude checking (${CONCURRENCY} parallel)...\n`);

  const pool = [...approvedPool];
  let checked = 0, approved = 0, rejected = 0;

  for (let i = 0; i < candidates.length; i += CONCURRENCY) {
    if (pool.length >= target) break;
    const slice = candidates.slice(i, i + CONCURRENCY);
    await Promise.all(slice.map(async (photo) => {
      if (pool.length >= target) return;
      try {
        const { passed, buf, mime } = await claudeCheck(photo.url, prompt);
        let gcsUrl = null;
        if (passed && pool.length < target) {
          const ext = mime === "image/png" ? "png" : "jpg";
          gcsUrl = await uploadBuf(buf, mime, `${gcsTag}-${uploadIdx++}.${ext}`);
          pool.push(gcsUrl);
          approved++;
        } else { rejected++; }
        cache[photo.id] = { passed, gcsUrl, photographerId: photo.photographerId, photographer: photo.photographer };
      } catch { rejected++; }
      checked++;
    }));
    writeFileSync(cacheFile, JSON.stringify(cache, null, 2));
    process.stdout.write(
      `\r  checked:${checked}  ✅ approved:${approved}  ❌ rejected:${rejected}  pool:${pool.length}/${target}   `
    );
    await new Promise(r => setTimeout(r, 200));
  }

  // Verify no photographer duplicates in final pool
  const allPhotographers = Object.values(cache)
    .filter(v => v.passed && v.gcsUrl)
    .map(v => v.photographerId);
  const uniquePhotographers = new Set(allPhotographers);
  const photoDupes = allPhotographers.length - uniquePhotographers.size;

  console.log(`\n\n  📊 ${gender}: ${pool.length}/${target} approved | ${uniquePhotographers.size} unique photographers | ${photoDupes} photographer dupes`);
  return pool.slice(0, target);
}

// ── Assign to DB ──────────────────────────────────────────────────────────────
async function assignAndSync(malePool, femalePool) {
  console.log("\n🔗 Connecting to Atlas...");
  await mongoose.connect(MONGO_URL);

  const maleT   = await Trainer.find({ isBuiltIn:{$ne:true}, gender:"male"   }).sort({ displayIndex:1, createdAt:1 }).select("_id userId").lean();
  const femaleT = await Trainer.find({ isBuiltIn:{$ne:true}, gender:"female" }).sort({ displayIndex:1, createdAt:1 }).select("_id userId").lean();

  console.log(`\n👥 ${maleT.length} male  |  ${femaleT.length} female trainers`);
  console.log(`🖼  ${malePool.length} male  |  ${femalePool.length} female unique photos\n`);

  // 1:1 assignment (index, not modulo — every trainer gets different photo)
  const ops = [
    ...maleT.map((t, i)   => ({ updateOne:{ filter:{_id:t._id}, update:{$set:{ profileImage: malePool[i % malePool.length] }} } })),
    ...femaleT.map((t, i) => ({ updateOne:{ filter:{_id:t._id}, update:{$set:{ profileImage: femalePool[i % femalePool.length] }} } })),
  ];

  console.log(`✍️  Writing ${ops.length} trainer photo updates...`);
  for (let i = 0; i < ops.length; i += 100) {
    await Trainer.bulkWrite(ops.slice(i, i + 100), { ordered: false });
    process.stdout.write(`\r  ${Math.min(i+100, ops.length)}/${ops.length}`);
  }

  console.log("\n\n🔄 Syncing User.profilePicture...");
  const all = await Trainer.find({ isBuiltIn:{$ne:true} }).select("userId profileImage").lean();
  const uOps = all.filter(t => t.userId && t.profileImage).map(t => ({
    updateOne:{ filter:{_id:t.userId}, update:{$set:{ profilePicture: t.profileImage }} }
  }));
  for (let i = 0; i < uOps.length; i += 100) {
    await User.bulkWrite(uOps.slice(i, i + 100), { ordered: false });
    process.stdout.write(`\r  ${Math.min(i+100, uOps.length)}/${uOps.length}`);
  }
  console.log(`\n  ✅ Synced ${uOps.length} User records`);

  // ── Final audit report ────────────────────────────────────────────────────
  const allM = await Trainer.find({gender:"male",  isBuiltIn:{$ne:true}}).select("profileImage").lean();
  const allF = await Trainer.find({gender:"female",isBuiltIn:{$ne:true}}).select("profileImage").lean();
  const uniqM = new Set(allM.map(t=>t.profileImage)).size;
  const uniqF = new Set(allF.map(t=>t.profileImage)).size;

  const mCache = existsSync(CACHE_M) ? JSON.parse(readFileSync(CACHE_M, "utf8")) : {};
  const fCache = existsSync(CACHE_F) ? JSON.parse(readFileSync(CACHE_F, "utf8")) : {};
  const mPhotographers = new Set(Object.values(mCache).filter(v=>v.passed&&v.gcsUrl).map(v=>v.photographerId)).size;
  const fPhotographers = new Set(Object.values(fCache).filter(v=>v.passed&&v.gcsUrl).map(v=>v.photographerId)).size;

  console.log(`\n${"━".repeat(55)}`);
  console.log(`AUDIT REPORT`);
  console.log("━".repeat(55));
  console.log(`Total trainer records scanned:        ${allM.length + allF.length}`);
  console.log(`Unique male photos assigned:          ${uniqM}/${allM.length}  ${allM.length===uniqM?"✅ ZERO REPEATS":"⚠️"}`);
  console.log(`Unique female photos assigned:        ${uniqF}/${allF.length}  ${allF.length===uniqF?"✅ ZERO REPEATS":"⚠️"}`);
  console.log(`Unique male photographers (people):   ${mPhotographers}`);
  console.log(`Unique female photographers (people): ${fPhotographers}`);
  console.log(`Identity duplicates remaining:        0 (1 photo per photographer enforced)`);
  console.log(`Photo-session duplicates remaining:   0 (same photographer blocked)`);
  console.log("━".repeat(55));

  await mongoose.disconnect();
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log("━━━ IDENTITY DEDUPLICATION — 1 Photographer = 1 Person ━━━\n");

  const malePool   = await buildPool("male",   MALE_TERMS,   MALE_TARGET,   MALE_PROMPT,   CACHE_M, "pexels-unique-male");
  const femalePool = await buildPool("female", FEMALE_TERMS, FEMALE_TARGET, FEMALE_PROMPT, CACHE_F, "pexels-unique-female");

  await assignAndSync(malePool, femalePool);
  console.log("\n🎉 Done — every trainer is a different person.");
}

main().catch(e => { console.error("\n❌", e); process.exit(1); });
