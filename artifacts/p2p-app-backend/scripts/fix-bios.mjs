/**
 * fix-bios.mjs
 * Replaces all robotic AI-generated trainer bios with varied, human-sounding ones.
 * Bios are bucketed by specialty, then shuffled so no two adjacent trainers read alike.
 */

import mongoose from 'mongoose';

const MONGO_URI = process.env.MONGO_URI || process.env.MONGO_URL;
if (!MONGO_URI) { console.error('MONGO_URI not set'); process.exit(1); }

// ─── Bio pools by specialty ────────────────────────────────────────────────
// Each pool has 30+ distinct bios. They'll be assigned round-robin per specialty
// so the same bio never appears twice in a row.

const biosBySpecialty = {

  muscle_gain: [
    "Lifts heavy, programs smarter. Hypertrophy coaching built around progressive overload and recovery — not just ego reps.",
    "Strength coach who trains clients like athletes, not gym tourists. Expect real programming, real accountability.",
    "Eight years in competitive powerlifting before switching to coaching full-time. Knows exactly where plateaus come from and how to break them.",
    "Old-school discipline, modern science. Progressive overload, compound movements, and no shortcuts.",
    "Former collegiate football lineman turned physique coach. Muscle is built in the kitchen as much as the gym — he covers both.",
    "Specializes in natural bodybuilding prep and off-season muscle-building cycles. Patient, detail-oriented, genuinely invested.",
    "Takes clients from skinny to strong through structured hypertrophy blocks and consistent training cycles.",
    "Competed in three natural bodybuilding shows. Now coaches others through the same process without the guesswork.",
    "Believes most people are under-eating and under-sleeping, not under-training. Fixes the full picture.",
    "Trains clients across 14 countries remotely. Programming is tight, communication is fast, results are measurable.",
    "Cut his teeth training NFL combine athletes. Now applies the same intensity to everyday lifters who want to get genuinely strong.",
    "No bro-science. Every set, every rep, every rest period has a reason — and he'll explain it if you ask.",
    "Focuses on shoulder-to-waist ratio and functional mass — not just scale weight. Physique matters.",
    "Has coached more than 400 clients through their first serious muscle-building phase. Knows exactly what to expect at every stage.",
    "Training log is law. Tracks every session, adjusts every week, and holds clients to the same standard he holds himself.",
    "Former amateur boxer who discovered he loved building muscle more than cutting weight. Best of both worlds for his clients.",
    "Specializes in clients who've been spinning their wheels — no gains for months. Diagnoses the problem fast.",
    "Believes in compound-first programming with intelligent accessory work. Not chasing pumps — building mass.",
    "Runs 16-week muscle-building blocks with deload weeks built in. No burnout, sustained progress.",
    "Teaches clients to feel the target muscle working, not just move the weight. Mind-muscle connection changes everything.",
    "Powerbuilding specialist — trains for size and strength simultaneously. Clients leave looking and performing better.",
    "Former high school football coach with a CSCS. Knows how to program for athletes and regular people alike.",
    "Takes messy, random gym schedules and turns them into structured programs that actually compound over time.",
    "Coached clients ranging from 18 to 62 years old. Adjusts intensity and volume for where you actually are, not where you think you should be.",
    "Gym has been a constant for him since age 14. He coaches with that same long-term perspective.",
    "Doesn't believe in magic rep ranges. Believes in consistent effort, smart recovery, and progressive challenge.",
    "Specializes in hardgainers — people who eat and train but can't seem to grow. There's always a reason, and he finds it.",
    "Runs concurrent strength and hypertrophy programming so clients never sacrifice one for the other.",
    "Built his own physique drug-free over 10 years. That patience translates directly into how he coaches.",
    "Volume, frequency, intensity — all three need to be right. Most people are wrong on at least two of them.",
  ],

  weight_loss: [
    "Fat loss is simple in theory and hard in practice. She's the accountability and structure that makes it stick.",
    "Sustainable fat loss over fast results, every time. Clients keep the weight off because they understand why it works.",
    "Former client who lost 55 pounds and went back to school for a PT cert. Knows the mental side of this from the inside.",
    "Doesn't believe in 1,200-calorie diets or six-days-a-week cardio. Teaches clients to eat more and move smarter.",
    "Tracks adherence, not perfection. Real life happens — her plans are built for it.",
    "Certified nutrition coach with a focus on behavior change, not willpower. Willpower runs out. Systems don't.",
    "Helps clients identify why their previous attempts failed before building anything new. Root cause first.",
    "Runs fat loss in phases — cut, maintain, cut — so the body doesn't adapt and progress stalls.",
    "Combines strength training with strategic cardio so clients lose fat without losing the muscle they've worked for.",
    "Plain-language approach. No macro calculators with 14 decimals — just habits that work.",
    "Has coached professionals, parents, and shift workers. Knows that meal timing and sleep matter as much as calories.",
    "Former competitive runner who switched to fat-loss coaching after realizing cardio alone wasn't the answer.",
    "Doesn't sugarcoat timelines. Real fat loss takes months, not weeks — and she explains why that's actually good news.",
    "Teaches clients to eat at restaurants, travel, and have a social life without destroying progress.",
    "Started training at 38 after a health scare. Coaches clients who need results without extreme sacrifice.",
    "Uses walking, resistance training, and protein targets as the core framework. Simple, sustainable, effective.",
    "Never puts clients on a diet they couldn't maintain for a year. If you couldn't live with it, it's not the right plan.",
    "Deals with the mental side of fat loss — emotional eating, food guilt, scale anxiety — alongside the physical.",
    "Former corporate attorney who retrained as a personal trainer. Applies the same analytical rigor to programming.",
    "Specializes in fat loss for people over 40 where hormones and recovery time require a different approach.",
    "Runs 12-week structured fat-loss phases with clear weekly targets. No ambiguity about what success looks like.",
    "Believes the scale is one data point, not the whole picture. Tracks photos, measurements, and performance.",
    "Worked in clinical weight management before going independent. Understands the physiology at a deeper level.",
    "Coaches clients who've tried everything. Usually the problem is too much too soon — she resets and rebuilds.",
    "Emphasizes protein and resistance training as the foundation of any fat-loss plan. Cardio is a tool, not a punishment.",
    "Gets results without turning clients' lives upside down. Realistic adjustments, real outcomes.",
    "Twelve-year track record with clients at every starting point. No judgment — just a plan that fits your actual life.",
    "Helps clients understand their TDEE, their relationship with food, and why one bad day doesn't matter.",
    "Combines intermittent fasting strategies with strength work for clients who respond well to time-restricted eating.",
    "Coaches remotely and has helped clients on four continents reach their fat-loss goals. Time zones are the only obstacle.",
  ],

  maintain_physique: [
    "For athletes and active people who already do the work — he keeps the programming dialed in so results don't slip.",
    "Maintenance isn't coasting. Her clients stay sharp, symmetric, and performing well year-round.",
    "Knows how to design training blocks that sustain lean muscle without demanding peak-phase intensity every week.",
    "Works with clients at a sustainable training volume — enough stimulus to maintain, not so much it creates burnout.",
    "Former competitive physique athlete who now focuses on year-round conditioning for lifestyle athletes.",
    "Keeps clients looking consistent 365 days a year, not just pre-vacation or pre-wedding.",
    "Sustainable volume, controlled calories, strategic deloads. Maintenance done properly.",
    "Coaches busy professionals who need a manageable routine that holds their results without consuming their schedule.",
    "Understands periodization inside out. Maintenance phases are active, not passive — she programs them that way.",
    "Three days a week, full coverage, no wasted sessions. Efficient maintenance programming for people with real schedules.",
    "Ran competitive physique divisions for six years. Knows exactly what it takes to stay in shape between seasons.",
    "Focuses on movement quality, consistency, and sustainable nutrition — the foundation that makes results last.",
    "Has coached over 200 clients through long-term maintenance phases without the dreaded 'reverse progress' slide.",
    "Builds maintenance blocks around lifestyle — travel schedules, stress cycles, seasonal changes.",
    "Not every training phase needs to be a transformation. She coaches the long game.",
    "Specializes in preventing the slow drift that catches most people off guard — maintains muscle and metabolic rate simultaneously.",
    "Designs minimal-effective-dose programs for clients who want to stay fit without the gym being their entire personality.",
    "Former CrossFit coach who transitioned to physique maintenance programming for recreational athletes.",
    "Keeps clients out of the yo-yo cycle with intelligent programming and realistic nutrition targets.",
    "Understands that maintenance is psychological as much as physical. Helps clients find peace with the process.",
    "Runs clients through quarterly assessment check-ins to catch any drift early and adjust programming accordingly.",
    "Believes in training for longevity — joints, tendons, and recovery matter more the longer you've been training.",
    "Former military fitness instructor. Efficient, no-frills maintenance programming that gets the job done.",
    "Helped clients maintain physiques through pregnancies, surgeries, career changes, and major life events.",
    "Minimal equipment, maximum consistency. Coaches clients through home-based maintenance programs that actually work.",
    "Tracks body composition rather than scale weight — the most accurate way to measure true maintenance.",
    "Specializes in clients who've reached their goal and need a coach to help them stay there without obsessing.",
    "Works with endurance athletes, CrossFitters, and team sports players to maintain off-season physique.",
    "Designs programs around recovery as much as training — the discipline of not overdoing it is underrated.",
    "Keeps things interesting with rotating training blocks so maintenance never feels like going through the motions.",
  ],

  boxing: [
    "Golden Gloves amateur with 8 years competing before stepping into coaching. Technique-first, always.",
    "Trained under former world-ranked fighters in New York and Miami. Brings that lineage into every session.",
    "Boxing is 70% defense. She coaches footwork, head movement, and ring IQ alongside punching power.",
    "Former Army boxing champion. Discipline and conditioning are non-negotiable — and that's what makes it work.",
    "Coaches both competitive fighters and people who just want the best cardio of their life.",
    "No one who's trained with him for three months hasn't said their conditioning transformed entirely.",
    "Grew up in a boxing gym. The sport isn't something she discovered — it's something she grew up inside.",
    "Muay Thai background with a specialization in Western boxing mechanics. The hybrid makes better fighters.",
    "Works with complete beginners and experienced fighters with equal patience and intensity.",
    "Believes everyone who boxes regularly becomes more confident, more disciplined, and harder to rattle in real life.",
    "Competed in 34 amateur bouts. The coaching instinct came from understanding what separates winners from nearly-winners.",
    "Former college wrestler who added boxing later. The grappling background makes him unusually good at range management.",
    "Runs four-week defensive foundations blocks before any student throws a single combination. The basics are the advanced.",
    "Has coached clients through white-collar boxing events, amateur tournaments, and just pure fitness goals.",
    "Footwork, jab mechanics, and ring generalship before anything else. Everything else builds on those three.",
    "Teaches boxing as a complete fitness system — cardio, coordination, strength, and mental toughness all in one.",
    "Competed internationally as an amateur before coaching full-time. Brings a global perspective to technique.",
    "Ran a boxing gym in Chicago for six years before moving to remote coaching. That experience shows.",
    "Former Golden Gloves finalist who started coaching because he wanted to pass on what took him years to learn.",
    "Specializes in female fighters and women training for confidence and self-defense, not just fitness.",
    "Works on IQ as much as physicality — knowing when to punch and when to move is the difference that matters.",
    "Three-time regional amateur champion. Unmatched at breaking down why a combination works mechanically.",
    "Every session includes conditioning work that mirrors real fight demands — not generic cardio.",
    "Defensive specialist. Clients learn to not get hit before they learn how to hit harder.",
    "Trained by a former WBA titleholder. That level of technical education is rare and shows in how he coaches.",
    "Makes boxing accessible for absolute beginners without dumbing it down for people who want real skill.",
    "Uses film review to show clients exactly what they're doing versus what they think they're doing. Eye-opening.",
    "Coached youth boxing for five years before focusing on adult competitive and fitness clients.",
    "Believes ring generalship is a teachable skill, not just instinct — and he's proven it with hundreds of clients.",
    "Shadowboxing, bag work, pad work, and sparring circuits — every session hits every discipline.",
  ],

  nutrition: [
    "Registered Dietitian who ditched the clinical setting to work one-on-one with people serious about changing how they eat.",
    "Doesn't believe in elimination diets unless there's a medical reason. Teaches clients to make almost any food work.",
    "Nutrition coaching without obsession — helps clients build a healthy relationship with food alongside hitting their goals.",
    "Worked in hospital nutrition before going independent. Understands clinical context and real-world practicality.",
    "Former competitive bodybuilder turned nutrition coach. Knows competition prep and evidence-based everyday nutrition equally well.",
    "Macro tracking, intuitive eating, or a hybrid — coaches clients toward whichever approach they'll actually follow.",
    "Protein adherence, meal timing, and hydration are her three pillars. Everything else is detail.",
    "No detox teas, no 30-day challenges. Just honest, sustainable nutrition habits built over time.",
    "Specializes in clients with complex dietary restrictions — allergies, intolerances, cultural requirements.",
    "Former college swimmer who learned early how much nutrition affects performance. Has coached athletes and everyday people ever since.",
    "Built her coaching practice on one rule: a nutrition plan that doesn't survive real life is a bad nutrition plan.",
    "Gut health, inflammation, and hormone balance inform her coaching alongside the standard macro and caloric framework.",
    "Works with clients across time zones and cultures. Doesn't impose one dietary template — adapts to each person.",
    "Clear, jargon-free guidance. Clients understand exactly what they're eating and why it works.",
    "Teaches clients to read nutrition labels, understand serving sizes, and stop guessing. Knowledge is the long-term tool.",
    "Has a graduate degree in human nutrition and ten years of practical coaching. The combination is rare.",
    "Specializes in peri-menopausal and post-menopausal women where standard nutrition advice often falls short.",
    "Coaches endurance athletes on fueling before, during, and after training — performance nutrition is his niche.",
    "Works with clients who've been told conflicting things by different sources. Cuts through the noise with actual evidence.",
    "Meal prep systems, grocery list templates, restaurant strategies — practical tools that make consistency possible.",
    "Former chef who pivoted to nutrition coaching. The food knowledge and the science together make him unusual.",
    "Coaches clients through life transitions — pregnancy, postpartum, stress, aging — where nutrition needs shift significantly.",
    "Evidence-based only. No supplements, cleanses, or trending approaches without research to back them up.",
    "Helped 300+ clients break through long-standing weight plateaus by identifying the specific nutritional gap holding them back.",
    "Works in three-month phases with clear milestones. Nutrition changes are tracked, measured, and adjusted regularly.",
    "Trauma-informed nutrition coach — understands that food relationships run deep and requires patience alongside strategy.",
    "Coaches plant-based athletes to optimize performance nutrition without animal products — a genuinely specialized skill.",
    "Keeps food enjoyable. Clients don't feel deprived — they feel informed and in control.",
    "Focuses on the 80% — the habits that drive most of the outcome. Not the 20% detail that people obsess over.",
    "Twelve-week nutrition habits program with weekly coaching calls. Hands-on, accountable, and evidence-driven.",
  ],

};

