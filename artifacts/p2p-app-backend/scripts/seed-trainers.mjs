/**
 * seed-trainers.mjs — P2P Fit Tech AI
 * Seeds 1,050 trainers using exact spec data from REPLIT_AGENT_CONTEXT.md
 * Split: 630 weight-loss (60%) + 420 muscle-building (40%)
 * Tiers: Elite = 8+ yrs | Certified = 4–7 yrs | New < 4 yrs
 * Run: node scripts/seed-trainers.mjs
 */

import mongoose from "mongoose";
import crypto from "crypto";

const MONGO_URI = process.env.MONGO_URI;
if (!MONGO_URI) { console.error("MONGO_URI not set"); process.exit(1); }

// ── Minimal schemas ────────────────────────────────────────────────────────

const userSchema = new mongoose.Schema({
  firstName: String, lastName: String,
  email: { type: String, unique: true },
  password: String,
  role: { type: String, default: "trainer" },
  profilePicture: String,
}, { timestamps: true });

const trainerSchema = new mongoose.Schema({
  userId:           { type: mongoose.Schema.Types.ObjectId, ref: "User", unique: true },
  name:             String,
  bio:              String,
  profileImage:     String,
  certifications:   [String],
  specialty:        String,
  category:         String,
  trainingStyleTags:[String],
  systemPrompt:     String,
  instagram:        String,
  yearsExperience:  Number,
  rating:           Number,
  clients:          Number,
  gender:           String,
  imageIndex:       Number,
  subscriptionPrice:{ free: Boolean, paid: Number, premium: Number },
  packages:         mongoose.Schema.Types.Mixed,
  subscriberCount:  { type: Number, default: 0 },
  isActive:         { type: Boolean, default: true },
  isVerified:       { type: Boolean, default: false },
  isDefault:        { type: Boolean, default: false },
  isBuiltIn:        { type: Boolean, default: false },
  isPinned:         { type: Boolean, default: false },
  pinnedOrder:      { type: Number, default: 9999 },
  onboardingPriority:{ type: Number, default: 99 },
}, { timestamps: true });

const User    = mongoose.models.User    || mongoose.model("User",    userSchema);
const Trainer = mongoose.models.Trainer || mongoose.model("Trainer", trainerSchema);

// ── Name pools (exact from spec) ───────────────────────────────────────────

const MALE_FIRST = [
  "Marcus","Derek","Anthony","Victor","Brandon","Justin","Daniel","Eric","Tyler","Chris",
  "Omar","Kevin","David","Trevor","Jamal","Andre","Carlos","Miguel","Ryan","Jason",
  "Kyle","Sean","Alex","Jordan","Connor",
];
const FEMALE_FIRST = [
  "Sarah","Amanda","Lauren","Megan","Olivia","Kayla","Rachel","Brittany","Ashley","Emily",
  "Jasmine","Natalie","Sophia","Chloe","Paige","Isabella","Madison","Taylor","Jessica","Nicole",
  "Samantha","Alexis","Hannah","Morgan","Kennedy",
];
const LAST_NAMES = [
  "Johnson","Williams","Davis","Miller","Wilson","Moore","Taylor","Anderson","Thomas","Jackson",
  "White","Harris","Martin","Thompson","Garcia","Martinez","Robinson","Clark","Rodriguez","Lewis",
  "Lee","Walker","Hall","Allen","Young","King","Wright","Lopez","Hill","Scott",
  "Green","Adams","Baker","Nelson","Carter","Mitchell",
];

// ── Specialties ────────────────────────────────────────────────────────────

const WEIGHT_LOSS_SPECIALTIES = [
  "Weight Loss & Nutrition","Fat Loss & HIIT","Body Transformation","Metabolic Conditioning",
  "Fat Loss Specialist","Weight Management","Cardio & Fat Burn","Lean Body Program",
];
const MUSCLE_BUILDING_SPECIALTIES = [
  "Muscle Building & Strength","Hypertrophy Training","Strength & Mass Gain","Powerlifting Coach",
  "Bodybuilding Prep","Muscle Gain Specialist","Athletic Performance","Functional Strength",
];

// ── Certifications ─────────────────────────────────────────────────────────

const CERTS = ["NASM-CPT","ACE-CPT","ISSA-CPT","NSCA-CPT","NSCA-CSCS","ACSM-CPT"];

// ── Instagram patterns ─────────────────────────────────────────────────────

function instagramHandle(firstName, lastName, id) {
  const f = firstName.toLowerCase();
  const l = lastName.toLowerCase();
  const patterns = [
    `@${f}_${l}`, `@${f}${l}`, `@coach${f}`, `@${f}.${l}`,
    `@${l}_${f}`, `@the${f}${l}`, `@${f}trains`, `@${f}_coaching`,
    `@${l}method`, `@${f}strength`, `@${f}_performance`, `@${l}fitness`,
  ];
  return patterns[id % 12];
}

