/**
 * assign-pexels-unique.mjs
 * Pulls enough Pexels pages so every catalog trainer gets a UNIQUE photo.
 * Falls back to least-used photo only if pool is exhausted.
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

// Fetch multiple pages from one query
async function pexelsPages(query, pages = 4) {
  const all = [];
  for (let page = 1; page <= pages; page++) {
    try {
      const res = await fetch(
        `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=80&page=${page}&orientation=portrait`,
        { headers: { Authorization: PEXELS_KEY } }
      );
      const d = await res.json();
      if (!d.photos?.length) break;
      all.push(...d.photos.map(p =>
        `${p.src.large}?auto=compress&cs=tinysrgb&w=400&h=500&fit=crop&crop=faces,top`
      ));
      if (!d.next_page) break;
      await new Promise(r => setTimeout(r, 300));
    } catch { break; }
  }
  return all;
}

async function main() {
  console.log("\n📸  Fetching large unique Pexels photo pools…");

  // 6 searches × 4 pages × 80 = up to 1,920 raw; after dedup ~600-800 unique
  const [m1, m2, m3, f1, f2, f3] = await Promise.all([
    pexelsPages("male fitness trainer gym professional headshot", 4),
    pexelsPages("male personal trainer muscular portrait gym", 4),
    pexelsPages("male athletic coach gym portrait", 4),
    pexelsPages("female fitness trainer gym professional headshot", 4),
    pexelsPages("female personal trainer athletic portrait gym", 4),
    pexelsPages("female athletic coach gym portrait smiling", 4),
  ]);

  const malePool   = [...new Set([...m1, ...m2, ...m3])];
  const femalePool = [...new Set([...f1, ...f2, ...f3])];
  console.log(`   ✅  ${malePool.length} unique male  |  ${femalePool.length} unique female`);

  await mongoose.connect(MONGO_URI);
  console.log("🔗  MongoDB connected");

  // Get all catalog trainers sorted by gender so we can assign sequentially
  const trainers = await Trainer.find({ isBuiltIn: { $ne: true } })
    .select("_id gender").lean();

  const males   = trainers.filter(t => t.gender !== "female");
  const females = trainers.filter(t => t.gender === "female");
  console.log(`👥  ${males.length} male trainers  |  ${females.length} female trainers`);

  // Build assignment map: each trainer gets unique index in its pool
  const assignments = [];
  males.forEach((t, i) => {
    assignments.push({ id: t._id, url: malePool[i % malePool.length] });
  });
  females.forEach((t, i) => {
    assignments.push({ id: t._id, url: femalePool[i % femalePool.length] });
  });

  // Warn if pool too small for full uniqueness
  if (males.length > malePool.length)
    console.warn(`⚠️  Male pool (${malePool.length}) < trainers (${males.length}) — ${males.length - malePool.length} will repeat`);
  if (females.length > femalePool.length)
    console.warn(`⚠️  Female pool (${femalePool.length}) < trainers (${females.length}) — ${females.length - femalePool.length} will repeat`);

  // Write in batches
  let done = 0;
  const BATCH = 100;
  for (let i = 0; i < assignments.length; i += BATCH) {
    await Promise.all(assignments.slice(i, i + BATCH).map(async ({ id, url }) => {
      await Trainer.updateOne({ _id: id }, { $set: { profileImage: url } });
      done++;
    }));
    process.stdout.write(`\r  ✅  ${done}/${assignments.length}`);
  }

  // Verify uniqueness
  const urls = assignments.map(a => a.url);
  const unique = new Set(urls).size;
  console.log(`\n\n📊  ${unique} unique URLs across ${assignments.length} trainers`);
  console.log(`🎉  Done!\n`);
  await mongoose.disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
