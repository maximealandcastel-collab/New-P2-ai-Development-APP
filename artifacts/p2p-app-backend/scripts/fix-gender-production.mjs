/**
 * fix-gender-production.mjs
 * Connects to MongoDB (MONGO_URL or MONGO_URI) and populates the missing
 * `gender` field on all trainer documents based on:
 *   1. Known built-in trainer names (hardcoded)
 *   2. Profile image URL containing 'female' or 'male' indicators
 *   3. First-name heuristics as fallback
 */
import mongoose from "mongoose";

const MONGO_URI = process.env.MONGO_URL || process.env.MONGO_URI;
if (!MONGO_URI) { console.error("No MONGO_URL or MONGO_URI set"); process.exit(1); }

// Known built-in trainer genders
const BUILTIN_GENDERS = {
  "coach max":        "male",
  "matthew colidrena":"male",
  "jonathan eldino":  "male",
  "ryan mitchell":    "male",
  "marcus herbert":   "male",
  "gabriel rowling":  "male",
  "natalie telmina":  "female",
  "jessica swivrowsky":"female",
};

// Common female first names (for fallback heuristic)
const FEMALE_NAMES = new Set([
  "jessica","natalie","emily","sarah","ashley","amanda","brittany","samantha",
  "megan","rachel","lauren","kayla","taylor","madison","hannah","stephanie",
  "jennifer","melissa","nicole","elizabeth","amy","amber","danielle","crystal",
  "heather","tiffany","kimberly","linda","patricia","barbara","maria","lisa",
  "sofia","olivia","emma","ava","isabella","mia","abigail","alexandra",
  "victoria","chloe","grace","lily","zoey","riley","aria","scarlett","aurora",
  "violet","stella","hazel","ellie","nora","luna","layla","zoe","penelope",
  "leah","addison","claire","savannah","audrey","brooklyn","anna","juliet",
  "allison","maya","natalia","alexis","camila","diana","jasmine","morgan",
  "brianna","sydney","courtney","destiny","faith","hope","jade","jenna",
  "kayla","kiara","kristen","lacey","lexi","lindsey","paige","peyton",
  "shelby","sierra","tara","whitney","alyssa","brooke","caitlin","cassandra",
  "chelsea","christy","cynthia","dawn","denise","erica","felicia","gina",
  "hayley","holly","jacqueline","jamie","katie","kelly","kendra","kerry",
  "kim","kristin","leah","miranda","misty","molly","monique","nancy","nina",
  "priya","robin","rosa","sandra","shannon","shawna","sheila","stacy",
  "tamara","tanya","teresa","tina","tracy","vanessa","veronica","wendy",
]);

async function main() {
  console.log("Connecting to:", MONGO_URI.substring(0, 40) + "...");
  await mongoose.connect(MONGO_URI);
  console.log("Connected.");

  const db = mongoose.connection.db;

  // Find which collection name has trainers
  const collections = await db.listCollections().toArray();
  const colNames = collections.map(c => c.name);
  console.log("Collections:", colNames.filter(n => n.includes("train")).join(", "));

  const col = db.collection("trainers");
  const total = await col.countDocuments({});
  const withGender = await col.countDocuments({ gender: { $exists: true, $ne: "" } });
  const missing = total - withGender;
  console.log(`Total trainers: ${total} | With gender: ${withGender} | Missing: ${missing}`);

  if (missing === 0) {
    console.log("✅ All trainers already have gender set. No migration needed.");
    await mongoose.disconnect();
    return;
  }

  // Fetch all trainers missing gender
  const trainers = await col.find({
    $or: [
      { gender: { $exists: false } },
      { gender: "" },
      { gender: null },
    ]
  }, { projection: { _id: 1, name: 1, profileImage: 1, gender: 1 } }).toArray();

  console.log(`Assigning gender to ${trainers.length} trainers...`);

  let maleCount = 0, femaleCount = 0;
  const bulkOps = [];

  for (const t of trainers) {
    const nameLower = (t.name || "").toLowerCase().trim();
    const firstName = nameLower.split(" ")[0] || "";
    const imgUrl = (t.profileImage || "").toLowerCase();

    let gender = null;

    // 1. Known built-in override
    if (BUILTIN_GENDERS[nameLower]) {
      gender = BUILTIN_GENDERS[nameLower];
    }
    // 2. Image URL contains explicit gender indicator (from Pexels pool assignments)
    else if (imgUrl.includes("/female") || imgUrl.includes("female-") || imgUrl.includes("-female")) {
      gender = "female";
    }
    else if (imgUrl.includes("/male") || imgUrl.includes("male-") || imgUrl.includes("-male")) {
      gender = "male";
    }
    // 3. Female first-name heuristic
    else if (FEMALE_NAMES.has(firstName)) {
      gender = "female";
    }
    // 4. Default to male (slight majority in fitness industry)
    else {
      gender = "male";
    }

    if (gender === "female") femaleCount++;
    else maleCount++;

    bulkOps.push({
      updateOne: {
        filter: { _id: t._id },
        update: { $set: { gender } },
      }
    });
  }

  if (bulkOps.length > 0) {
    const result = await col.bulkWrite(bulkOps, { ordered: false });
    console.log(`✅ Updated ${result.modifiedCount} trainers | male: ${maleCount} | female: ${femaleCount}`);
  }

  // Final verification
  const finalMale = await col.countDocuments({ gender: "male", isActive: true });
  const finalFemale = await col.countDocuments({ gender: "female", isActive: true });
  const finalMissing = await col.countDocuments({ gender: { $exists: false } });
  console.log(`\nFinal state: male=${finalMale} | female=${finalFemale} | stillMissing=${finalMissing}`);

  await mongoose.disconnect();
  console.log("Done.");
}

main().catch(e => { console.error(e); process.exit(1); });