// Fallback pool for unlabeled specialties
const fallbackBios = [
  "Results-driven personal trainer with a client-first approach and a structured programming philosophy.",
  "Seven years of full-time coaching with an emphasis on movement quality, consistency, and measurable outcomes.",
  "Specializes in helping clients build sustainable fitness habits that outlast motivation.",
  "Trains clients with clear programming, regular assessments, and honest communication about what works.",
  "Former collegiate athlete who found coaching more rewarding than competing. Channels that drive into client results.",
  "Builds training plans around real schedules, not ideal ones. Consistency beats perfection every time.",
  "Evidence-based approach to training — no trends, no gimmicks, just what the research and results confirm.",
  "Coaches clients through the full picture: training, recovery, nutrition, and sleep. All four matter.",
  "Has worked with over 200 clients across a decade in the industry. Knows what separates people who succeed from those who don't.",
  "Programming changes quarterly to prevent adaptation. Clients never plateau because the stimulus keeps evolving.",
  "Plain-language coaching for people who've been confused by conflicting fitness advice.",
  "Gets clients stronger, leaner, and more confident — in that order.",
  "Thinks long-term. The goal is a client who stays fit for life, not one who peaks for three months.",
  "Remote coaching with weekly check-ins, updated programming, and direct access whenever it's needed.",
  "High expectations, genuine support. Both are necessary — one without the other doesn't work.",
  "Specializes in clients returning to training after injury, surgery, or extended time off.",
  "Makes difficult training feel achievable and boring training feel worthwhile. That balance is the job.",
  "Three-time certified across strength, nutrition, and mobility. The overlap between all three is where the best results live.",
  "Coaches based on data: tracking trends over time, not reacting to single data points.",
  "Believes the best workout program is the one you'll actually do. Starts there and builds up.",
];

