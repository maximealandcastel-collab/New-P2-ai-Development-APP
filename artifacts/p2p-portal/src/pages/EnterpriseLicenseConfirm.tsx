import { useState } from "react";
import { CheckCircle2, Shield, Zap, BarChart3, Users, Brain, Calendar, Lock, Star, FileText, Building2, Dumbbell, Eye, EyeOff, KeyRound, MapPin } from "lucide-react";

interface EnterpriseLicenseConfirmProps {
  accountType: string;
  facilityName: string;
  onAccept: () => void;
}

const FITNESS_DELIVERABLES = [
  { icon: <Brain className="w-4 h-4" />, title: "AI Coach Engine", desc: "Personalized programming generated for every client automatically" },
  { icon: <BarChart3 className="w-4 h-4" />, title: "Performance Analytics", desc: "Real-time dashboards — adherence, strength gains, retention metrics" },
  { icon: <Zap className="w-4 h-4" />, title: "Live & Digital Delivery", desc: "Hybrid video coaching + on-demand digital workout library" },
  { icon: <Users className="w-4 h-4" />, title: "Multi-Trainer Access", desc: "Unlimited staff seats — trainers, front desk, and management" },
  { icon: <Calendar className="w-4 h-4" />, title: "Smart Scheduling", desc: "Automated session reminders, booking flows, and calendar sync" },
  { icon: <Star className="w-4 h-4" />, title: "Culture & Brand AI", desc: "AI-generated brand identity, tagline, and facility voice" },
  { icon: <Shield className="w-4 h-4" />, title: "Compliance & Security", desc: "SOC-2 aligned infrastructure. Data encrypted at rest and in transit" },
  { icon: <Building2 className="w-4 h-4" />, title: "Dedicated Onboarding", desc: "White-glove setup call + 30-day success check-in" },
];

const MEDICAL_DELIVERABLES = [
  { icon: <Brain className="w-4 h-4" />, title: "Clinical AI Coach", desc: "Patient-specific rehab programs generated with clinical precision" },
  { icon: <Shield className="w-4 h-4" />, title: "HIPAA-Compliant Infrastructure", desc: "End-to-end encryption, audit logs, BAA available on request" },
  { icon: <BarChart3 className="w-4 h-4" />, title: "Outcomes & ROM Tracking", desc: "Pain scores, range-of-motion, and functional progress benchmarks" },
  { icon: <FileText className="w-4 h-4" />, title: "SOAP Notes & Scheduling", desc: "AI-assisted documentation + automated appointment management" },
  { icon: <Users className="w-4 h-4" />, title: "Multi-Practitioner Access", desc: "Physios, OTs, massage therapists — all in one workspace" },
  { icon: <Zap className="w-4 h-4" />, title: "PAC Reimbursement Scoring", desc: "Automated documentation aligned with reimbursement codes" },
  { icon: <Star className="w-4 h-4" />, title: "Patient Portal Access", desc: "Branded patient-facing app with progress tracking and messaging" },
  { icon: <Building2 className="w-4 h-4" />, title: "Dedicated Onboarding", desc: "White-glove clinical setup + 30-day compliance review" },
];