// ── Photos (spec Unsplash URLs, cycle to fill 80 slots each) ──────────────

const MALE_PHOTOS_BASE = [
  "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1605296867424-35fc25c9212a?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1566241440091-ec10de8db2e1?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1619830030645-80b1ba86ebfd?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1567013127542-490d757e51fc?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1526506118085-60ce8714f8c5?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1519823551278-64ac92734fb1?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1534367507873-d2d7e24c797f?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1576678927484-cc907957088c?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1574680178050-55c6a6a96e0a?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1623874514711-0f321325f318?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1597764690523-15bea4c581c9?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1549476464-37392f717541?w=600&h=600&fit=crop&crop=entropy",
];

const FEMALE_PHOTOS_BASE = [
  "https://images.unsplash.com/photo-1548690312-e3b507d8c110?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1518310952931-b1de897abd40?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1594737626072-90dc274bc2c6?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1550259979-ed79b48d2a30?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1609899517380-c72a1cb8b5b6?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1606835562408-c02ea4a20e46?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1594737625785-6c0fda3fca88?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1599901860904-17e6ed7083a0?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1543874195-1e4b2119ac65?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1533681904393-9ab6eee7e408?w=600&h=600&fit=crop&crop=entropy",
  "https://images.unsplash.com/photo-1565464027194-2957e15c1e28?w=600&h=600&fit=crop&crop=entropy",
];

// Build full 80-slot arrays by cycling
const MALE_PHOTOS   = Array.from({ length: 80 }, (_, i) => MALE_PHOTOS_BASE[i % MALE_PHOTOS_BASE.length]);
const FEMALE_PHOTOS = Array.from({ length: 80 }, (_, i) => FEMALE_PHOTOS_BASE[i % FEMALE_PHOTOS_BASE.length]);

function getPhoto(imageIndex) {
  if (imageIndex < 80) return MALE_PHOTOS[imageIndex % 80];
  return FEMALE_PHOTOS[(imageIndex - 80) % 80];
}

// ── Monthly pricing $25–$45 ────────────────────────────────────────────────

function monthlyPrice(seed) {
  // Deterministic value between 25 and 45
  return 25 + (seed % 21);
}

// ── Bios by category ───────────────────────────────────────────────────────

const BIOS = {
  "weight-loss": [
    "Helping clients shed fat for good — no crash diets, just sustainable habits built around real life.",
    "10 years transforming bodies through smart training and practical nutrition. I meet you where you are.",
    "Former yo-yo dieter turned fat-loss coach. I know the struggle and I know the science that actually works.",
    "Specializing in sustainable weight loss through evidence-based programming and lifestyle coaching.",
    "My clients lose weight they keep off. Realistic plans, real accountability, real results.",
    "I combine metabolic science with behavior coaching to create lasting body transformations.",
    "Certified specialist helping clients burn fat, build lean muscle, and actually enjoy the process.",
    "HIIT, nutrition strategy, and mindset work — the three pillars of every successful transformation.",
  ],
  "muscle-building": [
    "I've coached athletes from high school to the pros. Building muscle is a science — let me show you how.",
    "Strength is a skill. I teach the fundamentals that create lifelong muscle and confidence.",
    "From skinny to strong: I've been there. Now I help others pack on lean muscle the right way.",
    "Hypertrophy specialist with a no-nonsense approach. Hard work + smart programming = undeniable gains.",
    "10+ years in the iron game. I program for results and coach for longevity.",
    "Progressive overload, periodization, and precision nutrition — the formula for serious muscle growth.",
    "Powerlifting foundation meets bodybuilding volume. The best of both worlds for maximum size and strength.",
    "I build athletes. Whether you're chasing aesthetics or performance, I have the blueprint.",
  ],
};

// ── Deterministic helpers ──────────────────────────────────────────────────

function det(arr, seed) { return arr[Math.abs(seed) % arr.length]; }

function fakeHash(email) {
  return "$2b$10$" + crypto.createHash("sha256").update(email).digest("hex").slice(0, 53);
}

// ── Main ───────────────────────────────────────────────────────────────────