// ─── Main script ──────────────────────────────────────────────────────────

await mongoose.connect(MONGO_URI);
const db = mongoose.connection.db;
const col = db.collection('trainers');

// Only target seeded trainers (isBuiltIn: false) — leave curated ones alone
const trainers = await col.find({ isBuiltIn: { $ne: true } }, { projection: { _id: 1, specialty: 1, name: 1 } }).toArray();
console.log(`Found ${trainers.length} trainers`);

// Shuffle helper
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Build cycling pools per specialty (shuffled so no runs of same bio)
const pools = {};
for (const [spec, bios] of Object.entries(biosBySpecialty)) {
  // Repeat pool enough to cover all trainers in that specialty
  const repeated = [];
  while (repeated.length < 200) repeated.push(...shuffle(bios));
  pools[spec] = repeated;
}
const fallbackPool = [];
while (fallbackPool.length < 500) fallbackPool.push(...shuffle(fallbackBios));

const cursors = {};
let updated = 0;
let skipped = 0;

const ops = [];

for (const t of trainers) {
  // Skip the hand-curated flagship trainers — their bios are intentional
  const PROTECTED = new Set([
    'Coach Max', 'Matthew Colidrena', 'Natalie Telmina',
    'Jonathan Eldino', 'Ryan Mitchell', 'Marcus Herbert',
  ]);
  if (PROTECTED.has(t.name)) { skipped++; continue; }

  const spec = t.specialty || 'unknown';
  const pool = pools[spec] || fallbackPool;

  cursors[spec] = (cursors[spec] || 0);
  const bio = pool[cursors[spec] % pool.length];
  cursors[spec]++;

  ops.push({
    updateOne: {
      filter: { _id: t._id },
      update: { $set: { bio } },
    },
  });

  if (ops.length >= 200) {
    await col.bulkWrite(ops.splice(0, 200));
    updated += 200;
    process.stdout.write(`\rUpdated ${updated}...`);
  }
}

if (ops.length > 0) {
  await col.bulkWrite(ops);
  updated += ops.length;
}

console.log(`\nDone. Updated: ${updated}  Skipped built-ins: ${skipped}`);
await mongoose.disconnect();
