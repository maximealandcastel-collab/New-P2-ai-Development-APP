/**
 * assign-pexels-fast.mjs  — quick version, 4 targeted queries, no pagination
 * Gets ~320 unique photos then assigns gender-matched to all catalog trainers.
 */
import mongoose from "mongoose";

const PEXELS_KEY = process.env.PEXELS_API_KEY || "";
const MONGO_URI  = process.env.MONGO_URI       || "";
if (!PEXELS_KEY) { console.error("PEXELS_API_KEY not set"); process.exit(1); }
if (!MONGO_URI)  { console.error("MONGO_URI not set");      process.exit(1); }

const trainerSchema = new mongoose.Schema(
  { profileImage: String, gender: String, isBuiltIn: Boolean },
  { timestamps: true, strict: false }
);
const Trainer = mongoose.models.Trainer || mongoose.model("Trainer", trainerSchema);

async function pexels(query, page = 1) {
  const res = await fetch(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=80&page=${page}&orientation=portrait`,
    { headers: { Authorization: PEXELS_KEY } }
  );
  const d = await res.json();
  return (d.photos || []).map(p =>
    `${p.src.large}?auto=compress&cs=tinysrgb&w=400&h=500&fit=crop&crop=faces,top`
  );
}

async function main() {
  console.log("\n📸  Fetching Pexels photos (4 queries × 80 = up to 320 photos)…");

  const [m1, m2, f1, f2] = await Promise.all([
    pexels("male fitness trainer gym headshot"),
    pexels("male personal trainer muscular portrait"),
    pexels("female fitness trainer gym headshot"),
    pexels("female personal trainer athletic portrait"),
  ]);

  const malePhotos   = [...new Set([...m1, ...m2])];
  const femalePhotos = [...new Set([...f1, ...f2])];
  console.log(`   ✅  ${malePhotos.length} male  |  ${femalePhotos.length} female`);

  await mongoose.connect(MONGO_URI);
  console.log("🔗  MongoDB connected");

  const trainers = await Trainer.find({ isBuiltIn: { $ne: true } })
    .select("_id gender").lean();
  console.log(`👥  ${trainers.length} catalog trainers to update`);

  let mi = 0, fi = 0, done = 0;
  const BATCH = 100;
  for (let i = 0; i < trainers.length; i += BATCH) {
    await Promise.all(trainers.slice(i, i + BATCH).map(async t => {
      const url = t.gender === "female"
        ? femalePhotos[fi++ % femalePhotos.length]
        : malePhotos[mi++ % malePhotos.length];
      await Trainer.updateOne({ _id: t._id }, { $set: { profileImage: url } });
      done++;
    }));
    process.stdout.write(`\r  ✅  ${done}/${trainers.length}`);
  }

  console.log(`\n🎉  All ${done} catalog trainers updated with professional Pexels photos!\n`);
  await mongoose.disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
