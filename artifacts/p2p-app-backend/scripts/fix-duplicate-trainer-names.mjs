/**
 * fix-duplicate-trainer-names.mjs
 * Assigns every non-built-in trainer a unique full name + matching bio/specialty.
 * Also ensures built-in trainers sort first (isPinned:true, pinnedOrder 1-8).
 *
 * Run: MONGO_URI=<uri> node scripts/fix-duplicate-trainer-names.mjs
 */

import mongoose from "mongoose";

const MONGO_URI = process.env.MONGO_URI;
if (!MONGO_URI) { console.error("MONGO_URI not set"); process.exit(1); }

const trainerSchema = new mongoose.Schema({
  name: String, bio: String, specialty: String, certifications: [String],
  trainingStyleTags: [String], systemPrompt: String, instagram: String,
  yearsExperience: Number, rating: Number, clients: Number, gender: String,
  imageIndex: Number, category: String, isBuiltIn: Boolean, isPinned: Boolean,
  pinnedOrder: Number, isActive: Boolean, isVerified: Boolean, subscriberCount: Number,
  subscriptionPrice: mongoose.Schema.Types.Mixed,
}, { timestamps: true, strict: false });

const Trainer = mongoose.models.Trainer || mongoose.model("Trainer", trainerSchema);

// ── Large unique name pools ────────────────────────────────────────────────
// 60 male first × 60 last = 3,600 unique male combos (need ~521)
// 60 female first × 60 last = 3,600 unique female combos (need ~521)

const MALE_FIRST = [
  "Marcus","Derek","Anthony","Victor","Brandon","Justin","Daniel","Eric","Tyler","Chris",
  "Omar","Kevin","David","Trevor","Jamal","Andre","Carlos","Miguel","Ryan","Jason",
  "Kyle","Sean","Alex","Jordan","Connor","Elijah","Noah","Liam","Ethan","Nathan",
  "Isaiah","Cameron","Darius","Malik","Terrell","Jalen","Devon","Cody","Blake","Grant",
  "Reginald","Lorenzo","Donte","Rasheed","Marquis","Trevon","Kendrick","Lamar","Damien","Devin",
  "Corey","Jerome","Clifton","Wesley","Preston","Roland","Curtis","Floyd","Alvin","Bernard",
];

const FEMALE_FIRST = [
  "Sarah","Amanda","Lauren","Megan","Olivia","Kayla","Rachel","Brittany","Ashley","Emily",
  "Jasmine","Natalie","Sophia","Chloe","Paige","Isabella","Madison","Taylor","Jessica","Nicole",
  "Samantha","Alexis","Hannah","Morgan","Kennedy","Destiny","Brianna","Aaliyah","Monique","Tiffany",
  "Danielle","Simone","Ebony","Latoya","Keisha","Vanessa","Camille","Priya","Leila","Nadia",
  "Aria","Jade","Faith","Trinity","Summer","Autumn","Brooklyn","Savannah","Haley","Amber",
  "Christina","Melissa","Stephanie","Courtney","Whitney","Gabrielle","Renee","Lydia","Bianca","Diana",
];

const LAST_NAMES = [
  "Johnson","Williams","Davis","Miller","Wilson","Moore","Taylor","Anderson","Thomas","Jackson",
  "White","Harris","Martin","Thompson","Garcia","Martinez","Robinson","Clark","Rodriguez","Lewis",
  "Lee","Walker","Hall","Allen","Young","King","Wright","Lopez","Hill","Scott",
  "Green","Adams","Baker","Nelson","Carter","Mitchell","Perez","Roberts","Turner","Phillips",
  "Campbell","Parker","Evans","Edwards","Collins","Stewart","Sanchez","Morris","Rogers","Reed",
  "Cook","Morgan","Bell","Murphy","Bailey","Rivera","Cooper","Richardson","Cox","Howard",
];

// ── Expanded specialty/cert pools ─────────────────────────────────────────

const WEIGHT_LOSS_SPECIALTIES = [
  "Weight Loss & Nutrition","Fat Loss & HIIT","Body Transformation","Metabolic Conditioning",
  "Fat Loss Specialist","Weight Management","Cardio & Fat Burn","Lean Body Program",
  "Nutritional Coaching","Interval Training","Body Recomposition","Caloric Deficit Coaching",
  "Cardio Endurance","Core & Fat Loss","Athletic Fat Loss","Sustainable Weight Loss",
];