const LICENSE_TEXT = `P2P FITTECH AI
Plump2Pump / Pier to Pier · A Division of HF Holdings
Partner Licensing Model — Two-Tier Gym Program

────────────────────────────────────────────────────

LICENSING TIERS

BOUTIQUE GYM — Up to 5,000 Members
$500 / month (month-to-month)
  Annual Option: $250/mo · billed $3,000/yr upfront (save 50%)
  Onboarding Fee: Waived for new partners
  Break-Even Window: 1–3 Months

FRANCHISE / LARGE GYM — 5,000 to 100,000+ Members
$2,000 / month (month-to-month)
  Annual Option: $1,000/mo · billed $12,000/yr upfront (save 50%)
  Onboarding Fee: Waived for new partners
  Break-Even Window: Month 1

────────────────────────────────────────────────────

ONBOARDING INCENTIVES

Onboarding Fee Waived + 10% First-Payment Discount

New gym partners receive the onboarding fee fully waived at sign-up, plus a 10% discount applied to the first payment. These incentives are available exclusively to first-time partners at the point of initial agreement execution and cannot be retroactively applied.

────────────────────────────────────────────────────

PAYMENT TERMS & ACCESS POLICY

Split Payment Option
Licensing fees may be paid in two installments. The 10% first-payment discount applies to installment one. If the second payment is missed, gym access will be immediately paused. A 15-day grace window is provided to make the account whole. Failure to pay within this window results in continued suspension until the outstanding balance is settled in full.

No Refunds After 48 Hours of Purchase
All sales are final after 48 hours from the date of purchase. No refunds, credits, or reversals will be issued under any circumstances once this window has passed. By completing payment, the partner acknowledges and accepts this policy.

────────────────────────────────────────────────────

BUYER'S AGREEMENT

CLAUSE 01 — Licensing Grant
Upon receipt of full payment (or first installment under the split-payment option), P2P FitTech AI grants the partner a non-exclusive, non-transferable license to deploy the P2P platform within their facility for the duration of the active agreement. License is subject to continued payment compliance.

CLAUSE 02 — Onboarding Fee Waiver & First-Payment Discount
First-time gym partners will have the standard onboarding fee waived in full. A 10% discount will be applied to the first payment made. These benefits apply at initial sign-up only and are non-repeatable.

CLAUSE 03 — Split Payment & Access Suspension Policy
Partners who elect the two-installment option acknowledge that failure to submit the second payment on or before the due date will result in immediate suspension of platform access. A 15-day grace period is granted from the missed payment date. Failure to pay within this window results in continued suspension until the account is made whole. P2P FitTech AI bears no liability for business disruptions arising from access suspension due to non-payment.

CLAUSE 04 — No Refund Policy
All sales are final after 48 hours from the date of purchase. No refunds, partial credits, reversals, or transfers will be honored after this window. The partner's completion of payment constitutes full acceptance of this no-refund policy. Exceptions will not be made regardless of circumstance.

CLAUSE 05 — Promotional Support — Good Faith, Not Obligation
P2P FitTech AI will make commercially reasonable, good-faith efforts to promote each partner gym through our platform, social media channels, and marketing materials. However, P2P FitTech AI is under no legal, contractual, or operational obligation to promote any specific partner gym and makes no guarantee regarding member participation, sign-up rates, app adoption, or engagement outcomes.

CLAUSE 06 — Acknowledgment
By completing purchase, the partner confirms they have read, understood, and agreed to all terms outlined in this Agreement — including payment terms, access suspension policy, the 48-hour no-refund window, and the promotional disclaimer. This Agreement is binding upon execution of payment.

────────────────────────────────────────────────────
P2P FITTECH AI · Plump2Pump / Pier to Pier · A Division of HF Holdings
For inquiries contact your P2P Enterprise Representative`;

