/**
 * seedLegalContent.ts
 * Upserts Privacy Policy, Terms of Service, and About content into MongoDB.
 * Run: npx ts-node src/DB/seedLegalContent.ts
 */

import mongoose from "mongoose";
import * as dotenv from "dotenv";
dotenv.config();

import { PrivacyModel } from "../modules/settings/privacy/Privacy.model";
import { TermsModel } from "../modules/settings/Terms/Terms.model";
import { AboutModel } from "../modules/settings/About/About.model";

// ─────────────────────────────────────────────────────────────────────────────
// PRIVACY POLICY
// ─────────────────────────────────────────────────────────────────────────────
export const PRIVACY_POLICY = `
PRIVACY POLICY
Last Updated: August 17, 2026

P2P Fit Tech AI ("P2P," "we," "our," or "us") is committed to protecting your personal information and your right to privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use the P2P Fit Tech AI mobile application and related services (collectively, the "Platform").

Please read this policy carefully. If you disagree with its terms, please discontinue use of the Platform immediately.

─────────────────────────────────
1. INFORMATION WE COLLECT
─────────────────────────────────

Personal Information You Provide:
• Account registration data: name, email address, date of birth, gender, profile photo
• Health and fitness data: fitness goals, workout history, body metrics (height, weight, activity level) — provided voluntarily
• Payment information: processed securely through Apple IAP, Google Play, or RevenueCat; we do not store full card numbers
• Communications: messages between users and trainers, support requests, feedback

Information Collected Automatically:
• Device data: device type, operating system version, unique device identifiers
• Usage data: features accessed, time spent, screens viewed, crash reports
• Location data: general region (country/state) inferred from IP address — we do not collect precise GPS location
• Push notification tokens: to deliver workout reminders and trainer messages

Information From Third Parties:
• Social login providers (Google, Apple) if used to sign in — limited to name, email, and profile photo
• Payment processors: transaction confirmations and fraud signals only

─────────────────────────────────
2. HOW WE USE YOUR INFORMATION
─────────────────────────────────

We use the information we collect to:
• Create and manage your account and provide Platform services
• Match subscribers with qualified personal trainers
• Generate AI-powered workout plans and nutrition recommendations personalized to your goals
• Process payments and manage subscriptions
• Send workout reminders, trainer messages, and important account notifications
• Analyze usage patterns to improve the Platform's features and performance
• Detect, prevent, and investigate fraud, abuse, or violations of our Terms
• Comply with legal obligations and respond to lawful requests from authorities

We do not sell your personal information to third parties. Period.

─────────────────────────────────
3. HOW WE SHARE YOUR INFORMATION
─────────────────────────────────

With Your Trainer:
When you subscribe to a trainer on P2P, that trainer receives access to your profile, fitness goals, and workout history necessary to coach you effectively. Trainers are bound by our Community Guidelines and are contractually prohibited from using your information for any purpose outside of coaching you on the Platform.

With Service Providers:
We share data with trusted vendors who help us operate the Platform, including:
• Cloud hosting and storage (secure, encrypted)
• Payment processing (Apple IAP, Google Play, RevenueCat)
• Push notification delivery (Firebase)
• Video streaming (Mux)
• AI services for workout/nutrition generation
These providers are contractually required to protect your data and may only use it to perform services for us.

As Required by Law:
We may disclose your information if required to do so by law or in response to valid legal process (e.g., a subpoena, court order, or government request).

Business Transfers:
If P2P Fit Tech AI is involved in a merger, acquisition, or asset sale, your personal information may be transferred. We will notify you before your information becomes subject to a different privacy policy.

─────────────────────────────────
4. DATA RETENTION
─────────────────────────────────

We retain your personal information for as long as your account is active or as needed to provide you services. If you request account deletion, we will delete or anonymize your personal information within 30 days, except where retention is required by law (e.g., financial records for up to 7 years).

Health and fitness data you have shared may be anonymized and retained in aggregate form for analytics and AI model improvement purposes.

─────────────────────────────────
5. DATA SECURITY
─────────────────────────────────

We implement industry-standard security measures to protect your information, including:
• Encryption of data in transit (TLS 1.2+) and at rest (AES-256)
• Secure, access-controlled cloud infrastructure
• Regular security audits and vulnerability assessments
• Strict internal access controls — only authorized personnel access personal data

No method of transmission over the internet or electronic storage is 100% secure. While we strive to protect your information, we cannot guarantee absolute security.

─────────────────────────────────
6. YOUR RIGHTS AND CHOICES
─────────────────────────────────

Depending on your location, you may have the following rights:
• Access: Request a copy of the personal data we hold about you
• Correction: Request correction of inaccurate data
• Deletion: Request deletion of your account and personal data (via Settings > Delete Account & Data)
• Portability: Request your data in a portable format
• Opt-Out: Unsubscribe from marketing communications at any time

California Residents (CCPA): You have the right to know what personal information is collected, to delete it, and to opt out of any sale (we do not sell personal data).

European Residents (GDPR): Our lawful bases for processing include contractual necessity, legitimate interests, and consent. You may withdraw consent at any time.

To exercise any of these rights, contact us at: redacted-49f3b3747c5e@example.invalid

─────────────────────────────────
7. CHILDREN'S PRIVACY
─────────────────────────────────

The Platform is intended for users aged 16 and older. We do not knowingly collect personal information from children under 16. If we discover that a child under 16 has provided us personal information, we will delete it immediately. If you believe your child has provided us information without consent, contact us at redacted-49f3b3747c5e@example.invalid.

─────────────────────────────────
8. THIRD-PARTY LINKS AND SERVICES
─────────────────────────────────

The Platform may contain links to third-party websites or integrate with third-party services. We are not responsible for the privacy practices of those third parties. We encourage you to review their privacy policies.

─────────────────────────────────
9. CHANGES TO THIS POLICY
─────────────────────────────────

We may update this Privacy Policy from time to time. When we do, we will revise the "Last Updated" date above and notify you via in-app notification or email. Your continued use of the Platform after changes constitute your acceptance of the revised policy.

─────────────────────────────────
10. CONTACT US
─────────────────────────────────

If you have any questions, concerns, or requests regarding this Privacy Policy, please contact us:

P2P Fit Tech AI
Email: redacted-49f3b3747c5e@example.invalid
Website: www.p2pfitechai.com

We will respond to all privacy inquiries within 30 days.
`.trim();

