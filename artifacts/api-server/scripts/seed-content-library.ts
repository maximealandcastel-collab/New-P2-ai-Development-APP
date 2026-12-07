import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env["DATABASE_URL"],
  ssl: false,
});

// Portal base path for posters
const BASE = "/p2p-portal/posters";

const items = [

  // ═══════════════════════════════════════════════════════
  // FITNESS VERTICAL — enterprise_high
  // ═══════════════════════════════════════════════════════

  {
    title: "Cold #1 — Stop Managing. Start Coaching. [Enterprise Strength]",
    category: "cold",
    content_type: "email",
    segment: "enterprise_high",
    headline: "Stop Managing. Start Coaching.",
    subheadline: "P2P FitTech AI replaces 3–5 operational roles on day one.",
    body: `Subject: {{first_name}}, your gym is losing hours every day to admin

Hi {{first_name}},

You didn't get into fitness to manage spreadsheets.

Right now, {{gym_name}} is likely burning 3–5 hours a day on manual programming, scattered scheduling, and client follow-ups that fall through the cracks.

P2P FitTech AI changes that — starting this week.

What you get on day one:
→ AI-generated workout programs for every client in under 60 seconds
→ Automated scheduling that eliminates no-shows and double-bookings
→ Real-time progress dashboards for trainers and clients
→ Digital AI trainer personas — 30+ coaching styles, available 24/7

This isn't software. This is a full AI infrastructure that runs your operations while your team focuses on what matters: coaching.

$77.77/month. No contracts. Cancel anytime.

Your competitors in {{city}} are already evaluating this.

Every week you wait is a week your retention numbers drift.

— The P2P FitTech AI Team
p2pfitechai.com

---
P2P FitTech AI | Unsubscribe | Privacy Policy`,
    cta_text: "Book Enterprise Demo →",
    cta_url: "https://p2pfitechai.com/demo",
    image_url: `${BASE}/fitness-enterprise-strength.jpeg`,
    psychological_hook: "authority",
    tags: ["gym-owner", "cold", "enterprise", "fitness", "authority"],
    status: "active",
  },

  {
    title: "Cold #2 — Unlock New Revenue Streams [Trainers]",
    category: "cold",
    content_type: "email",
    segment: "enterprise_high",
    headline: "Unlock New Revenue Streams. Scalable for Trainers.",
    subheadline: "Connect with referral-ready medical facilities. Grow faster.",
    body: `Subject: {{first_name}}, there's a revenue stream {{gym_name}} hasn't tapped yet

Hi {{first_name}},

Most gym owners in {{city}} are leaving 30–40% of potential revenue on the table — not because their trainers aren't good, but because their systems can't scale.

P2P FitTech AI solves this in three ways:

1. AI Digital Trainers — Clone your best coaches into always-on AI personas that handle client programming, check-ins, and follow-ups 24/7.

2. Medical Facility Referrals — We connect your gym to local rehab and medical networks, creating a new referral pipeline that most fitness studios have never accessed.

3. Revenue Intelligence — Our dashboard shows exactly which clients are at-risk of churning, which ones are ready to upgrade, and when to reach out.

Facilities using P2P FitTech AI see an average revenue increase of 28% within 90 days.

This is not theory. This is infrastructure.

$77.77/month. You are either early or late. There is no middle position.

— The P2P FitTech AI Team

---
P2P FitTech AI | Unsubscribe | Privacy Policy`,
    cta_text: "See Revenue Potential →",
    cta_url: "https://p2pfitechai.com/demo",
    image_url: `${BASE}/fitness-unlock-revenue.jpeg`,
    psychological_hook: "social_proof",
    tags: ["gym-owner", "cold", "revenue", "fitness", "social-proof"],
    status: "active",
  },

  {
    title: "Cold #3 — Maximize Profit. Minimize Overhead. [ROI Poster]",
    category: "cold",
    content_type: "email",
    segment: "enterprise_high",
    headline: "Maximize Profit. Minimize Overhead.",
    subheadline: "Gyms using P2P FitTech AI save up to $470K annually in operational costs.",
    body: `Subject: {{first_name}}, here's the ROI math for {{gym_name}}

Hi {{first_name}},

Let me cut straight to the numbers.

The average gym with 200+ active clients spends:
• 3.5 hrs/day on manual scheduling → $18,200/yr in staff time
• 2 hrs/day on programming → $10,400/yr in trainer overhead
• 15% monthly churn from poor follow-up → $30,000+/yr in lost revenue

Total avoidable cost: $58,000+ per year.

P2P FitTech AI eliminates all three — for $77.77/month.

In 30 days:
✓ Automated scheduling across all trainers and classes
✓ AI-generated programs personalized per client
✓ Retention alerts before clients go quiet

The math is simple: if we save you one trainer's worth of admin time, we've already paid for ourselves 40x over.

Want to see the full ROI projection for {{gym_name}}?
I'll build one specific to your facility size in 5 minutes on a call.

— The P2P FitTech AI Team

---
P2P FitTech AI | Unsubscribe | Privacy Policy`,
    cta_text: "See Your ROI Projection →",
    cta_url: "https://p2pfitechai.com/demo",
    image_url: `${BASE}/roi-maximize-profit.jpeg`,
    psychological_hook: "loss_aversion",
    tags: ["gym-owner", "cold", "roi", "fitness", "loss-aversion"],
    status: "active",
  },

  {
    title: "Warm #1 — Training Telehealth: Live With Your PT [Athlete]",
    category: "warm",
    content_type: "email",
    segment: "enterprise_high",
    headline: "Your Trainers, Live — With Every Client. Even Remote Ones.",
    subheadline: "Training Telehealth by P2P FitTech AI. Real coaching. Zero distance.",
    body: `Subject: {{first_name}}, your clients can now train with {{gym_name}} from anywhere

Hi {{first_name}},

You reached out before about P2P FitTech AI — I wanted to follow up with something specific.

One of the fastest-growing revenue channels for fitness businesses right now is remote coaching.

Not just videos. Not just apps. Live, AI-assisted training with your actual trainers — available to any client, anywhere in the world.

Here's what that looks like on our platform:

→ Live session scheduling with real-time AI performance overlay
→ Adaptive programs that update based on client feedback after every session
→ Telehealth-grade session documentation (insurance-compatible where applicable)
→ Your trainers' coaching style, cloned into AI personas available 24/7

{{gym_name}} could be running this by next Monday.

We have 12 slots left for Q2 onboarding at the introductory $77.77/month rate.

— The P2P FitTech AI Team

---
P2P FitTech AI | Unsubscribe | Privacy Policy`,
    cta_text: "Claim Your Onboarding Slot →",
    cta_url: "https://p2pfitechai.com/demo",
    image_url: `${BASE}/fitness-telehealth-athlete.jpeg`,
    psychological_hook: "scarcity",
    tags: ["gym-owner", "warm", "telehealth", "fitness", "scarcity"],
    status: "active",
  },

  {
    title: "Warm #2 — Training Telehealth Dashboard [Technology]",
    category: "warm",
    content_type: "email",
    segment: "enterprise_high",
    headline: "One Dashboard. Every Client. Every Session.",
    subheadline: "Real-time coaching intelligence for your entire trainer team.",
    body: `Subject: {{first_name}}, a look at what {{gym_name}}'s operations could look like

Hi {{first_name}},

Following up from my last message — I wanted to show you what the daily view looks like inside P2P FitTech AI.

Your trainers get a single dashboard that shows:
• Every client's active program and progress metrics
• Live session status (in-gym and remote)
• AI-generated coaching prompts based on client history
• Retention risk scores — who's about to churn

No more chasing notes. No more "what was that client's program again?" 

Your {{gym_name}} team walks in knowing exactly who needs what today.

This is the operating system your gym should have been running on years ago.

$77.77/month. Full onboarding included. No contracts.

Worth 20 minutes of your time?

— The P2P FitTech AI Team

---
P2P FitTech AI | Unsubscribe | Privacy Policy`,
    cta_text: "Book a 20-Min Demo →",
    cta_url: "https://p2pfitechai.com/demo",
    image_url: `${BASE}/fitness-telehealth-dashboard.jpeg`,
    psychological_hook: "future_pacing",
    tags: ["gym-owner", "warm", "dashboard", "fitness", "future-pacing"],
    status: "active",
  },

  {
    title: "Warm #3 — Group Class Automation [Group Fitness]",
    category: "warm",
    content_type: "email",
    segment: "enterprise_high",
    headline: "Group Classes Are Your Highest-Margin Product. Are You Maximizing Them?",
    subheadline: "AI-powered class programming, attendance automation, and retention loops.",
    body: `Subject: {{first_name}}, group classes at {{gym_name}} are probably under-monetized

Hi {{first_name}},

Group fitness is the highest-margin offering in your gym — but most facilities are leaving 40% of that revenue on the table.

Here's why: manual programming, no personalization, and zero follow-up between classes.

P2P FitTech AI fixes all three:

✓ AI generates class programs based on attendance data and member goals
✓ Automated post-class messages that drive rebooking (avg 31% higher rebooking rate)
✓ Per-member performance tracking even in group settings
✓ Instructor coaching prompts so every class delivers consistently

Facilities that automate their group programming report 22% higher class retention within 60 days.

This is the difference between a group class that fills up once and one that sells out every week.

Want me to walk you through how this would work at {{gym_name}}?

— The P2P FitTech AI Team

---
P2P FitTech AI | Unsubscribe | Privacy Policy`,
    cta_text: "Show Me How It Works →",
    cta_url: "https://p2pfitechai.com/demo",
    image_url: `${BASE}/fitness-group-class.jpeg`,
    psychological_hook: "loss_aversion",
    tags: ["gym-owner", "warm", "group-fitness", "fitness", "loss-aversion"],
    status: "active",
  },

  {
    title: "Warm #4 — The Future of Fitness Is Here [Identity]",
    category: "warm",
    content_type: "email",
    segment: "enterprise_high",
    headline: "The Gym Owners Who Win the Next 5 Years Are Already Moving.",
    subheadline: "The future of fitness isn't more trainers. It's smarter systems.",
    body: `Subject: {{first_name}}, the gap between AI-powered gyms and manual gyms is widening

Hi {{first_name}},

In 2019, the gyms with the best trainers won.
In 2025, the gyms with the best systems win.

The operators building on AI infrastructure right now are the ones who'll dominate the next cycle — more clients, lower overhead, better retention.

The ones who wait will spend the next 3 years trying to catch up.

P2P FitTech AI is the infrastructure layer:
→ AI coach personas built from your best trainers' styles
→ Automated client journeys from signup to long-term retention
→ Revenue attribution so you know exactly what's driving growth

You don't need to be the biggest gym in {{city}}.
You just need to be the smartest one.

$77.77/month to start building that advantage.

— The P2P FitTech AI Team

---
P2P FitTech AI | Unsubscribe | Privacy Policy`,
    cta_text: "Start Building the Advantage →",
    cta_url: "https://p2pfitechai.com/demo",
    image_url: `${BASE}/fitness-future-of-fitness.jpeg`,
    psychological_hook: "identity",
    tags: ["gym-owner", "warm", "identity", "fitness", "future"],
    status: "active",
  },

  {
    title: "Hot #1 — Claim Enterprise Access $77.77 [Cutting Phase]",
    category: "hot",
    content_type: "email",
    segment: "enterprise_high",
    headline: "You're in Consideration Mode. It's Time to Make a Move.",
    subheadline: "Only 12 enterprise onboarding slots left at $77.77/month.",
    body: `Subject: {{first_name}}, {{gym_name}}'s onboarding slot expires Friday

Hi {{first_name}},

You've seen what P2P FitTech AI does. You've read through the platform.

The only question now is: does {{gym_name}} move first, or does your competitor in {{city}}?

Here's what's on the table if you confirm this week:

✓ Dedicated onboarding call with your implementation team
✓ AI trainer personas built from your existing staff (within 48 hours)
✓ Full platform access: scheduling, programming, analytics, retention engine
✓ Custom ROI projection document for {{gym_name}}
✓ 30-day performance check-in guarantee

Price: $77.77/month. Was $99.99. Rate ends when our current Q2 cohort fills.

We have 12 spots left.

This isn't a sales tactic. We cap onboarding intentionally to ensure every facility gets white-glove setup. When it's gone, it's gone.

Click below to confirm your slot before Friday.

— The P2P FitTech AI Team

---
P2P FitTech AI | Unsubscribe | Privacy Policy`,
    cta_text: "Claim My Spot — $77.77/MO →",
    cta_url: "https://p2pfitechai.com/checkout",
    image_url: `${BASE}/fitness-cutting-phase.jpeg`,
    psychological_hook: "scarcity",
    tags: ["gym-owner", "hot", "scarcity", "close", "fitness"],
    status: "active",
  },

  // ═══════════════════════════════════════════════════════
  // MEDICAL / REHAB VERTICAL — enterprise_high
  // ═══════════════════════════════════════════════════════

  {
    title: "Cold #1 — Medical & Rehab for Modern Facilities [Authority]",
    category: "cold",
    content_type: "email",
    segment: "enterprise_high",
    headline: "Medical & Rehab For Modern Facilities.",
    subheadline: "HIPAA-compliant AI care infrastructure. Built for PT clinics and rehab centers.",
    body: `Subject: {{first_name}}, is {{gym_name}} still running paper-based intake?

Hi {{first_name}},

The average physical therapy clinic spends 4.2 hours per day on documentation, intake, and care plan management.

That's time your clinicians are not spending with patients.

P2P FitTech AI is the first HIPAA-compliant AI platform built specifically for PT clinics and rehabilitation facilities. Here's what it does:

→ Digital patient intake with automated MRN assignment — under 3 minutes per patient
→ AI-generated 8-week care plans based on diagnosis, injury type, and patient history
→ Progress note automation so your therapists document in seconds, not minutes
→ PT video library with 200+ condition-specific exercise protocols
→ Real-time care plan dashboards for clinicians and patients

The result: 60% less admin time. More patients per day. Better clinical outcomes.

We've helped facilities in {{city}} reclaim 15+ clinical hours per week.

$77.77/month. HIPAA-compliant from day one. No IT infrastructure required.

Worth a 20-minute demo?

— The P2P FitTech AI Team
p2pfitechai.com

---
P2P FitTech AI | Unsubscribe | Privacy Policy`,
    cta_text: "Book a HIPAA Demo →",
    cta_url: "https://p2pfitechai.com/medical-demo",
    image_url: `${BASE}/medical-modern-facilities.jpeg`,
    psychological_hook: "authority",
    tags: ["pt-clinic", "rehab", "cold", "medical", "hipaa", "authority"],
    status: "active",
  },

  {
    title: "Cold #2 — Central Recovery Monitoring Dashboards",
    category: "cold",
    content_type: "email",
    segment: "enterprise_high",
    headline: "Your Recovery Data Is Scattered. Your Patients Deserve Better.",
    subheadline: "Centralized recovery intelligence for clinical teams.",
    body: `Subject: {{first_name}}, how many patients at {{gym_name}} fell through the cracks last month?

Hi {{first_name}},

In most rehabilitation facilities, patient progress data lives in 3–4 different systems — EMR, paper notes, spreadsheets, maybe an app.

When a patient's recovery stalls, the clinical team often doesn't know until the next scheduled appointment.

That gap costs patients outcomes. It costs your facility retention.

P2P FitTech AI gives your team a single central dashboard that shows:

• Every active patient's recovery trajectory in real time
• Automated alerts when a patient's progress deviates from their care plan
• AI-generated care plan adjustments based on clinical response data
• Clinician coordination tools — no more "who last saw this patient?"

This is what central recovery monitoring should look like.

Facilities using our platform reduce patient drop-off by 34% and increase care plan completion rates to 91%.

Let me show you what it would look like for {{gym_name}}.

— The P2P FitTech AI Team

---
P2P FitTech AI | Unsubscribe | Privacy Policy`,
    cta_text: "Schedule Clinical Demo →",
    cta_url: "https://p2pfitechai.com/medical-demo",
    image_url: `${BASE}/medical-monitoring-dashboards.jpeg`,
    psychological_hook: "loss_aversion",
    tags: ["pt-clinic", "rehab", "cold", "medical", "loss-aversion", "monitoring"],
    status: "active",
  },

  {
    title: "Warm #1 — Personalized Rehab Plan [Nurse + Patient]",
    category: "warm",
    content_type: "email",
    segment: "enterprise_high",
    headline: "Personalized Rehab Plans. Generated in Seconds. Built for Each Patient.",
    subheadline: "AI care plans that your therapists can own, edit, and deploy in under 5 minutes.",
    body: `Subject: {{first_name}}, what if every patient at {{gym_name}} had a personalized care plan from day one?

Hi {{first_name}},

Following up from my last message — I wanted to get specific about what AI-generated care plans look like in practice.

Here's the current manual reality: a skilled PT spends 45–90 minutes building a care plan from scratch for each new patient — researching protocols, writing notes, formatting documentation.

With P2P FitTech AI, that same plan is generated in under 2 minutes:

✓ AI reviews the patient's diagnosis, injury history, and functional goals
✓ Generates a structured 8-week protocol with specific exercises, reps, and progressions
✓ Includes pain scale checkpoints and milestone targets
✓ Full HIPAA-compliant documentation ready to sign and file

Your therapists focus on the clinical relationship. The system handles the paperwork.

Patients get better outcomes. Your team gets their time back. Your facility gets more patients through the door.

I'd love to show you a live demo using {{gym_name}}'s patient intake workflow.

— The P2P FitTech AI Team

---
P2P FitTech AI | Unsubscribe | Privacy Policy`,
    cta_text: "See AI Care Plans in Action →",
    cta_url: "https://p2pfitechai.com/medical-demo",
    image_url: `${BASE}/medical-personalized-rehab-nurse.jpeg`,
    psychological_hook: "future_pacing",
    tags: ["pt-clinic", "rehab", "warm", "medical", "care-plans", "future-pacing"],
    status: "active",
  },

  {
    title: "Warm #2 — Physical Therapist + Patient Review [Trust]",
    category: "warm",
    content_type: "email",
    segment: "enterprise_high",
    headline: "The Tools Your Therapists Deserve. The Outcomes Your Patients Expect.",
    subheadline: "P2P FitTech AI: clinical intelligence that strengthens the therapist-patient relationship.",
    body: `Subject: {{first_name}}, technology that makes your therapists more effective — not less

Hi {{first_name}},

There's a common concern I hear from clinical directors: "We don't want AI replacing our therapists."

That's exactly the wrong frame.

P2P FitTech AI doesn't replace your therapists. It makes every appointment they have more focused, more productive, and more clinically precise.

Your therapists walk into every session with:
→ A complete patient summary on-screen (history, last session notes, current program)
→ AI-suggested adjustments based on the patient's latest progress data
→ Real-time exercise guidance tools for in-session use
→ Automated post-session documentation — no more end-of-day charting

The result: your therapists spend 80% of session time with the patient, not the computer.

Patients feel it. Outcomes reflect it. Retention follows.

{{gym_name}} can be running this within the week.

— The P2P FitTech AI Team

---
P2P FitTech AI | Unsubscribe | Privacy Policy`,
    cta_text: "Book Clinical Review →",
    cta_url: "https://p2pfitechai.com/medical-demo",
    image_url: `${BASE}/medical-pt-review-patient.jpeg`,
    psychological_hook: "identity",
    tags: ["pt-clinic", "rehab", "warm", "medical", "identity", "clinical"],
    status: "active",
  },

  {
    title: "Warm #3 — Personalized Rehab Plans Team [Social Proof]",
    category: "warm",
    content_type: "email",
    segment: "enterprise_high",
    headline: "Facilities Like Yours Are Already Running on AI. Here's What Changed.",
    subheadline: "Case study: how a 12-therapist rehab clinic reclaimed 600 hours per quarter.",
    body: `Subject: {{first_name}}, a look at what other PT clinics are doing right now

Hi {{first_name}},

I wanted to share something concrete with you.

A PT clinic similar to {{gym_name}} — 12 therapists, 3 locations — deployed P2P FitTech AI 90 days ago.

Before:
• 4+ hours/day on documentation and intake
• 18% monthly patient dropout rate
• Manual care plan creation for every new admission

After:
• Patient intake under 3 minutes per patient
• 34% reduction in dropout rate
• AI-generated care plans deployed at first appointment

Their clinical director told us: "We went from firefighting to actually running a practice."

This is repeatable. This is the system.

$77.77/month. Full HIPAA compliance. White-glove onboarding.

Can I schedule 20 minutes to show you the same workflow for {{gym_name}}?

— The P2P FitTech AI Team

---
P2P FitTech AI | Unsubscribe | Privacy Policy`,
    cta_text: "See the Case Study Demo →",
    cta_url: "https://p2pfitechai.com/medical-demo",
    image_url: `${BASE}/medical-rehab-plans-team.jpeg`,
    psychological_hook: "social_proof",
    tags: ["pt-clinic", "rehab", "warm", "medical", "social-proof", "case-study"],
    status: "active",
  },
];