export default function EnterpriseLicenseConfirm({ accountType, facilityName, onAccept }: EnterpriseLicenseConfirmProps) {
  const isMedical = accountType === "MEDICAL_REHAB_MODE";
  const deliverables = isMedical ? MEDICAL_DELIVERABLES : FITNESS_DELIVERABLES;
  const [agreed, setAgreed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [step, setStep] = useState<"receipt" | "license" | "account">("receipt");
  const [confirmId] = useState(() => `P2P-GYM-${Math.random().toString(36).substring(2, 8).toUpperCase()}`);
  const [gymName, setGymName] = useState(facilityName || "");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [acctError, setAcctError] = useState("");
  const [saving, setSaving] = useState(false);

  if (step === "receipt") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-5" style={{ background: "#0a0a0a" }}>
        <div className="w-full max-w-md">
          <div
            className="rounded-3xl overflow-hidden"
            style={{ background: "#111111", border: "1px solid rgba(255,107,26,0.18)", boxShadow: "0 32px 80px rgba(0,0,0,0.6), 0 0 80px rgba(255,107,26,0.08)" }}
          >
            {/* Header */}
            <div className="px-6 pt-6 pb-5 flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="text-[#ff6b1a] text-[10px] font-black tracking-[0.2em] uppercase mb-2">Purchase Receipt</div>
                <h1 className="text-white font-black text-[22px] leading-tight">Gym membership confirmed</h1>
                <p className="text-gray-400 text-sm mt-1.5">Your P2P FitTech AI portal is <span className="text-white font-semibold">now active</span></p>
              </div>
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: "#ff6b1a" }}>
                <CheckCircle2 className="w-6 h-6 text-white" strokeWidth={2.5} />
              </div>
            </div>

            {/* Divider */}
            <div className="h-px mx-6" style={{ background: "rgba(255,255,255,0.06)" }} />

            {/* Two-column body */}
            <div className="grid grid-cols-2 gap-5 p-6">
              {/* Left: Order Summary */}
              <div>
                <div className="text-[10px] font-black tracking-[0.18em] text-gray-500 uppercase mb-4">Order Summary</div>
                <div className="space-y-3.5">
                  <div>
                    <div className="text-gray-500 text-[11px] mb-0.5">Plan</div>
                    <div className="text-white font-black text-sm">Enterprise Portal</div>
                  </div>
                  {facilityName ? (
                    <div>
                      <div className="text-gray-500 text-[11px] mb-0.5">Gym location</div>
                      <div className="text-white font-black text-sm">{facilityName}</div>
                    </div>
                  ) : null}
                  <div>
                    <div className="text-gray-500 text-[11px] mb-0.5">Access period</div>
                    <div className="text-white font-black text-sm">2-Week Demo</div>
                  </div>
                  <div className="flex items-center gap-2 pt-0.5">
                    <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                    <span className="text-green-400 font-black text-sm">Active</span>
                  </div>
                </div>

                {/* Confirmation ID */}
                <div className="mt-5 rounded-xl px-3.5 py-3" style={{ background: "rgba(255,107,26,0.08)", border: "1px solid rgba(255,107,26,0.22)" }}>
                  <div className="text-gray-500 text-[10px] font-bold mb-1">Confirmation ID</div>
                  <div className="text-[#ff6b1a] font-black text-xs tracking-widest">{confirmId}</div>
                </div>
              </div>

              {/* Right: Gym in P2P */}
              <div>
                <div className="text-[10px] font-black tracking-[0.18em] text-gray-500 uppercase mb-4">Your Gym in P2P</div>
                <div
                  className="rounded-2xl overflow-hidden"
                  style={{ border: "2px solid rgba(255,107,26,0.4)", boxShadow: "0 0 24px rgba(255,107,26,0.15)" }}
                >
                  <img
                    src={`${import.meta.env.BASE_URL}gym-select-screenshot.png`}
                    alt="Your gym listed in the P2P app"
                    className="w-full block"
                  />
                </div>
                <p className="text-gray-500 text-[11px] mt-3 leading-relaxed">
                  <span className="inline-block w-1.5 h-1.5 rounded-full mr-1.5 mb-0.5 align-middle" style={{ background: "#ff6b1a" }} />
                  Your gym is now listed and discoverable in the P2P app. Members can find, join, and access their AI training portal directly from this screen.
                </p>
              </div>
            </div>

            {/* CTA */}
            <div className="px-6 pb-6 pt-1">
              <button
                onClick={() => setStep("license")}
                className="w-full font-black py-4 rounded-xl text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                style={{ background: "#ff6b1a", color: "white" }}
                onMouseOver={e => (e.currentTarget.style.background = "#e55e10")}
                onMouseOut={e => (e.currentTarget.style.background = "#ff6b1a")}
              >
                Continue to Setup <Zap className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header bar */}
      <div className="border-b border-border px-6 py-4 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#ff6b1a] flex items-center justify-center">
          <Zap className="w-4 h-4 text-white" />
        </div>
        <div>
          <div className="font-black text-sm text-foreground">P2P FitTech AI</div>
          <div className="text-[10px] text-muted-foreground uppercase tracking-widest">Enterprise Portal</div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-green-500" />
          <span className="text-xs font-semibold text-green-600 dark:text-green-400">Payment confirmed</span>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="max-w-3xl mx-auto px-6 py-10 space-y-8">

          {/* Welcome block */}
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-2 bg-green-500/10 border border-green-500/30 rounded-full px-4 py-1.5 text-green-600 dark:text-green-400 text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Welcome aboard — your portal is ready
            </div>
            <h1 className="text-3xl font-black text-foreground">
              {facilityName ? `${facilityName} is activated` : "Your enterprise portal is activated"}
            </h1>
            <p className="text-muted-foreground text-sm max-w-lg mx-auto">
              {isMedical
                ? "Your clinical AI platform is live. Review what's included and accept the license to begin your setup."
                : "Your fitness AI platform is live. Review what's included and accept the license to begin your setup."}
            </p>
          </div>

          {/* Deliverables grid */}
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center gap-2">
              {isMedical ? <Shield className="w-4 h-4 text-[#ff6b1a]" /> : <Dumbbell className="w-4 h-4 text-[#ff6b1a]" />}
              <h2 className="font-bold text-sm text-foreground">
                What's included in your {isMedical ? "Clinical" : "Fitness"} Enterprise Plan
              </h2>
            </div>
            <div className="grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x-0 divide-border">
              {deliverables.map((d, i) => (
                <div key={i} className={`flex items-start gap-3 p-4 ${i % 2 === 0 && i < deliverables.length - 1 ? "sm:border-b sm:border-border" : ""} ${i < deliverables.length - 2 ? "sm:border-b sm:border-border" : ""}`}>
                  <div className="w-8 h-8 rounded-lg bg-[#ff6b1a]/10 flex items-center justify-center flex-shrink-0 text-[#ff6b1a] mt-0.5">
                    {d.icon}
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-foreground">{d.title}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{d.desc}</div>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0 ml-auto mt-0.5" />
                </div>
              ))}
            </div>
          </div>

          {/* Demo payment confirmation */}
          <div className="flex items-center gap-4 bg-[#ff6b1a]/5 border border-[#ff6b1a]/20 rounded-2xl p-5">
            <div className="w-12 h-12 rounded-xl bg-[#ff6b1a] flex items-center justify-center flex-shrink-0">
              <Lock className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1">
              <div className="font-black text-lg text-foreground">$77.77 Demo Access</div>
              <div className="text-xs text-muted-foreground">2-Week enterprise demo · Payment confirmed</div>
            </div>
            <div className="text-right">
              <div className="flex">
                {[...Array(5)].map((_, i) => <Star key={i} className="w-3.5 h-3.5 text-[#ff6b1a] fill-[#ff6b1a]" />)}
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">Demo portal active</div>
            </div>
          </div>

          {/* License agreement */}
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#ff6b1a]" />
                <h2 className="font-bold text-sm text-foreground">Partner Licensing Agreement</h2>
              </div>
              <div className="flex items-center gap-3">
                <a
                  href={`${import.meta.env.BASE_URL}P2P_Two_Tier_Licensing.pdf`}
                  download="P2P_Partner_License_Agreement.pdf"
                  className="flex items-center gap-1.5 text-xs font-bold text-[#ff6b1a] hover:underline"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Download PDF
                </a>
                <button
                  onClick={() => setExpanded(!expanded)}
                  className="text-xs text-muted-foreground hover:text-foreground font-semibold"
                >
                  {expanded ? "Collapse" : "View agreement"}
                </button>
              </div>
            </div>

            {/* Always-visible PDF summary tiles */}
            <div className="grid grid-cols-2 gap-3 p-5 border-b border-border">
              <div className="rounded-xl p-4 bg-green-500/5 border border-green-500/20">
                <div className="text-[10px] font-black uppercase tracking-widest text-green-600 dark:text-green-400 mb-1">Boutique Gym</div>
                <div className="text-2xl font-black text-foreground">$500<span className="text-base font-bold">/mo</span></div>
                <div className="text-[11px] text-muted-foreground mt-1">Up to 5,000 Members</div>
                <div className="text-[11px] text-muted-foreground">or $250/mo · billed $3,000/yr upfront</div>
              </div>
              <div className="rounded-xl p-4 bg-[#ff6b1a]/5 border border-[#ff6b1a]/20">
                <div className="text-[10px] font-black uppercase tracking-widest text-[#ff6b1a] mb-1">Franchise / Large</div>
                <div className="text-2xl font-black text-foreground">$2,000<span className="text-base font-bold">/mo</span></div>
                <div className="text-[11px] text-muted-foreground mt-1">5,000–100,000+ Members</div>
                <div className="text-[11px] text-muted-foreground">or $1,000/mo · billed $12,000/yr upfront</div>
              </div>
            </div>

            {expanded && (
              <div className="p-5 space-y-4">
                {/* Embedded PDF viewer */}
                <div className="rounded-xl overflow-hidden border border-border" style={{ height: 520 }}>
                  <iframe
                    src={`${import.meta.env.BASE_URL}P2P_Two_Tier_Licensing.pdf`}
                    title="P2P Partner Licensing Agreement"
                    className="w-full h-full"
                    style={{ border: "none" }}
                  />
                </div>
                {/* Fallback text for non-PDF browsers */}
                <details>
                  <summary className="text-[11px] text-muted-foreground cursor-pointer hover:text-foreground">
                    Can't view the PDF? Read the full text here
                  </summary>
                  <pre className="text-[11px] text-muted-foreground whitespace-pre-wrap leading-relaxed font-sans mt-3 p-4 bg-accent/30 rounded-xl">
                    {LICENSE_TEXT}
                  </pre>
                </details>
              </div>
            )}
            <div className="px-5 py-4 bg-accent/30">
              <label className="flex items-start gap-3 cursor-pointer group">
                <div
                  onClick={() => setAgreed(!agreed)}
                  className={`w-5 h-5 rounded flex-shrink-0 border-2 flex items-center justify-center transition-all mt-0.5 cursor-pointer ${
                    agreed ? "bg-[#ff6b1a] border-[#ff6b1a]" : "border-border bg-background group-hover:border-[#ff6b1a]/50"
                  }`}
                >
                  {agreed && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                </div>
                <span className="text-sm text-foreground leading-snug">
                  I confirm I have authority to bind <strong>{facilityName || "my organization"}</strong> to this Agreement, and I accept the Enterprise License Agreement on behalf of the subscribing entity.
                </span>
              </label>
            </div>
          </div>

          {/* Tutorial Video — "Before you sign up, watch this" */}
          {step === "license" && (
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-border flex items-center gap-3">
                <div className="flex items-center gap-2 bg-[#ff6b1a]/10 border border-[#ff6b1a]/25 rounded-full px-3 py-1.5">
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#ff6b1a]">▶ Before you sign up — watch this</span>
                </div>
              </div>
              <div className="p-4">
                <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
                  This short walkthrough shows you exactly how the gym owner sign-up and portal access works so you know what to expect.
                </p>
                <div className="relative">
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    src={`${import.meta.env.BASE_URL}gym-owner-signup-tutorial.mov`}
                    className="w-full rounded-xl bg-black"
                    style={{ maxHeight: 340 }}
                  >
                    Your browser doesn't support video playback. <a href={`${import.meta.env.BASE_URL}gym-owner-signup-tutorial.mov`} className="text-[#ff6b1a] underline">Download the tutorial</a> instead.
                  </video>
                  <div className="flex items-center gap-1.5 mt-2">
                    <span className="text-xs text-muted-foreground">🔊</span>
                    <span className="text-[11px] text-muted-foreground">Use the video controls to adjust volume</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* CTA — step 1 */}
          {step === "license" && (
            <div className="pb-8">
              <button
                onClick={() => setStep("account")}
                disabled={!agreed}
                className="w-full bg-[#ff6b1a] hover:bg-[#e55e10] disabled:opacity-40 disabled:cursor-not-allowed text-white font-black py-4 rounded-xl text-base transition-all flex items-center justify-center gap-3 shadow-xl shadow-[#ff6b1a]/25 active:scale-[0.98]"
              >
                <Zap className="w-5 h-5" />
                {agreed ? "Continue — Create Your Account" : "Accept the agreement to continue"}
              </button>
              {!agreed && (
                <p className="text-center text-xs text-muted-foreground mt-3">
                  Please read and accept the license agreement above to proceed.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── STEP 2: Account Creation ── */}
      {step === "account" && (
        <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="h-1.5 w-full" style={{ background: "linear-gradient(90deg,#ff6b1a,#ff9f50,#ff6b1a)" }} />
            <div className="px-6 py-5 border-b border-border flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#ff6b1a]/10 flex items-center justify-center">
                <KeyRound className="w-5 h-5 text-[#ff6b1a]" />
              </div>
              <div>
                <p className="font-black text-sm text-foreground">Create Your Gym Owner Account</p>
                <p className="text-[10px] text-muted-foreground">Set up your login credentials for the enterprise portal</p>
              </div>
              <div className="ml-auto flex items-center gap-1.5 bg-green-500/10 border border-green-500/25 rounded-full px-2.5 py-1">
                <CheckCircle2 className="w-3 h-3 text-green-500" />
                <span className="text-[10px] font-bold text-green-600 dark:text-green-400">Payment confirmed</span>
              </div>
            </div>

            <div className="px-6 py-6 space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5">Gym / Business Name</label>
                <input
                  type="text"
                  value={gymName}
                  onChange={e => setGymName(e.target.value)}
                  placeholder="e.g. Iron Peak Fitness"
                  className="w-full h-[58px] border border-gray-200 rounded-xl px-4 bg-white text-[15px] font-medium text-gray-900 placeholder:text-gray-400 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/[0.12] focus:border-[#ff6b1a] transition-all duration-200"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5">Username <span className="text-[#ff6b1a]">*</span></label>
                <input
                  type="text"
                  value={username}
                  onChange={e => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))}
                  placeholder="Choose a unique username"
                  autoComplete="username"
                  className="w-full h-[58px] border border-gray-200 rounded-xl px-4 bg-white text-[15px] font-medium text-gray-900 placeholder:text-gray-400 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/[0.12] focus:border-[#ff6b1a] transition-all duration-200"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5">Password <span className="text-[#ff6b1a]">*</span></label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/40" />
                  <input
                    type={showPw ? "text" : "password"}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    autoComplete="new-password"
                    className="w-full h-[58px] border border-gray-200 rounded-xl pl-9 pr-11 bg-white text-[15px] font-medium text-gray-900 placeholder:text-gray-400 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/[0.12] focus:border-[#ff6b1a] transition-all duration-200"
                  />
                  <button type="button" onClick={() => setShowPw(s => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5">Confirm Password <span className="text-[#ff6b1a]">*</span></label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/40" />
                  <input
                    type={showPw ? "text" : "password"}
                    value={confirm}
                    onChange={e => setConfirm(e.target.value)}
                    placeholder="Repeat your password"
                    autoComplete="new-password"
                    className="w-full h-[58px] border border-gray-200 rounded-xl pl-9 pr-4 bg-white text-[15px] font-medium text-gray-900 placeholder:text-gray-400 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/[0.12] focus:border-[#ff6b1a] transition-all duration-200"
                  />
                </div>
              </div>

              {acctError && (
                <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3 text-red-600 dark:text-red-400 text-xs">
                  {acctError}
                </div>
              )}

              <button
                disabled={saving}
                onClick={async () => {
                  setAcctError("");
                  if (!username.trim()) return setAcctError("Username is required.");
                  if (username.trim().length < 3) return setAcctError("Username must be at least 3 characters.");
                  if (!password) return setAcctError("Password is required.");
                  if (password.length < 6) return setAcctError("Password must be at least 6 characters.");
                  if (password !== confirm) return setAcctError("Passwords do not match.");
                  setSaving(true);
                  try {
                    const res = await fetch(`/api/gym-owner/register`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        username: username.trim(),
                        password,
                        gymName: gymName.trim() || undefined,
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok) {
                      setAcctError(data.error || "Registration failed. Please try again.");
                      setSaving(false);
                      return;
                    }
                    // Credentials are submitted only to the server and are
                    // never returned to, or persisted by, the browser.
                    onAccept();
                  } catch {
                    setAcctError("Network error — please check your connection and try again.");
                    setSaving(false);
                  }
                }}
                className="w-full bg-[#ff6b1a] hover:bg-[#e55e10] disabled:opacity-60 text-white font-black py-4 rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#ff6b1a]/25 transition-all active:scale-[0.98] mt-2"
              >
                <Zap className="w-4 h-4" />
                {saving ? "Creating Account…" : "Create Account & Enter Portal"}
              </button>

              <p className="text-center text-[10px] text-muted-foreground">
                Save your credentials — you'll use them to log back into the Gym Owner portal.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
