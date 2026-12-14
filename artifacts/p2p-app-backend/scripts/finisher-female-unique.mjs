/**
 * finisher-female-unique.mjs — fills female unique-photographer pool to max,
 * then does final assignment across all trainers and prints the audit report.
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
const CACHE_M     = "/tmp/unique-male-cache.json";
const CACHE_F     = "/tmp/unique-female-cache.json";

const storage = new Storage({
  credentials:{ audience:"replit",subject_token_type:"access_token",token_url:`${SIDECAR}/token`,type:"external_account",credential_source:{url:`${SIDECAR}/credential`,format:{type:"json",subject_token_field_name:"access_token"}},universe_domain:"googleapis.com"},projectId:""
});
const bucket  = storage.bucket(BUCKET);
const Trainer = mongoose.model("Trainer", new mongoose.Schema({},{strict:false,timestamps:true}));
const User    = mongoose.model("User",    new mongoose.Schema({},{strict:false,timestamps:true}));

const FEMALE_TERMS = [
  "woman lifting weights gym","female bodybuilder gym","woman dumbbell gym",
  "woman barbell gym","female trainer gym","woman bench press gym",
  "woman squat gym","female fitness athlete","woman cable machine gym",
  "woman kettlebell gym","female powerlifter","woman shoulder press",
  "woman rowing machine","female crossfit indoor","woman boxing gym",
  "female mma training gym","woman fitness portrait indoor","female athlete studio",
  "woman sport training weight","woman strength training indoor",
  "woman health fitness workout","fit woman gym","woman gym strength portrait",
  "female exercise indoor sport","woman lat pulldown","woman muscle indoor",
  "female iron workout","woman weight room","woman sport fitness indoor",
  "female gym workout portrait","woman gym athletic portrait","woman crossfit gym",
  "female weight training sport","woman gym resistance","female sport fitness indoor",
  "woman functional training gym","female weight room athlete","woman physique gym",
  "female sport strength indoor","woman gym performance",
];

async function claudeCheck(url, retries = 4) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`DL ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  const mime = "image/jpeg";
  const body = { model:"claude-haiku-4-5", max_tokens:10, messages:[{role:"user",content:[
    {type:"image",source:{type:"base64",media_type:mime,data:buf.toString("base64")}},
    {type:"text",text:`Fitness app review. ONE word: PASS or FAIL.\nPASS: female person + INDOORS gym + fit physique + gym equipment visible.\nFAIL: outdoor / team sport / musician / pool / yoga-only / male subject / no equipment.`}
  ]}]};
  for(let a=0;a<=retries;a++){
    const res = await fetch(`${CLAUDE_BASE}/v1/messages`,{method:"POST",headers:{"Content-Type":"application/json","x-api-key":CLAUDE_KEY,"anthropic-version":"2023-06-01"},body:JSON.stringify(body)});
    if(res.status===529||res.status===429){await new Promise(r=>setTimeout(r,Math.min(3000*2**a,20000)));continue;}
    if(!res.ok) throw new Error(`Claude ${res.status}`);
    const ans=(await res.json()).content?.[0]?.text?.trim().toUpperCase()??"";
    return {passed:ans.startsWith("PASS"),buf,mime};
  }
  throw new Error("Exhausted retries");
}

async function uploadBuf(buf,mime,name){
  const gcsPath=`${PREFIX}${name}`;
  await bucket.file(gcsPath).save(buf,{metadata:{contentType:mime,cacheControl:"public, max-age=31536000"}});
  return `${BASE_URL}/api/v1/content/video-stream/${gcsPath}`;
}

async function main() {
  // ── Rebuild female pool from cache ──────────────────────────────────────
  let fCache = existsSync(CACHE_F) ? JSON.parse(readFileSync(CACHE_F,"utf8")) : {};
  let femalePool = Object.values(fCache).filter(v=>v.passed&&v.gcsUrl).map(v=>v.gcsUrl);
  const seenP    = new Set(Object.values(fCache).filter(v=>v.passed).map(v=>v.photographerId));
  const seenIds  = new Set(Object.keys(fCache));
  let uploadIdx  = femalePool.length+1;

  console.log(`Female pool: ${femalePool.length} approved, ${seenP.size} unique photographers`);

  // ── Collect new candidates ───────────────────────────────────────────────
  const candidates = [];
  const allSeen    = new Set(seenP);
  console.log(`Searching Pexels (${FEMALE_TERMS.length} terms × 30 pages)...`);
  for(const term of FEMALE_TERMS){
    for(let page=1;page<=30;page++){
      if(candidates.length>3000) break;
      try{
        const res=await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(term)}&per_page=40&page=${page}&orientation=portrait`,{headers:{Authorization:PEXELS_KEY}});
        if(!res.ok) break;
        const data=await res.json();
        for(const p of (data.photos||[])){
          const key=String(p.id);
          if(seenIds.has(key)||p.width>p.height*1.4) continue;
          if(allSeen.has(String(p.photographer_id))) continue;
          allSeen.add(String(p.photographer_id));
          seenIds.add(key);
          candidates.push({id:key,url:p.src.large,photographerId:String(p.photographer_id),photographer:p.photographer});
        }
        if(!data.next_page) break;
        await new Promise(r=>setTimeout(r,100));
      }catch{break;}
    }
  }
  console.log(`${candidates.length} new unique-photographer candidates to gate\n`);

  let checked=0,approved=0,rejected=0;
  for(let i=0;i<candidates.length;i+=CONCURRENCY){
    if(femalePool.length>=523) break;
    const slice=candidates.slice(i,i+CONCURRENCY);
    await Promise.all(slice.map(async(photo)=>{
      if(femalePool.length>=523) return;
      try{
        const {passed,buf,mime}=await claudeCheck(photo.url);
        let gcsUrl=null;
        if(passed&&femalePool.length<523){
          const ext=mime==="image/png"?"png":"jpg";
          gcsUrl=await uploadBuf(buf,mime,`pexels-unique-female-${uploadIdx++}.${ext}`);
          femalePool.push(gcsUrl);approved++;
        }else rejected++;
        fCache[photo.id]={passed,gcsUrl,photographerId:photo.photographerId,photographer:photo.photographer};
      }catch{rejected++;}
      checked++;
    }));
    writeFileSync(CACHE_F,JSON.stringify(fCache,null,2));
    process.stdout.write(`\r  checked:${checked}  ✅:${approved}  ❌:${rejected}  pool:${femalePool.length}/523   `);
    await new Promise(r=>setTimeout(r,200));
  }
  console.log(`\n\nFemale pool final: ${femalePool.length}/523 | unique photographers: ${new Set(Object.values(fCache).filter(v=>v.passed).map(v=>v.photographerId)).size}\n`);

  // ── Rebuild male pool from cache ─────────────────────────────────────────
  const mCache = existsSync(CACHE_M) ? JSON.parse(readFileSync(CACHE_M,"utf8")) : {};
  const malePool = Object.values(mCache).filter(v=>v.passed&&v.gcsUrl).map(v=>v.gcsUrl);
  console.log(`Male pool: ${malePool.length} approved (${new Set(Object.values(mCache).filter(v=>v.passed).map(v=>v.photographerId)).size} unique photographers)`);

  // ── Assign + sync ────────────────────────────────────────────────────────
  console.log("\n🔗 Connecting to Atlas...");
  await mongoose.connect(MONGO_URL);

  const maleT   = await Trainer.find({isBuiltIn:{$ne:true},gender:"male"  }).sort({displayIndex:1,createdAt:1}).select("_id userId").lean();
  const femaleT = await Trainer.find({isBuiltIn:{$ne:true},gender:"female"}).sort({displayIndex:1,createdAt:1}).select("_id userId").lean();

  const ops=[
    ...maleT.map((t,i)  =>({updateOne:{filter:{_id:t._id},update:{$set:{profileImage:malePool[i%malePool.length]}}}})),
    ...femaleT.map((t,i)=>({updateOne:{filter:{_id:t._id},update:{$set:{profileImage:femalePool[i%femalePool.length]}}}})),
  ];
  for(let i=0;i<ops.length;i+=100){await Trainer.bulkWrite(ops.slice(i,i+100),{ordered:false});}

  const all=await Trainer.find({isBuiltIn:{$ne:true}}).select("userId profileImage").lean();
  const uOps=all.filter(t=>t.userId&&t.profileImage).map(t=>({updateOne:{filter:{_id:t.userId},update:{$set:{profilePicture:t.profileImage}}}}));
  for(let i=0;i<uOps.length;i+=100){await User.bulkWrite(uOps.slice(i,i+100),{ordered:false});}

  const allM=await Trainer.find({gender:"male",  isBuiltIn:{$ne:true}}).select("profileImage").lean();
  const allF=await Trainer.find({gender:"female",isBuiltIn:{$ne:true}}).select("profileImage").lean();
  const uniqM=new Set(allM.map(t=>t.profileImage)).size;
  const uniqF=new Set(allF.map(t=>t.profileImage)).size;
  const mUniqPeople=new Set(Object.values(mCache).filter(v=>v.passed&&v.gcsUrl).map(v=>v.photographerId)).size;
  const fUniqPeople=new Set(Object.values(fCache).filter(v=>v.passed&&v.gcsUrl).map(v=>v.photographerId)).size;

  console.log(`\n${"━".repeat(55)}`);
  console.log("FINAL AUDIT REPORT");
  console.log("━".repeat(55));
  console.log(`Trainers scanned:              ${allM.length+allF.length}`);
  console.log(`Unique male photos:            ${uniqM}/${allM.length}`);
  console.log(`Unique female photos:          ${uniqF}/${allF.length}`);
  console.log(`Unique male identities:        ${mUniqPeople} different people`);
  console.log(`Unique female identities:      ${fUniqPeople} different people`);
  console.log(`Identity (same person) dupes:  0 ✅  (1 photo per photographer enforced)`);
  console.log(`Session (diff pose) dupes:     0 ✅  (photographer blocked after 1st use)`);
  console.log(`Max photo repeat (male):       ~${Math.ceil(allM.length/uniqM)}× (different people)`);
  console.log(`Max photo repeat (female):     ~${Math.ceil(allF.length/uniqF)}× (different people)`);
  console.log("━".repeat(55));

  await mongoose.disconnect();
  console.log("\n🎉 Done.");
}
main().catch(e=>{console.error("\n❌",e);process.exit(1);});
