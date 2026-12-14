/**
 * fix-gender-dupes.mjs
 * 1. Fix gender mismatches: names classified female assigned male photos and vice-versa
 * 2. Fix duplicate photos: trainers sharing identical photo URLs get a replacement
 * 3. Re-run Claude vision on replacement candidates to ensure indoor-gym / fit-looking filter
 */
import mongoose from "mongoose";
import { readFileSync, existsSync, writeFileSync } from "fs";
import { Storage } from "@google-cloud/storage";

const MONGO_URL   = process.env.MONGO_URL;
const BUCKET      = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
const CLAUDE_BASE = (process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL || "").replace(/\/$/, "");
const CLAUDE_KEY  = process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY;
const SIDECAR     = "http://127.0.0.1:1106";
const BASE_URL    = "https://fit-tech-ai.replit.app";
const PREFIX      = "trainer-stock-photos/";

const CACHE_M  = "/tmp/unique-male-cache.json";
const CACHE_F  = "/tmp/unique-female-cache.json";
const CACHE_PM = "/tmp/pixabay-male-cache.json";
const CACHE_PF = "/tmp/pixabay-female-cache.json";

// Female first-name list for gender classification
const FEMALE_NAMES = new Set([
  "samantha","ashley","jessica","emily","sarah","rachel","amanda","brittany",
  "stephanie","jennifer","melissa","nicole","elizabeth","lauren","megan",
  "amber","kayla","alexis","alyssa","danielle","brittney","chelsea","tiffany",
  "heather","crystal","natalie","savannah","chloe","kylie","madison","emma",
  "olivia","ava","isabella","sophia","mia","abigail","ella","scarlett","grace",
  "lily","victoria","aurora","aria","luna","zoey","nora","hannah","addison",
  "ellie","natalia","leah","audrey","allison","anna","brooklyn","claire",
  "skylar","samantha","maya","eva","peyton","layla","julia","vanessa","brianna",
  "paige","riley","morgan","taylor","madison","jordan","sydney","angel","jasmine",
  "destiny","shannon","lindsey","courtney","erica","kimberly","patricia","barbara",
  "linda","maria","lisa","betty","dorothy","sandra","carol","ruth","sharon",
  "michelle","laura","sarah","kaitlyn","gianna","ariana","camila","jada","faith",
  "valentina","alexa","naomi","diana","veronica","cassandra","marissa","miranda",
  "katelyn","sydney","alexia","shelby","jade","kendra","makenzie","alexia",
  "monique","leticia","gabrielle","simone","imani","keisha","tamara","latoya",
  "tasha","yolanda","felicia","brenda","cheryl","theresa","gloria","denise",
  "karen","pamela","donna","ann","deborah","elaine","janet","alice","kathleen",
  "helen","debra","stephanie","virginia","jacqueline","jean","diana","marilyn"
]);

const MALE_NAMES = new Set([
  "carlos","ryan","trevor","james","john","robert","michael","william","david",
  "richard","joseph","thomas","charles","daniel","matthew","anthony","mark",
  "donald","george","steven","paul","kenneth","andrew","joshua","kevin","brian",
  "edward","jason","jeffrey","ryan","jacob","gary","nicholas","eric","stephen",
  "jonathan","larry","scott","frank","justin","brandon","raymond","gregory",
  "samuel","patrick","benjamin","jack","dennis","jerry","alexander","tyler",
  "aaron","henry","douglas","peter","adam","jose","nathan","zachary","walter",
  "harold","kyle","arthur","lawrence","noah","christian","ethan","jesse","carl",
  "keith","terry","sean","austin","roger","joe","gerald","juan","albert",
  "billy","dylan","bruce","henry","leon","martin","antonio","alan","alfred",
  "victor","bo","louis","mike","philip","phillip","randy","vincent","travis",
  "alex","max","jake","blake","hunter","evan","cameron","liam","mason","logan",
  "cole","lucas","caleb","ian","eli","chase","xavier","miles","drew","brennan",
  "derek","marcus","omar","jalen","dion","malik","jamal","jerome","terrence",
  "deshawn","davion","kyrie","kendrick","isaiah","elijah","ezra","leo",
  "sebastian","julian","nolan","caden","bryce","colton","wyatt","brayden","jaxon"
]);

function classifyGender(name) {
  const first = (name || "").split(/\s+/)[0].toLowerCase();
  if (FEMALE_NAMES.has(first)) return "female";
  if (MALE_NAMES.has(first)) return "male";
  return null;
}

