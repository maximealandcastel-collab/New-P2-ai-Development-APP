/**
 * assign-pexels-photos.mjs
 * Fetches high-quality professional fitness headshots from Pexels
 * and assigns gender-matched photos to all 350 catalog trainers in Atlas.
 *
 * Run:
 *   PEXELS_API_KEY=<key> MONGO_URI=<uri> node scripts/assign-pexels-photos.mjs
 */

import mongoose from "mongoose";

const PEXELS_KEY = process.env.PEXELS_API_KEY || "";
const MONGO_URI  = process.env.MONGO_URI || "";

if (!PEXELS_KEY) { console.error("PEXELS_API_KEY not set"); process.exit(1); }
if (!MONGO_URI)  { console.error("MONGO_URI not set");      process.exit(1); }

const trainerSchema = new mongoose.Schema(
  { profileImage: String, gender: String, isBuiltIn: Boolean },
  { timestamps: true, strict: false }
);
const Trainer = mongoose.models.Trainer || mongoose.model("Trainer", trainerSchema);

// ── Pexels photo fetch ───────────────────────────────────────────────────────
async function fetchPexelsPhotos(query, needed) {
  const photos = [];
  let page = 1;
  const perPage = 80;

  while (photos.length < needed) {
    const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${perPage}&page=${page}&orientation=portrait`;
    const res = await fetch(url, { headers: { Authorization: PEXELS_KEY } });
    if (!res.ok) { console.error(`Pexels error ${res.status}`); break; }
    const data = await res.json();
    if (!data.photos?.length) break;

    for (const p of data.photos) {
      // Use medium portrait crop — clean headshot format
      const photoUrl = p.src.medium.replace(/\?.*$/, "") +
        "?auto=compress&cs=tinysrgb&w=400&h=500&fit=crop&crop=faces,top";
      photos.push(photoUrl);
    }

    if (!data.next_page) break;
    page++;
    // small delay to respect rate limits
    await new Promise(r => setTimeout(r, 250));
  }

  // Deduplicate
  return [...new Set(photos)].slice(0, needed);
}

async function main() {
  // ── 1. Fetch photos ────────────────────────────────────────────────────────
  console.log("\n🔍  Fetching male fitness trainer photos from Pexels…");
  const malePhotos = await fetchPexelsPhotos("male fitness trainer gym portrait professional", 400);
  console.log(`   ✅  ${malePhotos.length} male photos`);

  console.log("🔍  Fetching female fitness trainer photos from Pexels…");
  const femalePhotos = await fetchPexelsPhotos("female fitness trainer gym portrait professional", 400);
  console.log(`   ✅  ${femalePhotos.length} female photos`);

  // ── 2. Connect to MongoDB ──────────────────────────────────────────────────
  await mongoose.connect(MONGO_URI);
  console.log("\n🔗  Connected to MongoDB Atlas");

  // Only update catalog trainers (not the 8 built-in ones)
  const trainers = await Trainer.find({ isBuiltIn: { $ne: true } })
    .select("_id gender")
    .lean();

  console.log(`👥  Found ${trainers.length} catalog trainers to update`);

  // ── 3. Assign gender-matched photos ───────────────────────────────────────
  let maleIdx = 0, femaleIdx = 0, updated = 0;
  const BATCH = 50;

  for (let i = 0; i < trainers.length; i += BATCH) {
    const slice = trainers.slice(i, i + BATCH);
    await Promise.all(slice.map(async (t) => {
      let url;
      if (t.gender === "female") {
        url = femalePhotos[femaleIdx % femalePhotos.length];
        femaleIdx++;
      } else {
        url = malePhotos[maleIdx % malePhotos.length];
        maleIdx++;
      }
      await Trainer.updateOne({ _id: t._id }, { $set: { profileImage: url } });
      updated++;
    }));
    process.stdout.write(`\r  ✅  ${updated} / ${trainers.length} updated`);
  }

  console.log(`\n\n🎉  Done! ${updated} catalog trainers now have professional Pexels photos.\n`);
  await mongoose.disconnect();
}

main().catch(err => { console.error(err); process.exit(1); });