// ─────────────────────────────────────────────────────────────────────────────
// TERMS OF SERVICE
// ─────────────────────────────────────────────────────────────────────────────
export const TERMS_OF_SERVICE = `
TERMS OF SERVICE
Last Updated: August 17, 2026

Welcome to P2P Fit Tech AI. By downloading, accessing, or using the P2P Fit Tech AI application and services (collectively, the "Platform"), you agree to be bound by these Terms of Service ("Terms"). If you do not agree to these Terms, do not use the Platform.

─────────────────────────────────
1. ACCEPTANCE OF TERMS
─────────────────────────────────

By creating an account or accessing the Platform, you confirm that you are at least 16 years of age, have read and understood these Terms, and agree to be legally bound by them. If you are using the Platform on behalf of a company or organization, you represent that you have authority to bind that entity.

─────────────────────────────────
2. DESCRIPTION OF SERVICE
─────────────────────────────────

P2P Fit Tech AI is a fitness technology platform that connects subscribers with professional personal trainers and provides AI-powered workout generation, nutrition planning, workout content streaming, and trainer-to-client messaging. The Platform operates as a marketplace — we facilitate the trainer-subscriber relationship but are not a party to the individual coaching agreements.

─────────────────────────────────
3. ACCOUNTS AND REGISTRATION
─────────────────────────────────

You are responsible for maintaining the confidentiality of your account credentials. You agree to: provide accurate, current, and complete information during registration; immediately notify us of any unauthorized account access; not share your account with any other person. You are responsible for all activity that occurs under your account.

We reserve the right to suspend or terminate accounts that violate these Terms, are fraudulent, or remain inactive for an extended period.

─────────────────────────────────
4. SUBSCRIPTIONS AND BILLING
─────────────────────────────────

Subscription Plans:
Certain features of the Platform require a paid subscription. Subscription prices, billing cycles, and included features are described on the Platform. Prices are subject to change with 14 days' notice.

Billing:
Subscriptions are billed in advance on a recurring basis (weekly, monthly, or as specified). By subscribing, you authorize Apple IAP, Google Play, or RevenueCat to process payment on the applicable billing date.

Free Trials:
If a free trial is offered, your payment method will be charged at the end of the trial period unless you cancel before the trial ends.

Cancellation:
You may cancel your subscription at any time through Settings > Subscription or through your Apple App Store account. Cancellation takes effect at the end of the current billing period — you retain access to paid features until then. We do not provide prorated refunds for partial billing periods.

Refunds:
All subscription charges are non-refundable except: (a) where required by applicable law, (b) in cases of technical failure directly attributable to P2P Fit Tech AI that prevented you from accessing the service for a significant portion of your billing period. Refund requests must be submitted within 14 days of the charge to redacted-49f3b3747c5e@example.invalid.

Trainer Earnings and Payouts:
Trainers on the Platform earn a percentage of subscriber revenue as described in the Trainer Agreement. Payouts are processed within 7 business days of a withdrawal request meeting the minimum threshold. P2P Fit Tech AI deducts its platform commission prior to payout. Chargebacks initiated by subscribers will result in the corresponding earnings being deducted from the trainer's available balance.

─────────────────────────────────
5. FITNESS AND MEDICAL DISCLAIMER
─────────────────────────────────

NOT MEDICAL ADVICE:
The workouts, nutrition plans, AI-generated recommendations, and all fitness content provided through the P2P Fit Tech AI Platform are for general informational and educational purposes only. Nothing on the Platform constitutes medical advice, diagnosis, or treatment. Always consult a qualified physician or healthcare professional before beginning any new exercise program, especially if you have any pre-existing medical conditions, injuries, or health concerns.

ASSUMPTION OF RISK:
Physical exercise carries inherent risks, including but not limited to muscle strain, joint injury, cardiovascular events, and in rare cases, serious injury or death. By using the Platform, you acknowledge these risks and voluntarily assume full responsibility for your own safety during all workouts and physical activities.

TRAINER CREDENTIALS:
Trainers on the Platform are independent professionals who represent their own qualifications. P2P Fit Tech AI verifies basic profile information but does not independently certify, license, or guarantee the credentials, qualifications, or advice of any trainer. You are responsible for evaluating whether a trainer is appropriate for your individual needs.

INDIVIDUAL RESULTS:
Fitness results vary significantly based on individual factors including age, genetics, consistency, diet, sleep, and overall health. No specific results are guaranteed. Testimonials and success stories reflect individual experiences and are not typical or guaranteed outcomes.

LISTEN TO YOUR BODY:
If at any point during a workout you experience chest pain, dizziness, shortness of breath, severe pain, or any other concerning symptom, stop exercising immediately and seek medical attention.

─────────────────────────────────
6. COMMUNITY GUIDELINES
─────────────────────────────────

P2P Fit Tech AI is a community built on respect, motivation, and shared goals. All users — subscribers and trainers — must adhere to the following standards:

Prohibited Conduct:
• Harassment, bullying, threats, or intimidation of any user
• Sharing or requesting personal contact information outside the Platform for circumventing Platform fees
• Posting or sharing explicit, violent, or hateful content
• Misrepresenting your identity, credentials, or qualifications
• Spamming, phishing, or distributing malware
• Using the Platform for any illegal purpose
• Creating fake reviews or ratings
• Impersonating P2P Fit Tech AI staff or other users

Trainer Standards:
Trainers must: maintain a professional and respectful tone at all times; deliver coaching commitments within a reasonable timeframe; accurately represent their credentials; not solicit payment outside the Platform.

Reporting:
If you encounter content or behavior that violates these guidelines, please report it through the in-app reporting feature or contact redacted-49f3b3747c5e@example.invalid. We investigate all reports and take appropriate action, which may include account suspension or permanent ban.

─────────────────────────────────
7. INTELLECTUAL PROPERTY
─────────────────────────────────

All content on the Platform — including the P2P Fit Tech AI name, logo, software, AI models, workout content, and training materials — is owned by or licensed to P2P Fit Tech AI and protected by applicable intellectual property laws. You may not reproduce, distribute, modify, or create derivative works without our express written permission.

User-Generated Content:
By submitting content to the Platform (profile photos, progress updates, reviews), you grant P2P Fit Tech AI a non-exclusive, royalty-free, worldwide license to use, display, and distribute that content in connection with operating and promoting the Platform.

─────────────────────────────────
8. LIMITATION OF LIABILITY
─────────────────────────────────

TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, P2P FIT TECH AI AND ITS OFFICERS, DIRECTORS, EMPLOYEES, AND AGENTS SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES — INCLUDING LOSS OF PROFITS, DATA, GOODWILL, OR PERSONAL INJURY — ARISING FROM YOUR USE OF OR INABILITY TO USE THE PLATFORM, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.

OUR TOTAL CUMULATIVE LIABILITY FOR ANY CLAIMS ARISING FROM OR RELATED TO THESE TERMS OR THE PLATFORM SHALL NOT EXCEED THE GREATER OF: (A) THE TOTAL AMOUNT YOU PAID TO US IN THE 12 MONTHS PRECEDING THE CLAIM, OR (B) $100.

─────────────────────────────────
9. INDEMNIFICATION
─────────────────────────────────

You agree to indemnify, defend, and hold harmless P2P Fit Tech AI and its affiliates from any claims, liabilities, damages, costs, and expenses (including reasonable attorneys' fees) arising from: your use of the Platform; your violation of these Terms; your violation of any third-party rights; or any physical injury or harm resulting from your participation in any workout or fitness activity.

─────────────────────────────────
10. TERMINATION
─────────────────────────────────

We reserve the right to suspend or terminate your access to the Platform at any time, with or without cause, and with or without notice. Upon termination, your right to use the Platform ceases immediately. Sections that by their nature should survive termination (including Sections 5, 7, 8, 9, and 11) will survive.

─────────────────────────────────
11. GOVERNING LAW AND DISPUTES
─────────────────────────────────

These Terms are governed by applicable law, without regard to conflict of law principles. Any disputes arising from these Terms or the Platform shall first be attempted to be resolved informally by contacting us at redacted-49f3b3747c5e@example.invalid. If unresolved after 30 days, disputes shall be submitted to binding arbitration where permitted by applicable law and in accordance with the rules of the American Arbitration Association.

CLASS ACTION WAIVER: You agree that any dispute resolution will be conducted on an individual basis and not as part of a class, consolidated, or representative action.

─────────────────────────────────
12. CHANGES TO TERMS
─────────────────────────────────

We may modify these Terms at any time. We will notify you of material changes via in-app notification or email at least 14 days before the changes take effect. Your continued use of the Platform after the effective date constitutes your acceptance of the revised Terms.

─────────────────────────────────
13. CONTACT
─────────────────────────────────

Questions about these Terms? Contact us:
Email: redacted-49f3b3747c5e@example.invalid
Website: www.p2pfitechai.com
`.trim();