async function seed() {
  console.log(`\n🔥 Seeding ${items.length} content library entries...\n`);

  let inserted = 0;
  let skipped = 0;

  for (const item of items) {
    try {
      const existing = await pool.query(
        "SELECT id FROM content_library WHERE title = $1",
        [item.title]
      );
      if (existing.rowCount && existing.rowCount > 0) {
        console.log(`  ⏭  Skipped (exists): ${item.title}`);
        skipped++;
        continue;
      }

      await pool.query(
        `INSERT INTO content_library
          (title, category, content_type, segment, headline, subheadline, body,
           cta_text, cta_url, image_url, psychological_hook, tags, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          item.title, item.category, item.content_type, item.segment,
          item.headline, item.subheadline, item.body,
          item.cta_text, item.cta_url, item.image_url,
          item.psychological_hook, item.tags, item.status,
        ]
      );
      const vertical = item.segment === "enterprise_high" && item.tags.includes("medical") ? "🏥 MEDICAL" : "💪 FITNESS";
      console.log(`  ✅ ${vertical} | ${item.category.toUpperCase()} | ${item.title}`);
      inserted++;
    } catch (e: any) {
      console.error(`  ❌ Error on "${item.title}": ${e.message}`);
    }
  }

  console.log(`\n✔ Done — ${inserted} inserted, ${skipped} skipped.\n`);
  await pool.end();
}

seed().catch(e => { console.error(e); process.exit(1); });
