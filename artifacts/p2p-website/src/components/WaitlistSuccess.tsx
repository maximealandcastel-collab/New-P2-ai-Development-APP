import { useRef, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { X, Sparkles, Volume2, VolumeX, Zap, Shield, Star, ShieldCheck, Crown, Copy, Check, Mail, Smartphone, KeyRound, UserPlus } from "lucide-react";

const BASE = import.meta.env.BASE_URL || "/p2p-website/";

interface Props {
  tier: string;
  accessCode?: string | null;
  processing?: boolean;
  onClose: () => void;
}

function getPlanDetails(tier: string) {
  if (tier === "premium") {
    return {
      label: "PREMIUM MEMBER",
      plan: "Premium — $57 / 6 months",
      note: "6 months of full access secured. Your 10 Inner Circle Passes will be ready at launch.",
      icon: Crown,
    };
  }
  if (tier === "basic") {
    return {
      label: "BASIC MEMBER",
      plan: "Basic — $7.77 / 2 months",
      note: "2 months of access secured. Welcome to P2P FitTech AI.",
      icon: Star,
    };
  }
  return {
    label: "FOUNDING MEMBER",
    plan: "Early Access Pass",
    note: "Your early access is secured. Welcome to P2P FitTech AI.",
    icon: Star,
  };
}

export default function WaitlistSuccess({ tier, accessCode, processing = false, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [copied, setCopied] = useState(false);

  const plan = getPlanDetails(tier);
  const PlanIcon = plan.icon;

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    v.play().catch(() => {
      v.muted = true;
      setMuted(true);
      v.play().catch(() => {});
    });
  }, []);

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  const copyAccessCode = async () => {
    if (!accessCode) return;
    try {
      await navigator.clipboard.writeText(accessCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <motion.div
        className="relative w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl"
        initial={{ scale: 0.92, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: "spring", damping: 22, stiffness: 280 }}
        style={{ background: "#ffffff", border: "1px solid #e5e7eb", maxHeight: "92vh", overflowY: "auto" }}
      >
        {/* Orange top bar */}
        <div className="h-1 w-full" style={{ background: "linear-gradient(90deg,#FF6B00,#ff9840,#FF6B00)" }} />

        {/* Close */}
        <button onClick={onClose}
          className="absolute top-3 right-3 z-20 p-2 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 hover:bg-gray-200 transition">
          <X className="w-4 h-4" />
        </button>

        {/* Mute */}
        <button onClick={toggleMute}
          className="absolute top-3 left-3 z-20 p-2 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 hover:bg-gray-200 transition">
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        {/* Video — portrait crop */}
        <div className="relative w-full overflow-hidden" style={{ aspectRatio: "4/5" }}>
          <video
            ref={videoRef}
            src={`${BASE}confirmation-video.mov`}
            className="w-full h-full object-cover"
            style={{ objectPosition: "center 20%" }}
            playsInline
            onEnded={() => setEnded(true)}
          />

          {ended && (
            <motion.div
              className="absolute inset-0 flex flex-col items-center justify-center"
              style={{ background: "rgba(0,0,0,0.75)" }}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            >
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", damping: 14 }} className="text-5xl mb-3">{processing ? "🏦" : "🎉"}</motion.div>
              <Sparkles className="w-8 h-8 text-[#FF6B00] mb-3" />
              <p className="text-white font-black text-xl mb-1">{processing ? "Payment Submitted" : "You're In!"}</p>
              <p className="text-gray-300 text-sm">{processing ? `${plan.plan} — bank payment clearing.` : `${plan.plan} confirmed.`}</p>
            </motion.div>
          )}

          <div className="absolute bottom-0 left-0 right-0 h-12 pointer-events-none"
            style={{ background: "linear-gradient(to top, #ffffff, transparent)" }} />
        </div>

        {/* Membership Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, type: "spring", damping: 20 }}
          className="mx-4 mt-4 mb-3 rounded-2xl overflow-hidden relative"
          style={{
            background: "linear-gradient(135deg, #fff7ed 0%, #ffedd5 50%, #fff7ed 100%)",
            border: "1.5px solid #fed7aa",
            boxShadow: "0 4px 24px rgba(255,107,0,0.12), inset 0 1px 0 rgba(255,255,255,0.8)",
          }}
        >
          <div className="absolute inset-0 pointer-events-none"
            style={{ background: "radial-gradient(ellipse at 20% 50%, rgba(255,107,0,0.1) 0%, transparent 60%)" }} />

          <div className="relative p-5">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="flex items-center gap-1.5 mb-1">
                  <Zap className="w-3.5 h-3.5 text-[#FF6B00]" fill="currentColor" />
                  <span className="text-[#FF6B00] text-[10px] font-black tracking-widest uppercase">P2P FitTech AI</span>
                </div>
                <div className="text-gray-900 font-black text-lg leading-tight">{plan.label}</div>
                <div className="text-gray-400 text-[10px] font-semibold tracking-wide uppercase mt-0.5">Early Access Pass</div>
              </div>
              <div className="w-11 h-11 rounded-full border-2 border-orange-300 flex items-center justify-center"
                style={{ background: "rgba(255,107,0,0.12)" }}>
                <PlanIcon className="w-5 h-5 text-[#FF6B00]" fill="currentColor" />
              </div>
            </div>

            <div className="flex gap-2 mb-4">
              {["••••", "••••", "••••", "2026"].map((g, i) => (
                <span key={i} className="text-gray-500 font-mono text-sm font-bold tracking-widest">{g}</span>
              ))}
            </div>

            <div className="flex items-end justify-between">
              <div>
                <div className="text-gray-400 text-[9px] uppercase tracking-widest mb-0.5">Plan</div>
                <div className="text-gray-900 font-black text-sm">{plan.plan}</div>
              </div>
              <div>
                <div className="text-gray-400 text-[9px] uppercase tracking-widest mb-0.5">Status</div>
                <div className="flex items-center gap-1">
                  <div className={`w-1.5 h-1.5 rounded-full animate-pulse ${processing ? "bg-amber-500" : "bg-green-500"}`} />
                  <span className={`font-black text-xs ${processing ? "text-amber-600" : "text-green-600"}`}>{processing ? "PROCESSING" : "ACTIVE"}</span>
                </div>
              </div>
              <Shield className="w-8 h-8 text-orange-300" />
            </div>
          </div>
        </motion.div>

        {/* Confirmation notice */}
        {processing ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mx-4 mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 flex items-start gap-2"
          >
            <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-amber-700 text-[11px] leading-relaxed">
              <span className="font-black">Bank payment processing.</span> Your bank transfer is on its way — ACH payments typically clear in 3–5 business days. We'll email your confirmation and access details once the payment clears.
            </p>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mx-4 mb-3 rounded-xl border border-green-200 bg-green-50 px-3 py-2.5 flex items-start gap-2"
          >
            <ShieldCheck className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
            <p className="text-green-700 text-[11px] leading-relaxed">
              <span className="font-black">{plan.plan} confirmed.</span> {plan.note}
            </p>
          </motion.div>
        )}

        {/* Access code */}
        {!processing && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.34 }}
            className="mx-4 mb-4 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3.5"
          >
            <div className="flex items-center gap-2 mb-2">
              <KeyRound className="w-4 h-4 text-[#FF6B00]" />
              <p className="text-gray-900 text-sm font-black">THIS IS YOUR ACCESS CODE</p>
            </div>
            {accessCode ? (
              <>
                <div className="flex items-center gap-2">
                  <code className="min-w-0 flex-1 rounded-lg border border-orange-200 bg-white px-3 py-2 text-center text-[#D95800] text-base font-black tracking-widest break-all">
                    {accessCode}
                  </code>
                  <button
                    type="button"
                    onClick={copyAccessCode}
                    className="shrink-0 rounded-lg bg-[#FF6B00] px-3 py-2 text-white text-xs font-black transition hover:bg-[#e55f00]"
                    aria-label={copied ? "Access code copied" : "Copy access code"}
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[#D95800] text-[11px] font-black leading-relaxed mt-2">
                  Enter this exact code in the P2P FitTech AI app.
                </p>
                <p className="text-gray-500 text-[10px] leading-relaxed mt-1">
                  Save this code for your Clover onboarding conversation.
                </p>
              </>
            ) : (
              <p className="text-gray-600 text-[11px] leading-relaxed">
                Your onboarding details are being sent to <span className="font-black text-gray-900">your email</span>. Check your inbox and spam folder for next steps.
              </p>
            )}
          </motion.div>
        )}

        {/* Post-purchase explainer */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.38 }}
          className="mx-4 mb-4 overflow-hidden rounded-xl border border-gray-200 bg-gray-50"
          aria-labelledby="post-purchase-title"
        >
          <div className="px-4 pt-4 pb-3">
            <p className="text-[#FF6B00] text-[10px] font-black tracking-widest uppercase">What to do now</p>
            <h3 id="post-purchase-title" className="text-gray-900 text-base font-black mt-1">
              Start here for Clover onboarding
            </h3>
            <p className="text-gray-500 text-[11px] leading-relaxed mt-1">
              Your request is recorded. Our team will confirm Clover payment and access details before you activate the app.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
            {[
              { icon: Mail, title: "Check your email", text: "Find your Clover onboarding instructions in your inbox or spam folder." },
              { icon: Smartphone, title: "Open the app", text: "Download P2P FitTech AI and begin signing up." },
              { icon: UserPlus, title: "Create your account", text: "Use your details to finish setting up your account." },
              { icon: KeyRound, title: "Complete onboarding", text: "Follow the Clover and account setup instructions from our team." },
              { icon: Check, title: "Access granted", text: "Once onboarding is confirmed, your features unlock." },
            ].map(({ icon: Icon, title, text }, index) => (
              <div key={title} className="flex items-start gap-2 rounded-lg bg-white px-2.5 py-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FF6B00] text-white text-[10px] font-black">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-gray-900 text-[11px] font-black">
                    <Icon className="h-3 w-3 text-[#FF6B00]" />
                    {title}
                  </div>
                  <p className="text-gray-500 text-[10px] leading-relaxed mt-0.5">{text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-gray-200 px-3 pt-3">
            <p className="text-gray-500 text-[10px] font-black tracking-widest uppercase mb-2 px-1">
              Full journey at a glance
            </p>
            <p className="text-gray-500 text-[10px] leading-relaxed mb-2 px-1">
               This graphic is a visual guide to getting started with the app after onboarding.
            </p>
            <img
              src={`${BASE}how-it-works-after-purchase.png`}
              alt="Full P2P FitTech AI onboarding journey: create your account, choose your plan, complete Clover onboarding, and get access."
              className="block w-full rounded-lg border border-gray-200 bg-black"
              loading="lazy"
            />
          </div>
        </motion.section>

        {/* Footer */}
        <div className="px-4 pb-5">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="flex flex-col items-center text-center"
          >
            <p className="text-gray-400 text-[11px] leading-relaxed mb-3">
              Welcome to P2P FitTech AI. The app is live — download it now and start your journey today.
            </p>
            <a
              href="https://apps.apple.com/us/app/p2p-fit-tech-ai/id6757503524"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center gap-2 bg-black hover:bg-gray-900 text-white font-black py-3 rounded-xl text-sm transition shadow-lg mb-3"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
                <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
              </svg>
              Download on the App Store
            </a>
            <button
              onClick={onClose}
              className="w-full border border-gray-200 text-gray-500 hover:text-gray-800 hover:border-gray-300 font-bold py-2.5 rounded-xl text-sm transition"
            >
              Close
            </button>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