// ─────────────────────────────────────────────────────────────────────────────
// ABOUT
// ─────────────────────────────────────────────────────────────────────────────
const ABOUT_US = `
ABOUT P2P FIT TECH AI
Last Updated: August 17, 2026

─────────────────────────────────
OUR STORY
─────────────────────────────────

P2P Fit Tech AI was built on a simple belief: world-class personal training should be accessible to everyone — not just those who can afford a premium gym membership.

We saw a gap. Talented, certified personal trainers with proven results were limited by geography and overhead. Motivated people who wanted real coaching were stuck with generic YouTube workouts or one-size-fits-all fitness apps. We built P2P to bridge that gap.

P2P stands for Peer-to-Peer — the idea that the best fitness results come from a direct, human relationship between a trainer and their client, powered by the right technology to make it seamless, scalable, and smart.

─────────────────────────────────
WHAT WE DO
─────────────────────────────────

P2P Fit Tech AI is a fitness platform that combines the personal touch of real human coaching with the power of artificial intelligence:

Real Trainers: Browse and subscribe to certified personal trainers from around the world. Get custom workout splits, meal plans, and direct messaging with your coach — all from your phone.

AI Workout Generation: Our AI engine builds personalized workout plans based on your fitness goals, experience level, available equipment, and schedule — instantly, 24/7.

AI Coach Max: A conversational AI fitness assistant available around the clock to answer your fitness questions, guide your form, and keep you motivated between trainer check-ins.

Content Feed: A library of workout videos from professional trainers — streamed on demand so you can train anytime, anywhere.

─────────────────────────────────
OUR MISSION
─────────────────────────────────

To democratize elite fitness coaching by connecting motivated individuals with expert trainers and AI-powered tools — making personalized fitness achievable for everyone, regardless of location, schedule, or budget.

─────────────────────────────────
OUR COMMITMENT
─────────────────────────────────

Your Trust: We handle your health data with the highest level of care and never sell your personal information. Your fitness journey is private.

Trainer Quality: Every trainer on P2P is reviewed for professionalism and coaching quality. We hold our trainer community to a high standard so you get results you can see.

Continuous Improvement: We are constantly improving our AI models, platform features, and trainer tools based on real user feedback. Your experience drives our roadmap.

Safety First: We always recommend consulting a physician before starting any fitness program. Our fitness disclaimer is not fine print — it's genuine care for your wellbeing.

─────────────────────────────────
CONTACT US
─────────────────────────────────

We love hearing from our community. Whether you have a question, a suggestion, or just want to share your progress — reach out:

Email: redacted-49f3b3747c5e@example.invalid
Website: www.p2pfitechai.com

Follow us on social media for daily motivation, trainer spotlights, and feature updates.

P2P Fit Tech AI — Train Smarter. Live Better.
`.trim();