const MUSCLE_BUILDING_SPECIALTIES = [
  "Muscle Building & Strength","Hypertrophy Training","Strength & Mass Gain","Powerlifting Coach",
  "Bodybuilding Prep","Muscle Gain Specialist","Athletic Performance","Functional Strength",
  "Olympic Lifting","Calisthenics & Strength","Resistance Training","Progressive Overload",
  "Natural Bodybuilding","Strength Endurance","Mass Building","Sport-Specific Strength",
];

const CERTS = [
  "NASM-CPT","ACE-CPT","ISSA-CPT","NSCA-CPT","NSCA-CSCS","ACSM-CPT",
  "NASM-CES","ACE-CHC","ISSA-SNS","NFPT-CPT","AFAA-CPT","NESTA-CPT",
];

const WEIGHT_LOSS_BIOS = [
  "Helping clients shed fat for good — no crash diets, just sustainable habits built around real life.",
  "10 years transforming bodies through smart training and practical nutrition. I meet you where you are.",
  "Former yo-yo dieter turned fat-loss coach. I know the struggle and I know the science that actually works.",
  "Specializing in sustainable weight loss through evidence-based programming and lifestyle coaching.",
  "My clients lose weight they keep off. Realistic plans, real accountability, real results.",
  "I combine metabolic science with behavior coaching to create lasting body transformations.",
  "Certified specialist helping clients burn fat, build lean muscle, and actually enjoy the process.",
  "HIIT, nutrition strategy, and mindset work — the three pillars of every successful transformation.",
  "I've helped over 200 clients finally crack the code on lasting fat loss. You're next.",
  "My approach is simple: train smart, eat real food, stay consistent. The results speak for themselves.",
  "Cardio is a tool, not a punishment. I'll show you how to use it to accelerate your fat loss.",
  "I specialize in working with busy professionals who need efficient, effective fat-loss programming.",
  "Science-backed fat loss strategies tailored to your lifestyle — no gimmicks, just results.",
  "Every body is different. I customize every program to fit your goals, schedule, and preferences.",
  "I turned my own 60-pound weight loss journey into a coaching philosophy that works for real people.",
  "Accountability, education, and smart programming — the three things that make weight loss stick.",
];

const MUSCLE_BUILDING_BIOS = [
  "I've coached athletes from high school to the pros. Building muscle is a science — let me show you how.",
  "Strength is a skill. I teach the fundamentals that create lifelong muscle and confidence.",
  "From skinny to strong: I've been there. Now I help others pack on lean muscle the right way.",
  "Hypertrophy specialist with a no-nonsense approach. Hard work + smart programming = undeniable gains.",
  "10+ years in the iron game. I program for results and coach for longevity.",
  "Progressive overload, periodization, and precision nutrition — the formula for serious muscle growth.",
  "Powerlifting foundation meets bodybuilding volume. The best of both worlds for maximum size and strength.",
  "I build athletes. Whether you're chasing aesthetics or performance, I have the blueprint.",
  "Every rep, every set, every meal matters. I'll show you how to put it all together for maximum gains.",
  "I don't believe in shortcuts. I believe in smart programming, consistent effort, and compound lifts.",
  "Olympic lifting mechanics applied to hypertrophy training — you'll move better AND look better.",
  "I've competed at the national level. Now I bring that elite programming to everyday lifters.",
  "Calisthenics meets iron — my hybrid approach builds functional muscle that performs as good as it looks.",
  "Natural bodybuilding champion with a passion for teaching the science behind muscle growth.",
  "Your first 20 lbs of muscle is the most important. I specialize in building that foundation correctly.",
  "Strong lifters are resilient lifters. I program injury prevention into every phase of your training.",
];

function det(arr, seed) { return arr[Math.abs(seed) % arr.length]; }

function uniqueName(index, gender) {
  const firstPool = gender === "male" ? MALE_FIRST : FEMALE_FIRST;
  // Use true 2D indexing: first name from row, last name from column
  // index → row i, col j such that i*60+j = index
  const firstIdx = Math.floor(index / LAST_NAMES.length) % firstPool.length;
  const lastIdx  = index % LAST_NAMES.length;
  return {
    firstName: firstPool[firstIdx],
    lastName:  LAST_NAMES[lastIdx],
    name:      `${firstPool[firstIdx]} ${LAST_NAMES[lastIdx]}`,
  };
}