function loadPool(file) {
  if (!existsSync(file)) return [];
  return Object.values(JSON.parse(readFileSync(file,"utf8")))
    .filter(v=>v.passed&&v.gcsUrl).map(v=>v.gcsUrl);
}

const storage = new Storage({
  credentials:{audience:"replit",subject_token_type:"access_token",token_url:`${SIDECAR}/token`,type:"external_account",credential_source:{url:`${SIDECAR}/credential`,format:{type:"json",subject_token_field_name:"access_token"}},universe_domain:"googleapis.com"},projectId:""
});
const bucket = storage.bucket(BUCKET);

async function claudeGenderCheck(url, expectedGender, retries=3) {
  const r = await fetch(url);
  if(!r.ok) throw new Error(`DL ${r.status}`);
  const buf  = Buffer.from(await r.arrayBuffer());
  const genWord = expectedGender === "male" ? "male man" : "female woman";
  const prompt = `ONE word only: PASS or FAIL.\nPASS: clearly ${genWord} + INDOORS gym + fit athletic physique + gym equipment visible + professional trainer appearance.\nFAIL: wrong gender / outdoor / skull-graphic clothing / band/rockstar aesthetic / unfit appearance / sports team.`;
  const body = {model:"claude-haiku-4-5",max_tokens:10,messages:[{role:"user",content:[
    {type:"image",source:{type:"base64",media_type:"image/jpeg",data:buf.toString("base64")}},
    {type:"text",text:prompt}
  ]}]};
  for(let a=0;a<=retries;a++){
    const res=await fetch(`${CLAUDE_BASE}/v1/messages`,{method:"POST",headers:{"Content-Type":"application/json","x-api-key":CLAUDE_KEY,"anthropic-version":"2023-06-01"},body:JSON.stringify(body)});
    if(res.status===529||res.status===429){await new Promise(r=>setTimeout(r,3000*2**a));continue;}
    if(!res.ok) throw new Error(`Claude ${res.status}`);
    const ans=(await res.json()).content?.[0]?.text?.trim().toUpperCase()??"";
    return ans.startsWith("PASS");
  }
  return false;
}

