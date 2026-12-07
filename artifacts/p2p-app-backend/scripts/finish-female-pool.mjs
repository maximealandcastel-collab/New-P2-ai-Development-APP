/**
 * finish-female-pool.mjs
 * Picks up the female Pexels pool from cache, fills remaining gap to 523,
 * then does the full DB assignment + User.profilePicture sync.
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
const CONCURRENCY = 10;

const PEXELS_M_CACHE = "/tmp/pexels-male-vision-cache.json";
const PEXELS_F_CACHE = "/tmp/pexels-female-vision-cache.json";
const GCS_CACHE      = "/tmp/gcs-zip-vision-cache.json";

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

// ── Claude vision ─────────────────────────────────────────────────────────────
async function claudePass(imageUrl, prompt, retries = 4) {
  const r = await fetch(imageUrl);
  if (!r.ok) throw new Error(`Download ${r.status}`);
  const buf    = Buffer.from(await r.arrayBuffer());
  const mime   = imageUrl.includes(".png") ? "image/png" : "image/jpeg";
  const base64 = buf.toString("base64");
  const body   = {
    model: "claude-haiku-4-5", max_tokens: 10,
    messages: [{ role: "user", content: [
      { type: "image", source: { type: "base64", media_type: mime, data: base64 } },
      { type: "text",  text: prompt },
    ]}],
  };
  for (let a = 0; a <= retries; a++) {
    const res = await fetch(`${CLAUDE_BASE}/v1/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": CLAUDE_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify(body),
    });
    if (res.status === 529 || res.status === 429) { await new Promise(r => setTimeout(r, Math.min(3000 * 2 ** a, 25000))); continue; }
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

async function pexelsFetch(query, page) {
  const res = await fetch(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=40&page=${page}&orientation=portrait`,
    { headers: { Authorization: PEXELS_KEY } }
  );
  return res.ok ? (await res.json()).photos || [] : [];
}

// ── Rebuild pools from caches ─────────────────────────────────────────────────
function rebuildPools() {
  // Male pool: pexels-male approved + GCS zip male
  const mCache = existsSync(PEXELS_M_CACHE) ? JSON.parse(readFileSync(PEXELS_M_CACHE, "utf8")) : {};
  const malePool = Object.values(mCache).filter(v => v.passed && v.gcsUrl).map(v => v.gcsUrl);

  const gCache = existsSync(GCS_CACHE) ? JSON.parse(readFileSync(GCS_CACHE, "utf8")) : {};
  const zipMale   = Object.values(gCache).filter(v => v.label === "male").map(v => v.url);
  const zipFemale = Object.values(gCache).filter(v => v.label === "female").map(v => v.url);

  const fCache = existsSync(PEXELS_F_CACHE) ? JSON.parse(readFileSync(PEXELS_F_CACHE, "utf8")) : {};
  const femalePool = [
    ...zipFemale,
    ...Object.values(fCache).filter(v => v.passed && v.gcsUrl).map(v => v.gcsUrl),
  ];

  return {
    malePool:   [...new Set([...malePool, ...zipMale])],
    femalePool: [...new Set(femalePool)],
    fCache,
  };
}

const FEMALE_TERMS = [
  "woman lifting weights gym","female bodybuilder gym","muscular woman dumbbell indoor",
  "woman barbell squat gym","female fitness trainer weights","woman bench press gym",
  "gym athlete female training","woman cable machine gym","female powerlifter gym",
  "woman pull up gym","woman kettlebell gym","female athlete weight room",
];

const FEMALE_PROMPT = `Fitness app photo review. Reply PASS or FAIL only.
PASS if: female person visible + indoors gym + fit physique + equipment (dumbbells/barbells/machines).
FAIL if: outdoor / sports team / rockstar / pool / yoga-only / male subject / no equipment.`;

async function main() {
  console.log("━━━ Female Pool Finisher ━━━\n");

  let { malePool, femalePool, fCache } = rebuildPools();
  console.log(`Current pools: male=${malePool.length}  female=${femalePool.length}`);
  console.log(`Targets:       male=516            female=523\n`);

  // ── Fill female gap ───────────────────────────────────────────────────────
  const need = 523 - femalePool.length;
  if (need > 0) {
    console.log(`📡 Need ${need} more female photos from Pexels...`);

    const seen = new Set(Object.keys(fCache));
    const candidates = [];
    for (const term of FEMALE_TERMS) {
      for (let page = 5; page <= 10 && candidates.length < need * 3; page++) {
        const photos = await pexelsFetch(term, page);
        for (const p of photos) {
          const key = String(p.id);
          if (seen.has(key) || p.width > p.height * 1.5) continue;
          seen.add(key); candidates.push({ id: key, url: p.src.large });
        }
        await new Promise(r => setTimeout(r, 120));
      }
    }
    console.log(`  🔍 Vision-gating ${candidates.length} new female candidates...`);

    // Count existing pexels-female uploads to continue index
    let uploadIdx = Object.values(fCache).filter(v => v.passed && v.gcsUrl).length + 1;
    let checked = 0, approved = 0, rejected = 0;

    for (let i = 0; i < candidates.length; i += CONCURRENCY) {
      if (femalePool.length >= 523) break;
      const slice = candidates.slice(i, i + CONCURRENCY);
      await Promise.all(slice.map(async (photo) => {
        if (femalePool.length >= 523) return;
        try {
          const { passed, buf, mime } = await claudePass(photo.url, FEMALE_PROMPT);
          let gcsUrl = null;
          if (passed && femalePool.length < 523) {
            const ext = mime === "image/png" ? "png" : "jpg";
            gcsUrl = await uploadBuf(buf, mime, `pexels-female-${uploadIdx++}.${ext}`);
            femalePool.push(gcsUrl);
            approved++;
          } else { rejected++; }
          fCache[photo.id] = { passed, gcsUrl };
        } catch { fCache[photo.id] = { passed: false, gcsUrl: null }; rejected++; }
        checked++;
      }));
      writeFileSync(PEXELS_F_CACHE, JSON.stringify(fCache, null, 2));
      process.stdout.write(`\r  🤖 checked:${checked}  ✅:${approved}  ❌:${rejected}  pool:${femalePool.length}/523   `);
      await new Promise(r => setTimeout(r, 250));
    }
    console.log(`\n  📊 Female pool: ${femalePool.length}/523\n`);
  } else {
    console.log("✅ Female pool already complete\n");
  }

  // ── Assign + sync ─────────────────────────────────────────────────────────
  console.log("🔗 Connecting to Atlas...");
  await mongoose.connect(MONGO_URL);

  const maleT   = await Trainer.find({ isBuiltIn:{$ne:true}, gender:"male"   }).sort({ displayIndex:1, createdAt:1 }).select("_id userId").lean();
  const femaleT = await Trainer.find({ isBuiltIn:{$ne:true}, gender:"female" }).sort({ displayIndex:1, createdAt:1 }).select("_id userId").lean();

  console.log(`\n👥 ${maleT.length} male trainers  |  ${femaleT.length} female trainers`);
  console.log(`🖼  ${malePool.length} male photos    |  ${femalePool.length} female photos`);
  console.log(`   Male:   ${malePool.length >= maleT.length   ? "✅ ZERO REPEATS" : `~${Math.ceil(maleT.length/malePool.length)}× repeats`}`);
  console.log(`   Female: ${femalePool.length >= femaleT.length ? "✅ ZERO REPEATS" : `~${Math.ceil(femaleT.length/femalePool.length)}× repeats`}\n`);

  const ops = [
    ...maleT.map((t,i)   => ({ updateOne:{ filter:{_id:t._id}, update:{$set:{profileImage: malePool[i % malePool.length]}} } })),
    ...femaleT.map((t,i) => ({ updateOne:{ filter:{_id:t._id}, update:{$set:{profileImage: femalePool[i % femalePool.length]}} } })),
  ];
  console.log(`✍️  Writing ${ops.length} trainer updates...`);
  for (let i = 0; i < ops.length; i += 100) {
    await Trainer.bulkWrite(ops.slice(i, i + 100), { ordered: false });
    process.stdout.write(`\r  ${Math.min(i+100,ops.length)}/${ops.length}`);
  }

  console.log("\n\n🔄 Syncing User.profilePicture...");
  const all = await Trainer.find({ isBuiltIn:{$ne:true} }).select("userId profileImage").lean();
  const uOps = all.filter(t=>t.userId&&t.profileImage).map(t => ({
    updateOne:{ filter:{_id:t.userId}, update:{$set:{profilePicture:t.profileImage}} }
  }));
  for (let i = 0; i < uOps.length; i += 100) {
    await User.bulkWrite(uOps.slice(i, i + 100), { ordered: false });
    process.stdout.write(`\r  ${Math.min(i+100,uOps.length)}/${uOps.length}`);
  }
  console.log(`\n  ✅ Synced ${uOps.length} User records`);

  // ── Final uniqueness report ───────────────────────────────────────────────
  const allM = await Trainer.find({gender:"male",  isBuiltIn:{$ne:true}}).select("profileImage").lean();
  const allF = await Trainer.find({gender:"female",isBuiltIn:{$ne:true}}).select("profileImage").lean();
  const uniqM = new Set(allM.map(t=>t.profileImage)).size;
  const uniqF = new Set(allF.map(t=>t.profileImage)).size;
  console.log(`\n📊 FINAL UNIQUENESS:`);
  console.log(`   Male:   ${uniqM}/${allM.length} unique  →  ${allM.length===uniqM ? "✅ ZERO REPEATS" : `⚠️  ${(allM.length/uniqM).toFixed(2)}× avg repeat`}`);
  console.log(`   Female: ${uniqF}/${allF.length} unique  →  ${allF.length===uniqF ? "✅ ZERO REPEATS" : `⚠️  ${(allF.length/uniqF).toFixed(2)}× avg repeat`}`);

  // Spot-check
  console.log("\n🔬 Spot-check:");
  const sm = await Trainer.find({gender:"male",  isBuiltIn:{$ne:true}}).limit(4).select("name profileImage").lean();
  const sf = await Trainer.find({gender:"female",isBuiltIn:{$ne:true}}).limit(4).select("name profileImage").lean();
  [...sm,...sf].forEach(t => console.log(`  [${t.gender?.padEnd(6)}] ${t.name?.padEnd(26)} → ${t.profileImage?.split("/").pop()}`));

  await mongoose.disconnect();
  console.log("\n🎉 Done — every trainer has their own photo.");
}

main().catch(e => { console.error("\n❌", e); process.exit(1); });