function instagramHandle(firstName, lastName, idx) {
  const f = firstName.toLowerCase().replace(/\s/g, "");
  const l = lastName.toLowerCase().replace(/\s/g, "");
  const patterns = [
    `@${f}_${l}`, `@${f}${l}`, `@coach${f}`, `@${f}.${l}`,
    `@${l}_${f}`, `@the${f}${l}`, `@${f}trains`, `@${f}_coaching`,
    `@${l}method`, `@${f}strength`, `@${f}_performance`, `@${l}fitness`,
  ];
  return patterns[idx % patterns.length];
}

async function main() {
  await mongoose.connect(MONGO_URI);
  console.log("✅ Connected to MongoDB");

  // 1. Fix sort order for built-in trainers
  const builtIns = await Trainer.find({ isBuiltIn: true }).sort({ createdAt: 1 }).lean();
  console.log(`\n📌 Pinning ${builtIns.length} built-in trainers...`);
  for (let i = 0; i < builtIns.length; i++) {
    await Trainer.updateOne(
      { _id: builtIns[i]._id },
      { $set: { isPinned: true, pinnedOrder: i + 1 } }
    );
    console.log(`  ✅ ${builtIns[i].name} → order ${i + 1}`);
  }

  // 2. Fetch all seeded (non-built-in) trainers, sorted by creation order
  const seeded = await Trainer.find({ isBuiltIn: { $ne: true } })
    .sort({ createdAt: 1 })
    .lean();

  console.log(`\n✏️  Renaming ${seeded.length} seeded trainers to eliminate duplicates...`);

  // Separate male and female so each gets its own unique-name counter
  let maleCounter   = 0;
  let femaleCounter = 0;

  const BATCH = 50;
  let updated = 0;

  for (let i = 0; i < seeded.length; i += BATCH) {
    const batch = seeded.slice(i, i + BATCH);
    const ops   = [];

    for (const trainer of batch) {
      const gender  = trainer.gender || (trainer.imageIndex < 80 ? "male" : "female");
      const counter = gender === "male" ? maleCounter++ : femaleCounter++;
      const { firstName, lastName, name } = uniqueName(counter, gender);

      const category   = trainer.category || "weight-loss";
      const isWL       = category === "weight-loss";
      const specialty  = det(isWL ? WEIGHT_LOSS_SPECIALTIES : MUSCLE_BUILDING_SPECIALTIES, counter * 3 + (gender === "male" ? 1 : 5));
      const cert       = det(CERTS, counter * 2 + (isWL ? 3 : 7));
      const bio        = det(isWL ? WEIGHT_LOSS_BIOS : MUSCLE_BUILDING_BIOS, counter);
      const instagram  = instagramHandle(firstName, lastName, counter);
      const tier       = (trainer.yearsExperience || 6) >= 8 ? "Elite" : "Certified";

      ops.push({
        updateOne: {
          filter: { _id: trainer._id },
          update: {
            $set: {
              name,
              bio,
              specialty,
              certifications: [cert],
              trainingStyleTags: [specialty.split(" ")[0], tier, gender === "male" ? "Male Coach" : "Female Coach"],
              instagram,
              systemPrompt: `You are ${name}, a certified ${specialty} coach (${cert}). ${bio}`,
              isPinned: false,
              pinnedOrder: 9999,
            },
          },
        },
      });
    }

    await Trainer.bulkWrite(ops, { ordered: false });
    updated += batch.length;
    if (updated % 200 === 0 || updated === seeded.length) {
      process.stdout.write(`\r  ✍️  ${updated}/${seeded.length} updated...`);
    }
  }

  console.log(`\n\n✅ All done!`);

  // 3. Verify: check for any remaining duplicate names
  const pipeline = [
    { $match: { isBuiltIn: { $ne: true } } },
    { $group: { _id: "$name", count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 10 },
  ];
  const dupes = await Trainer.aggregate(pipeline);
  if (dupes.length === 0) {
    console.log("🎉 Zero duplicate names remaining!");
  } else {
    console.log("⚠️  Remaining duplicates (top 10):", dupes);
  }

  await mongoose.disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