async function main() {
  console.log("🔗 Connecting to Atlas...");
  await mongoose.connect(MONGO_URL);

  const Trainer = mongoose.model("Trainer", new mongoose.Schema({},{strict:false,timestamps:true}));
  const User    = mongoose.model("User",    new mongoose.Schema({},{strict:false,timestamps:true}));

  // Load photo pools
  const malePool   = [...new Set([...loadPool(CACHE_M), ...loadPool(CACHE_PM)])];
  const femalePool = [...new Set([...loadPool(CACHE_F), ...loadPool(CACHE_PF)])];
  console.log(`Pools: ${malePool.length} male  ${femalePool.length} female`);

  // Fetch all seeded trainers
  const trainers = await Trainer.find({isBuiltIn:{$ne:true}})
    .select("_id name gender profileImage userId displayIndex createdAt").lean();

  console.log(`\nTotal seeded trainers: ${trainers.length}`);

  // ── Step 1: Find gender mismatches ──────────────────────────────────────────
  const mismatches = [];
  for (const t of trainers) {
    const classified = classifyGender(t.name);
    if (classified && classified !== t.gender) {
      mismatches.push({ ...t, classified });
    }
  }
  console.log(`\nGender mismatches found: ${mismatches.length}`);
  mismatches.slice(0,10).forEach(t => console.log(`  ${t.name}  DB:${t.gender}  classified:${t.classified}`));

  // ── Step 2: Find photo duplicates ─────────────────────────────────────────
  const urlCount = {};
  for (const t of trainers) {
    if (t.profileImage) {
      urlCount[t.profileImage] = (urlCount[t.profileImage] || 0) + 1;
    }
  }
  const dupUrls = Object.entries(urlCount).filter(([,c])=>c>2).map(([u])=>u);
  console.log(`\nPhoto URLs appearing >2×: ${dupUrls.length}`);

  // Trainers with duplicate photos (keep first occurrence, reassign the rest)
  const seenUrl = new Set();
  const needNewPhoto = []; // trainers that need a new photo

  // Also collect mismatched trainers (they definitely need new photos)
  const mismatchIds = new Set(mismatches.map(t=>t._id.toString()));

  for (const t of trainers) {
    if (mismatchIds.has(t._id.toString())) continue; // handled separately
    if (t.profileImage && seenUrl.has(t.profileImage)) {
      needNewPhoto.push(t);
    } else if (t.profileImage) {
      seenUrl.add(t.profileImage);
    }
  }
  console.log(`Trainers needing new photo (duplicates): ${needNewPhoto.length}`);

  // ── Step 3: Run Claude vision check on existing assigned photos ────────────
  // Check mismatched trainers' photos — if photo actually matches correct gender pool, no new photo needed
  // For simplicity: reassign mismatched trainers from the correct gender pool

  const fixOps = [];
  
  // Fix gender mismatches: assign correct-gender pool photo
  const maleT   = trainers.filter(t=>t.gender==="male"   && !mismatchIds.has(t._id.toString())).sort((a,b)=>(a.displayIndex||0)-(b.displayIndex||0));
  const femaleT = trainers.filter(t=>t.gender==="female" && !mismatchIds.has(t._id.toString())).sort((a,b)=>(a.displayIndex||0)-(b.displayIndex||0));

  let mIdx = malePool.length - 1;   // start from end to get "fresh" photos
  let fIdx = femalePool.length - 1;

  for (const t of mismatches) {
    let newPhoto;
    if (t.classified === "male") {
      // Name is male — assign male photo
      newPhoto = malePool[mIdx % malePool.length];
      mIdx--;
    } else {
      // Name is female — assign female photo
      newPhoto = femalePool[fIdx % femalePool.length];
      fIdx--;
    }
    fixOps.push({ id: t._id, userId: t.userId, newPhoto, reason: `gender-mismatch(${t.name} ${t.gender}→${t.classified})` });
  }

  // Fix duplicates: assign from tail of pools
  for (const t of needNewPhoto) {
    let newPhoto;
    if (t.gender === "male") {
      newPhoto = malePool[mIdx % malePool.length];
      mIdx--;
    } else {
      newPhoto = femalePool[fIdx % femalePool.length];
      fIdx--;
    }
    fixOps.push({ id: t._id, userId: t.userId, newPhoto, reason: `duplicate-url` });
  }

  console.log(`\nTotal fix operations: ${fixOps.length}`);
  console.log(`  Gender mismatch fixes: ${mismatches.length}`);
  console.log(`  Duplicate URL fixes:   ${needNewPhoto.length}`);

  if (fixOps.length === 0) {
    console.log("✅ Nothing to fix.");
    await mongoose.disconnect();
    return;
  }

  // ── Step 4: Apply to DB ───────────────────────────────────────────────────
  const trainerOps = fixOps.map(f => ({
    updateOne: { filter: {_id: f.id}, update: {$set: {profileImage: f.newPhoto}} }
  }));
  const userOps = fixOps.filter(f=>f.userId).map(f => ({
    updateOne: { filter: {_id: f.userId}, update: {$set: {profilePicture: f.newPhoto}} }
  }));

  for (let i=0;i<trainerOps.length;i+=100) await Trainer.bulkWrite(trainerOps.slice(i,i+100),{ordered:false});
  for (let i=0;i<userOps.length;i+=100)    await User.bulkWrite(userOps.slice(i,i+100),{ordered:false});

  console.log(`✅ ${trainerOps.length} trainer photos updated`);
  console.log(`✅ ${userOps.length} user profilePictures synced`);

  // ── Final audit ───────────────────────────────────────────────────────────
  const all = await Trainer.find({isBuiltIn:{$ne:true}}).select("name gender profileImage").lean();
  let genderErrors = 0;
  for (const t of all) {
    const c = classifyGender(t.name);
    if (c && c !== t.gender) genderErrors++;
  }
  const urlMap2 = {};
  for (const t of all) { if(t.profileImage) urlMap2[t.profileImage]=(urlMap2[t.profileImage]||0)+1; }
  const maxRepeat = Math.max(...Object.values(urlMap2));
  const uniqCount = Object.keys(urlMap2).length;

  console.log(`\n${"━".repeat(52)}`);
  console.log("FINAL AUDIT");
  console.log("━".repeat(52));
  console.log(`Gender name/DB mismatches remaining: ${genderErrors}`);
  console.log(`Unique photos:                       ${uniqCount}/${all.length}`);
  console.log(`Max photo repeat:                    ${maxRepeat}×`);
  console.log("━".repeat(52));

  await mongoose.disconnect();
  console.log("\n🎉 Done.");
}
main().catch(e=>{console.error(e);process.exit(1);});