async function main() {
  await mongoose.connect(MONGO_URI);
  console.log("✅ Connected to MongoDB");

  // 1. Remove existing placeholders
  const placeholderUsers = await User.find({ email: /p2pfittech\.placeholder/ }).select("_id").lean();
  const placeholderIds   = placeholderUsers.map(u => u._id);
  const trDel = await Trainer.deleteMany({ userId: { $in: placeholderIds } });
  const usDel = await User.deleteMany({ email: /p2pfittech\.placeholder/ });
  console.log(`🗑  Cleared ${trDel.deletedCount} old placeholder trainers`);

  // 2. Re-pin existing trainers
  const builtIns = await Trainer.find({ isBuiltIn: true }).sort({ createdAt: 1 }).lean();
  const toPin    = builtIns.length ? builtIns : await Trainer.find({}).sort({ createdAt: 1 }).limit(8).lean();
  for (let i = 0; i < toPin.length; i++) {
    await Trainer.updateOne({ _id: toPin[i]._id }, { $set: { isPinned: true, pinnedOrder: i + 1 } });
    console.log(`📌 Pinned: ${toPin[i].name} (order ${i + 1})`);
  }

  // 3. Generate 1,042 trainers (to reach 1,050 total)
  const existing  = await Trainer.countDocuments({});
  const TARGET    = 1050;
  const toCreate  = Math.max(0, TARGET - existing);
  console.log(`\n👤 Existing: ${existing} | Will create: ${toCreate}\n`);

  // 630 weight-loss (60%) + 420 muscle-building (40%)
  // gender split: alternate male/female within each category
  const BATCH = 50;
  let created = 0;

  for (let i = 0; i < toCreate; i += BATCH) {
    const batchSize = Math.min(BATCH, toCreate - i);
    const userDocs    = [];
    const trainerDocs = [];

    for (let j = 0; j < batchSize; j++) {
      const idx      = i + j;                                      // 0-based global index
      const trainerId = idx + 1;                                   // 1-based id for instagram

      // Category split: first 630 = weight-loss, rest = muscle-building
      const category = idx < 630 ? "weight-loss" : "muscle-building";

      // Gender: alternate (even = male, odd = female)
      const gender    = idx % 2 === 0 ? "male" : "female";
      const firstName = gender === "male"
        ? det(MALE_FIRST,   idx * 3 + 7)
        : det(FEMALE_FIRST, idx * 3 + 7);
      const lastName  = det(LAST_NAMES, idx * 5 + 13);
      const name      = `${firstName} ${lastName}`;

      // imageIndex: male uses 0-79, female uses 80-159, cycling
      const imageIndex = gender === "male"
        ? (idx % 80)
        : 80 + (idx % 80);

      const photo     = getPhoto(imageIndex);
      const cert      = det(CERTS, idx * 2 + 3);
      const specialty = category === "weight-loss"
        ? det(WEIGHT_LOSS_SPECIALTIES,    idx)
        : det(MUSCLE_BUILDING_SPECIALTIES, idx);
      const bio       = det(BIOS[category], idx);
      const instagram = instagramHandle(firstName, lastName, trainerId);

      // Years experience 5-15, deterministic
      const yearsExperience = 5 + (idx % 11);
      const tier = yearsExperience >= 8 ? "Elite" : yearsExperience >= 4 ? "Certified" : "New";

      // Rating 4.6–5.0
      const rating = parseFloat((4.6 + ((idx * 7) % 5) * 0.1).toFixed(1));

      // Clients 150–550
      const clients = 150 + (idx * 17 % 401);

      const monthlyPriceVal = monthlyPrice(idx);
      const startingPrice = monthlyPriceVal;

      const email = `trainer.${firstName.toLowerCase()}.${lastName.toLowerCase()}.${idx}@p2pfittech.placeholder`;

      const userId = new mongoose.Types.ObjectId();

      userDocs.push({
        _id: userId,
        firstName, lastName, email,
        password: fakeHash(email),
        role: "trainer",
        profilePicture: photo,
      });

      trainerDocs.push({
        userId,
        name, bio,
        profileImage: photo,
        certifications: [cert],
        specialty,
        category,
        trainingStyleTags: [specialty.split(" ")[0], tier, gender === "male" ? "Male Coach" : "Female Coach"],
        instagram,
        yearsExperience,
        rating,
        clients,
        gender,
        imageIndex,
        subscriptionPrice: { free: false, paid: startingPrice, premium: startingPrice + 10 },
        systemPrompt: `You are ${name}, a certified ${specialty} coach (${cert}). ${bio}`,
        isActive: true,
        isVerified: false,
        isPinned: false,
        pinnedOrder: 9999,
        subscriberCount: clients,
      });
    }

    try { await User.insertMany(userDocs,    { ordered: false }); } catch (_) {}
    try {
      await Trainer.insertMany(trainerDocs, { ordered: false });
      created += batchSize;
    } catch (e) {
      console.warn(`Batch ${i}-${i + batchSize} partial:`, e.message?.slice(0, 60));
    }

    if (i % 200 === 0) process.stdout.write(`\r  ✍️  ${created}/${toCreate} created...`);
  }

  console.log(`\n\n🎉 Done! Created ${created} trainers.`);

  const total  = await Trainer.countDocuments({});
  const pinned = await Trainer.countDocuments({ isPinned: true });
  const wl     = await Trainer.countDocuments({ category: "weight-loss" });
  const mb     = await Trainer.countDocuments({ category: "muscle-building" });
  console.log(`📊 Total: ${total} | Pinned: ${pinned} | Weight-Loss: ${wl} | Muscle-Building: ${mb}`);

  await mongoose.disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