// ─────────────────────────────────────────────────────────────────────────────
// SEED
// ─────────────────────────────────────────────────────────────────────────────
async function seedLegalContent() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGO_URL;
  if (!mongoUri) throw new Error("MONGO_URI or MONGO_URL environment variable is required");

  console.log("Connecting to MongoDB…");
  await mongoose.connect(mongoUri);
  console.log("Connected ✓");

  const [privacy, terms, about] = await Promise.all([
    PrivacyModel.findOneAndUpdate(
      {},
      { description: PRIVACY_POLICY },
      { new: true, upsert: true }
    ),
    TermsModel.findOneAndUpdate(
      {},
      { description: TERMS_OF_SERVICE },
      { new: true, upsert: true }
    ),
    AboutModel.findOneAndUpdate(
      {},
      { description: ABOUT_US },
      { new: true, upsert: true }
    ),
  ]);

  console.log("✓ Privacy Policy seeded  —", privacy._id);
  console.log("✓ Terms of Service seeded —", terms._id);
  console.log("✓ About Us seeded         —", about._id);
  console.log("\nAll legal content seeded successfully.");

  await mongoose.disconnect();
}

if (require.main === module) {
  seedLegalContent().catch((err) => {
    console.error("Seeding failed:", err);
    process.exit(1);
  });
}
