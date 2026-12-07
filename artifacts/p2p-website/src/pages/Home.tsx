import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  CheckCircle2, PlayCircle, Plus, Users, Activity, 
  Settings, ActivitySquare, Bot, ArrowRight, X,
  ChevronRight, Dumbbell, BarChart2, Smartphone, Zap, Building2, Crown, Sparkles, Download, FileText,
  Copy, Check, Link2,
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { useTheme } from "@/context/ThemeContext";
import WaitlistModal from "@/components/WaitlistModal";
import WaitlistSuccess from "@/components/WaitlistSuccess";
import EmailCapturePopup from "@/components/EmailCapturePopup";
import TrialBanner from "@/components/TrialBanner";

const BASE = import.meta.env.BASE_URL;

// ── Referral Strip Component ──────────────────────────────────────────────────
function ReferralStrip({ onOpen, isDark }: { onOpen: () => void; isDark: boolean }) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}${BASE}`;

  function copy() {
    navigator.clipboard.writeText(link).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section className={`py-10 border-t ${isDark ? "border-white/5 bg-[#0a0a0a]" : "border-gray-100 bg-gray-50"}`}>
      <div className="max-w-3xl mx-auto px-6">
        <div
          className="rounded-2xl overflow-hidden"
          style={{
            background: isDark
              ? "linear-gradient(135deg,rgba(255,107,0,0.08),rgba(255,107,0,0.03))"
              : "linear-gradient(135deg,rgba(255,107,0,0.06),rgba(255,107,0,0.02))",
            border: "1px solid rgba(255,107,0,0.25)",
          }}
        >
          <div className="flex flex-col sm:flex-row items-center gap-5 px-6 py-5">

            {/* Icon */}
            <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: "linear-gradient(135deg,#FF7A1A,#E55C00)", boxShadow: "0 0 20px rgba(255,107,0,0.4)" }}>
              <Link2 className="w-5 h-5 text-white" />
            </div>

            {/* Text */}
            <div className="flex-1 text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-2 mb-0.5">
                <span className="text-sm font-black" style={{ color: isDark ? "#fff" : "#111" }}>
                  Got a referral code?
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black text-white"
                  style={{ background: "linear-gradient(90deg,#FF7A1A,#E55C00)" }}>
                  $9.99 / 2 MONTHS
                </span>
              </div>
              <p className="text-xs" style={{ color: isDark ? "rgba(255,255,255,0.4)" : "#6b7280" }}>
                Enter your code during Clover onboarding to unlock 2 months of full AI coaching for just $9.99
              </p>
            </div>

            {/* Link + actions */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="flex items-center flex-1 sm:flex-none min-w-0 rounded-xl border px-3 py-2 gap-2"
                style={{
                  background: isDark ? "rgba(255,255,255,0.04)" : "#fff",
                  borderColor: isDark ? "rgba(255,255,255,0.1)" : "#e5e7eb",
                }}>
                <span className="text-xs font-mono truncate max-w-[140px]"
                  style={{ color: "#FF7A1A" }}>
                  {link.replace(/https?:\/\//, "")}
                </span>
              </div>
              <button
                onClick={copy}
                className="flex-shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black text-white transition-all"
                style={{ background: copied ? "#16a34a" : "linear-gradient(180deg,#FF7A1A,#E55C00)" }}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied!" : "Copy"}
              </button>
              <button
                onClick={onOpen}
                className="flex-shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black border transition-all"
                style={{
                  borderColor: "rgba(255,107,0,0.4)",
                  color: "#FF7A1A",
                  background: isDark ? "transparent" : "#fff",
                }}
              >
                Redeem
              </button>
            </div>

          </div>
        </div>
      </div>
    </section>
  );
}

// ── Fitness / wearable slideshow (Stop Leaving section) ───────────────────
const FITNESS_SLIDES = [
  { img: "trainer-new-1.jpeg",        label: "Heart Rate: 142 BPM",      sub: "Apple Watch · Real-time sync" },
  { img: "trainer-devon-new.jpeg",    label: "Steps Today: 8,742",       sub: "Fitbit · Daily tracking" },
  { img: "trainer-new-3.jpeg",        label: "Recovery Score: 92%",      sub: "Wearable AI Analysis" },
  { img: "trainer-natalie-new.jpeg",  label: "Active Calories: 680",     sub: "Apple Watch · Energy tracking" },
  { img: "trainer-gabriel-new.jpeg",  label: "VO2 Max: Improving",       sub: "Fitbit · Cardio intelligence" },
  { img: "trainer-new-2.jpeg",        label: "Sleep Quality: Excellent", sub: "Fitbit · Recovery tracking" },
];

// ── Hero trainer slideshow ─────────────────────────────────────────────────
const HERO_SLIDES = [
  { img: "hero-trainer.jpeg",         name: "Elite AI Coaching",       role: "Adaptive · Real-Time · Personalized" },
  { img: "trainer-gabriel-new.jpeg",  name: "Gabriel Rowling",          role: "Physique & Recomposition Coach" },
  { img: "trainer-jonathan-new.jpeg", name: "Jonathan Eldino",          role: "Weight Loss & Cardio Specialist" },
  { img: "trainer-natalie-new.jpeg",  name: "Natalie Telmina",          role: "Wellness & Mind-Body Balance" },
  { img: "trainer-devon-new.jpeg",    name: "Devon Carter",             role: "Muscle Gain & Hypertrophy Expert" },
  { img: "trainer-new-1.jpeg",        name: "Strength & Performance",   role: "Powerlifting · Olympic · Functional" },
  { img: "trainer-new-2.jpeg",        name: "AI-Powered Programming",   role: "Data-Driven · Auto-Adjusting" },
  { img: "trainer-new-3.jpeg",        name: "Precision Training",       role: "Science-Backed · Goal-Focused" },
];

// ── Watch Demo Modal ──────────────────────────────────────────────────────
const DEMO_SCENES = [
  {
    id: "intro",
    label: "Platform",
    side: null,
    content: (
      <div className="text-center">
        <div className="w-16 h-16 bg-[#FF6B00]/20 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-[#FF6B00]/30">
          <span className="text-3xl font-black text-[#FF6B00]">P2P</span>
        </div>
        <h2 className="text-4xl md:text-5xl font-black text-white tracking-tight mb-4">
          STOP MANAGING.<br />
          <span className="text-[#FF6B00]">START COACHING.</span>
        </h2>
        <p className="text-gray-400 text-lg max-w-md mx-auto">
          The AI platform built for fitness coaches and their clients. One platform — two powerful sides.
        </p>
        <div className="flex gap-4 justify-center mt-8">
          <div className="px-5 py-2.5 bg-[#FF6B00]/10 border border-[#FF6B00]/30 rounded-full text-[#FF6B00] text-sm font-semibold">Coach Platform</div>
          <div className="px-5 py-2.5 bg-white/5 border border-white/15 rounded-full text-white text-sm font-semibold">Client App</div>
        </div>
      </div>
    ),
  },
  {
    id: "trainers",
    label: "AI Trainers",
    side: "client",
    content: (
      <div className="w-full max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-500/10 border border-blue-500/20 rounded-full text-blue-400 text-xs font-semibold mb-6">
          <Smartphone className="w-3.5 h-3.5" /> Client App — Choose Your AI Trainer
        </div>
        <h2 className="text-3xl font-black text-white mb-2">Meet Your AI Coaches</h2>
        <p className="text-gray-400 text-sm mb-1">Each trainer has a unique specialty, coaching style, and programming approach.</p>
        <p className="text-[#FF6B00] text-xs font-semibold mb-6">30+ AI trainer personas available at launch — preview below.</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { name: "Gabriel R.", role: "Physique", img: `${BASE}images/trainer-gabriel.jpeg` },
            { name: "Jonathan E.", role: "Weight Loss", img: `${BASE}images/trainer-jonathan-new.jpeg` },
            { name: "Devon C.", role: "Muscle Gain", img: `${BASE}images/trainer-muscle.jpeg` },
            { name: "Natalie T.", role: "Wellness", img: `${BASE}images/trainer-natalie-new.jpeg` },
          ].map((t, i) => (
            <motion.div
              key={t.name}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="relative rounded-xl overflow-hidden border border-white/10 group"
              style={{ aspectRatio: "3/4" }}
            >
              <img src={t.img} alt={t.name} loading="lazy" decoding="async" className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
              <div className="absolute bottom-2 left-2 right-2">
                <p className="text-white text-xs font-bold">{t.name}</p>
                <p className="text-[#FF6B00] text-xs">{t.role}</p>
              </div>
              <div className="absolute top-2 right-2 bg-[#FF6B00] text-white text-xs font-bold px-2 py-0.5 rounded-full">AI</div>
            </motion.div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "workout",
    label: "Workout Flow",
    side: "client",
    content: (
      <div className="w-full max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-500/10 border border-blue-500/20 rounded-full text-blue-400 text-xs font-semibold mb-6">
          <Dumbbell className="w-3.5 h-3.5" /> Client App — Personalized Workout Flow
        </div>
        <h2 className="text-3xl font-black text-white mb-2">Your Workout, Built in Seconds</h2>
        <p className="text-gray-400 text-sm mb-6">Tell the AI your goals and available equipment — get a complete program instantly.</p>
        <div className="grid grid-cols-3 gap-3">
          {[
            { step: "01", title: "Select Area", img: `${BASE}images/app-screen-1.jpg` },
            { step: "02", title: "Pick Equipment", img: `${BASE}images/app-screen-2.jpg` },
            { step: "03", title: "Start Training", img: `${BASE}images/app-screen-3.jpg` },
          ].map((s, i) => (
            <motion.div
              key={s.step}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.15 }}
              className="text-center"
            >
              <div className="relative rounded-2xl overflow-hidden border border-white/15 mb-2" style={{ aspectRatio: "9/16" }}>
                <img src={s.img} alt={s.title} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <div className="absolute bottom-2 left-2 right-2 bg-[#FF6B00] rounded-lg py-1 text-center">
                  <p className="text-white text-xs font-bold">{s.step}</p>
                </div>
              </div>
              <p className="text-white text-xs font-semibold">{s.title}</p>
            </motion.div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "dashboard",
    label: "Coach Dashboard",
    side: "coach",
    content: (
      <div className="w-full max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#FF6B00]/10 border border-[#FF6B00]/30 rounded-full text-[#FF6B00] text-xs font-semibold mb-6">
          <BarChart2 className="w-3.5 h-3.5" /> Coach Platform — Real-Time Dashboard
        </div>
        <h2 className="text-3xl font-black text-white mb-2">See Everything at a Glance</h2>
        <p className="text-gray-400 text-sm mb-6">Track compliance, revenue, and client progress — all in one intelligent dashboard.</p>
        <div className="grid grid-cols-2 gap-3 mb-4">
          {[
            { label: "Active Clients", value: "247", color: "text-[#FF6B00]" },
            { label: "Avg Compliance", value: "94%", color: "text-green-400" },
            { label: "Programs Active", value: "1,502", color: "text-blue-400" },
            { label: "Monthly Revenue", value: "$48K", color: "text-[#FF6B00]" },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.1 }}
              className="bg-white/5 border border-white/10 rounded-xl p-4"
            >
              <p className={`text-2xl font-black ${stat.color}`}>{stat.value}</p>
              <p className="text-gray-500 text-xs mt-0.5">{stat.label}</p>
            </motion.div>
          ))}
        </div>
        <div className="bg-white/5 border border-white/10 rounded-xl p-4">
          <p className="text-white text-xs font-semibold mb-3">Weekly Workout Compliance</p>
          <div className="flex items-end gap-2 h-16">
            {[65, 82, 71, 94, 88, 100, 79].map((h, i) => (
              <motion.div
                key={i}
                initial={{ height: 0 }}
                animate={{ height: `${h}%` }}
                transition={{ delay: 0.3 + i * 0.05, duration: 0.5 }}
                className="flex-1 bg-[#FF6B00]/70 rounded-t"
                style={{ height: `${h}%` }}
              />
            ))}
          </div>
          <div className="flex justify-between text-gray-600 text-xs mt-1">
            {["M","T","W","T","F","S","S"].map((d, i) => <span key={i}>{d}</span>)}
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "cta",
    label: "Get Started",
    side: null,
    content: (
      <div className="text-center">
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5 }}>
          <div className="w-20 h-20 bg-[#FF6B00] rounded-full flex items-center justify-center mx-auto mb-6 shadow-[0_0_60px_rgba(255,107,0,0.5)]">
            <PlayCircle className="w-10 h-10 text-white" />
          </div>
        </motion.div>
        <h2 className="text-4xl md:text-5xl font-black text-white tracking-tight mb-4">
          Ready to <span className="text-[#FF6B00]">transform</span><br />your fitness business?
        </h2>
        <p className="text-gray-400 text-base max-w-md mx-auto mb-8">
          Start for free. No credit card required. Get your clients training smarter in under 5 minutes.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <a href="https://p2pfitechai.com/p2p-website/" className="gradient-btn text-white px-8 py-4 rounded-full font-bold text-base inline-flex items-center gap-2 no-underline">
            Start Free Trial <ArrowRight className="w-5 h-5" />
          </a>
          <div className="flex flex-col sm:flex-row gap-2">
            <a href="https://apps.apple.com/us/app/p2p-fit-tech-ai/id6757503524" target="_blank" rel="noopener noreferrer" className="bg-white/5 border border-white/15 text-white px-6 py-4 rounded-full font-semibold text-sm flex items-center gap-2 no-underline justify-center">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
              App Store
            </a>
            <a href="#" className="bg-white/5 border border-white/15 text-white px-6 py-4 rounded-full font-semibold text-sm flex items-center gap-2 no-underline justify-center">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M3.18 23.76c.37.2.8.2 1.19 0l11.46-6.62-2.52-2.52-10.13 9.14zm14.84-8.57L5.19 7.81 3.18.24c-.07-.26 0 23.5 0 23.52l14.84-8.57zm-3.21-5.57L3.37.24C3.18.14 2.96.18 2.79.3L15.31 11.3l-.5-.68zM20.82 11l-3.21-1.86-2.82 2.82 2.82 2.82 3.24-1.87c.92-.53.92-1.38-.03-1.91z"/></svg>
              Google Play
            </a>
          </div>
        </div>
      </div>
    ),
  },
];

// ── Watch Demo Modal Component ──────────────────────────────────────────
function WatchDemoModal({ onClose }: { onClose: () => void }) {
  const [scene, setScene] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setScene(s => s < DEMO_SCENES.length - 1 ? s + 1 : s);
    }, 5000);
    return () => clearInterval(timer);
  }, [scene]);

  const cur = DEMO_SCENES[scene];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center"
      style={{ backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)", backgroundColor: "rgba(0,0,0,0.92)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Background glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-[#FF6B00] opacity-[0.07] blur-[160px] rounded-full pointer-events-none" />
      
      <div className="relative w-full max-w-3xl mx-4 flex flex-col" style={{ maxHeight: "90vh" }}>
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[#FF6B00]/20 rounded-lg flex items-center justify-center">
              <PlayCircle className="w-4 h-4 text-[#FF6B00]" />
            </div>
            <div>
              <p className="text-white text-sm font-bold">P2P FitTech AI — Platform Demo</p>
              <p className="text-gray-500 text-xs">{scene + 1} of {DEMO_SCENES.length}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* Scene badge */}
        {cur.side && (
          <div className="flex justify-center mb-4">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${
              cur.side === "client" ? "bg-blue-500/10 border border-blue-500/20 text-blue-400" : "bg-[#FF6B00]/10 border border-[#FF6B00]/20 text-[#FF6B00]"
            }`}>
              {cur.side === "client" ? <Smartphone className="w-3 h-3" /> : <BarChart2 className="w-3 h-3" />}
              {cur.side === "client" ? "Client App" : "Coach Platform"}
            </span>
          </div>
        )}

        {/* Scene content */}
        <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={scene}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.4 }}
              className="py-4"
            >
              {cur.content}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Navigation */}
        <div className="mt-6 flex items-center justify-between">
          <button
            onClick={() => setScene(s => Math.max(0, s - 1))}
            disabled={scene === 0}
            className="px-4 py-2 text-sm text-gray-500 hover:text-white disabled:opacity-20 transition-colors"
          >
            ← Back
          </button>

          {/* Scene dots */}
          <div className="flex gap-2">
            {DEMO_SCENES.map((s, i) => (
              <button
                key={i}
                onClick={() => setScene(i)}
                className={`transition-all rounded-full ${
                  scene === i ? "bg-[#FF6B00] w-6 h-2" : "bg-white/20 hover:bg-white/40 w-2 h-2"
                }`}
                title={s.label}
              />
            ))}
          </div>

          <button
            onClick={() => scene < DEMO_SCENES.length - 1 ? setScene(s => s + 1) : onClose()}
            className="gradient-btn text-white px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5"
          >
            {scene < DEMO_SCENES.length - 1 ? <><ChevronRight className="w-4 h-4" /> {DEMO_SCENES[scene + 1].label}</> : <>Get Started <ArrowRight className="w-4 h-4" /></>}
          </button>
        </div>

        {/* Progress bar */}
        <div className="mt-3 h-0.5 bg-white/5 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-[#FF6B00]"
            initial={{ width: 0 }}
            animate={{ width: `${((scene + 1) / DEMO_SCENES.length) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
      </div>
    </motion.div>
  );
}

// ── All AI Trainer personas ────────────────────────────────────────────────
const ALL_TRAINERS = [
  { img: "trainer-gabriel-new.jpeg",  name: "Gabriel Rowling",        specialty: "Physique & Recomposition",   style: "Science-backed hypertrophy" },
  { img: "trainer-jonathan-new.jpeg", name: "Jonathan Eldino",         specialty: "Weight Loss & Cardio",       style: "High-intensity fat burn" },
  { img: "trainer-natalie-new.jpeg",  name: "Natalie Telmina",         specialty: "Wellness & Mind-Body",       style: "Mindful movement & balance" },
  { img: "trainer-devon-new.jpeg",    name: "Devon Carter",            specialty: "Muscle Gain & Hypertrophy",  style: "Progressive overload focus" },
  { img: "trainer-new-1.jpeg",        name: "Marcus Steele",           specialty: "Strength & Performance",     style: "Powerlifting & functional" },
  { img: "trainer-new-2.jpeg",        name: "Sofia Reyes",             specialty: "AI-Powered Programming",     style: "Data-driven adaptation" },
  { img: "trainer-new-3.jpeg",        name: "Jordan Blake",            specialty: "Precision Training",         style: "Goal-focused periodization" },
  { img: "trainer-muscle.jpeg",       name: "Andre Williams",          specialty: "Mass & Strength",            style: "Compound movement mastery" },
  { img: "hero-trainer.jpeg",         name: "Elite AI Coach",          specialty: "Adaptive Coaching",          style: "Real-time personalization" },
];

// ── Trainer Gallery Modal: 5-sec video intro → trainer grid ───────────────
function TrainerGalleryModal({ onClose, openModal }: { onClose: () => void; openModal: () => void }) {
  const [phase, setPhase] = useState<"video" | "gallery">("video");
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted;
      setIsMuted(videoRef.current.muted);
    }
  };

  // Auto-advance after 5 seconds regardless of video
  useEffect(() => {
    const t = setTimeout(() => setPhase("gallery"), 5000);
    return () => clearTimeout(t);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex flex-col"
      style={{ backgroundColor: "rgba(0,0,0,0.97)", backdropFilter: "blur(16px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Close */}
      <div className="flex items-center justify-between px-6 pt-5 pb-4 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-[#FF6B00]/20 rounded-lg flex items-center justify-center">
            <span className="text-[#FF6B00] text-xs font-black">P2P</span>
          </div>
          <div>
            <p className="text-white text-sm font-bold">P2P FitTech AI — Meet Your AI Trainers</p>
            <p className="text-gray-500 text-xs">{phase === "video" ? "Intro playing…" : `${ALL_TRAINERS.length} AI trainer personas`}</p>
          </div>
        </div>
        <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
          <X className="w-4 h-4 text-white" />
        </button>
      </div>

      {/* Phase: video */}
      <AnimatePresence mode="wait">
        {phase === "video" && (
          <motion.div
            key="video"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: 0.35 }}
            className="flex-1 flex flex-col items-center justify-center px-4 pb-8"
          >
            <div className="w-full max-w-2xl">
              {/* Video with unmute overlay */}
              <div className="relative">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  controls
                  preload="none"
                  onEnded={() => setPhase("gallery")}
                  className="w-full rounded-2xl shadow-2xl shadow-[#FF6B00]/20 border border-white/10"
                  style={{ maxHeight: "65vh", objectFit: "cover", background: "#000" }}
                >
                  <source src={`${BASE}hero-demo.mov`} type="video/mp4" />
                  <source src={`${BASE}hero-demo.mov`} type="video/quicktime" />
                </video>

                {/* Unmute pill — top-right corner */}
                <button
                  onClick={toggleMute}
                  className="absolute top-3 right-3 flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold text-xs transition-all active:scale-95 shadow-lg"
                  style={{
                    background: isMuted ? "rgba(255,107,0,0.9)" : "rgba(0,0,0,0.6)",
                    border: "1px solid rgba(255,255,255,0.25)",
                    color: "#fff",
                    backdropFilter: "blur(8px)",
                  }}
                >
                  {isMuted ? (
                    <><span>🔇</span> Tap to unmute</>
                  ) : (
                    <><span>🔊</span> Sound on</>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between mt-4">
                <p className="text-gray-400 text-sm">Get a feel for the platform before you explore the trainers.</p>
                <button
                  onClick={() => setPhase("gallery")}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors"
                >
                  Skip intro <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {/* Progress bar */}
            <div className="w-full max-w-2xl mt-4 h-0.5 bg-white/10 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-[#FF6B00]"
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: 5, ease: "linear" }}
              />
            </div>
          </motion.div>
        )}

        {/* Phase: gallery */}
        {phase === "gallery" && (
          <motion.div
            key="gallery"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="flex-1 flex flex-col overflow-hidden"
          >
            {/* Title */}
            <div className="text-center px-4 pb-5 flex-shrink-0">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#FF6B00]/10 border border-[#FF6B00]/25 rounded-full text-[#FF6B00] text-xs font-bold mb-3">
                <Sparkles className="w-3 h-3" /> 30+ AI Trainer Personas at Launch
              </div>
              <h2 className="text-3xl font-black text-white">Choose Your AI Trainer</h2>
              <p className="text-gray-400 text-sm mt-1">Each trainer has a unique coaching style, specialty, and AI persona.</p>
            </div>

            {/* Trainer grid — scrollable */}
            <div className="flex-1 overflow-y-auto px-4 pb-6" style={{ scrollbarWidth: "thin", scrollbarColor: "#FF6B00 transparent" }}>
              <div className="max-w-4xl mx-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {ALL_TRAINERS.map((t, i) => (
                  <motion.div
                    key={t.name}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.06 }}
                    className="relative rounded-2xl overflow-hidden border border-white/10 group cursor-pointer hover:border-[#FF6B00]/50 transition-all"
                    style={{ aspectRatio: "3/4" }}
                    onClick={openModal}
                  >
                    <img
                      src={`${BASE}images/${t.img}`}
                      alt={t.name}
                      loading="lazy"
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-400"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                    {/* AI badge */}
                    <div className="absolute top-2.5 right-2.5 bg-[#FF6B00] text-white text-[10px] font-black px-2 py-0.5 rounded-full tracking-widest">AI</div>
                    {/* Info */}
                    <div className="absolute bottom-0 left-0 right-0 p-3">
                      <p className="text-white font-bold text-sm leading-tight">{t.name}</p>
                      <p className="text-[#FF6B00] text-[11px] font-semibold mt-0.5">{t.specialty}</p>
                      <p className="text-gray-400 text-[10px] mt-0.5">{t.style}</p>
                    </div>
                  </motion.div>
                ))}

                {/* Coming soon placeholders */}
                {Array.from({ length: 7 }).map((_, i) => (
                  <div key={`soon-${i}`}
                    className="relative rounded-2xl border border-white/6 bg-white/[0.03] flex flex-col items-center justify-center text-center p-4 group"
                    style={{ aspectRatio: "3/4" }}
                  >
                    <div className="w-10 h-10 rounded-full bg-[#FF6B00]/10 border border-[#FF6B00]/20 flex items-center justify-center mb-3">
                      <Bot className="w-5 h-5 text-[#FF6B00]/50" />
                    </div>
                    <p className="text-white/20 text-xs font-bold">Coming Soon</p>
                    <p className="text-[#FF6B00]/30 text-[10px] mt-1">Trainer #{10 + i + 1}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom CTA */}
            <div className="flex-shrink-0 px-4 py-4 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-3 max-w-4xl mx-auto w-full">
              <p className="text-gray-400 text-sm">Your AI trainer is matched to your goals automatically.</p>
              <button
                onClick={() => { onClose(); openModal(); }}
                className="flex items-center gap-2 px-6 py-3 rounded-full text-white font-black text-sm transition-all active:scale-[0.98] flex-shrink-0"
                style={{ background: "linear-gradient(135deg,#FF6B00,#ff8c00)", boxShadow: "0 4px 24px rgba(255,107,0,0.45)" }}
              >
                <Zap className="w-4 h-4" fill="currentColor" /> Get My AI Trainer — $19.99
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function PlayPromptVideo({
  src,
  poster,
  label,
  className,
}: {
  src: string;
  poster: string;
  label: string;
  className: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  const playVideo = () => {
    videoRef.current?.play().catch(() => {});
  };

  return (
    <div className="relative overflow-hidden rounded-2xl bg-black group">
      <video
        ref={videoRef}
        controls
        playsInline
        preload="metadata"
        poster={poster}
        className={className}
        aria-label={label}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      >
        <source src={src} type="video/mp4" />
        Your browser does not support embedded video.
      </video>
      {!playing && (
        <button
          type="button"
          onClick={playVideo}
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/35 text-white transition-colors hover:bg-black/45 focus:outline-none focus:ring-4 focus:ring-inset focus:ring-[#FF6B00]"
          aria-label={`Play ${label}`}
        >
          <span className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-white/80 bg-[#FF6B00] shadow-[0_12px_40px_rgba(255,107,0,0.55)] transition-transform group-hover:scale-110">
            <PlayCircle className="h-11 w-11" fill="currentColor" />
          </span>
          <span className="rounded-full border border-white/30 bg-black/65 px-4 py-2 text-xs font-black uppercase tracking-[0.18em] backdrop-blur-sm">
            Tap to play video
          </span>
        </button>
      )}
    </div>
  );
}

function EnterpriseDemoCTA({ isDark }: { isDark: boolean }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [gymImgOpen, setGymImgOpen] = useState(false);
  const [ownerImgOpen, setOwnerImgOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const APP_SLIDES = [
    { src: "/p2p-website/images/app-home-water.jpg", label: "Home", title: "Daily Fitness Dashboard", caption: "Members wake up to hydration targets, workout streaks, and AI coaching — all branded to your gym." },
    { src: "/p2p-website/images/app-plans.jpg", label: "Plans", title: "AI-Powered Workout Plans", caption: "Unlimited AI-generated plans for every fitness level. Your members train smarter, every single day." },
    { src: "/p2p-website/images/app-gym-select.jpg", label: "Gyms", title: "Your Gym in the App", caption: "Members find your gym in the live curated list, join, check in, and train — your brand front and center." },
  ];
  useEffect(() => {
    const t = setInterval(() => setActiveSlide(s => (s + 1) % 3), 3500);
    return () => clearInterval(t);
  }, []);

  const handleTryDemo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setError("");
    setLoading(true);
    try {
      setLoading(false);
      setError("Thanks — we’ll contact you with Clover onboarding and demo access details.");
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  };

  const bg = isDark ? "bg-[#0a0a0a]" : "bg-[#f8f4ef]";
  const border = isDark ? "border-white/8" : "border-gray-200";
  const cardBg = isDark ? "bg-white/5 border-white/10" : "bg-white border-gray-200";
  const headingColor = isDark ? "text-white" : "text-gray-900";
  const subColor = isDark ? "text-gray-400" : "text-gray-500";
  const inputBg = isDark ? "bg-white/5 border-white/10 text-white placeholder:text-white/30 hover:border-white/20 focus:border-[#FF6B00]/50" : "bg-white border-gray-200 text-gray-900 placeholder:text-gray-400 hover:border-gray-300 focus:border-[#FF6B00]";

  return (
    <section id="enterprise-video" className={`py-28 sm:py-44 ${bg} border-y ${border} overflow-hidden`}>
      <div className="page-container">

        {/* ── Hero headline ── */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-14 sm:mb-24"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FF6B00]/10 border border-[#FF6B00]/25 text-[#FF6B00] text-xs font-bold uppercase tracking-widest mb-6">
            <Building2 className="w-3.5 h-3.5" /> For Gym Owners &amp; Franchises
          </div>
          <h2 className={`text-4xl md:text-6xl font-black tracking-tight leading-[1.05] mb-6 ${headingColor}`}>
            Sign Up Your Gym
            <br />
            <span className="text-[#FF6B00]" style={{ textShadow: "0 0 60px rgba(255,107,0,0.45)" }}>
              Now.
            </span>
          </h2>
          <p className={`text-lg max-w-xl mx-auto ${subColor}`}>
            Your members search for a gym. Your gym shows up. They join, train, and get results —
            all powered by P2P FitTech AI licensed to your facility.
          </p>
        </motion.div>


          {/* ══ MEMBER APP — THE STAR ══ */}

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.05 }}
            className="text-center mb-16"
          >
            <div
              className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full mb-6 text-[11px] font-black uppercase tracking-widest text-white"
              style={{ background: "linear-gradient(90deg,#FF6B00,#ff4500)", boxShadow: "0 6px 28px rgba(255,107,0,0.5)" }}
            >
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              This Is What Your Gym Gets
            </div>
            <h3 className={`text-4xl lg:text-5xl font-black mb-5 leading-tight ${headingColor}`}>
              Every Member Gets a<br />
              <span className="text-[#FF6B00]">World-Class Fitness Experience</span>
            </h3>
            <p className={`text-xl max-w-2xl mx-auto ${subColor}`}>
              Branded to your gym. Available 24⁄7. AI trainers, personalized plans, and real
              results — your members will never need anything else.
            </p>
          </motion.div>

          {/* ── APP SLIDESHOW ── */}
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.12, type: "spring", stiffness: 80 }}
            className="flex flex-col items-center mb-24"
          >
            <div className={`flex items-center gap-1 p-1.5 rounded-2xl mb-12 ${isDark ? "bg-white/6" : "bg-black/5"}`}>
              {APP_SLIDES.map((s, i) => (
                <button
                  key={s.label}
                  onClick={() => setActiveSlide(i)}
                  className="px-7 py-3 rounded-xl text-sm font-black transition-all duration-300"
                  style={{
                    background: activeSlide === i ? "linear-gradient(135deg,#FF6B00,#ff4500)" : "transparent",
                    color: activeSlide === i ? "#fff" : isDark ? "#6b7280" : "#9ca3af",
                    boxShadow: activeSlide === i ? "0 4px 18px rgba(255,107,0,0.45)" : "none",
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-center gap-6 lg:gap-16 w-full max-w-3xl">
              <div
                className="hidden sm:block rounded-[22px] overflow-hidden flex-shrink-0 transition-all duration-500"
                style={{ width: 112, opacity: 0.28, border: "2px solid rgba(255,107,0,0.22)", boxShadow: "0 6px 24px rgba(0,0,0,0.22)", transform: "scale(0.9) translateX(18px)" }}
              >
                <img src={APP_SLIDES[(activeSlide + 2) % 3].src} alt="" loading="lazy" decoding="async" className="w-full block" draggable={false} />
              </div>

              <div className="relative flex-shrink-0">
                <div className="absolute pointer-events-none" style={{ inset: "-28px", borderRadius: "56px", background: "radial-gradient(ellipse at center,rgba(255,107,0,0.52) 0%,transparent 70%)", filter: "blur(24px)" }} />
                <div className="relative rounded-[36px] overflow-hidden" style={{ width: 270, border: "3.5px solid rgba(255,107,0,0.78)", boxShadow: "0 0 0 1px rgba(255,107,0,0.18), 0 36px 80px rgba(0,0,0,0.55), 0 0 70px rgba(255,107,0,0.18)" }}>
                  {APP_SLIDES.map((s, i) => (
                    <img key={s.src} src={s.src} alt={s.title} draggable={false} loading="lazy" decoding="async" className="w-full block"
                      style={{ position: i === 0 ? "relative" : "absolute", top: 0, left: 0, opacity: activeSlide === i ? 1 : 0, transition: "opacity 0.55s ease", zIndex: activeSlide === i ? 2 : 1 }} />
                  ))}
                </div>
              </div>

              <div
                className="hidden sm:block rounded-[22px] overflow-hidden flex-shrink-0 transition-all duration-500"
                style={{ width: 112, opacity: 0.28, border: "2px solid rgba(255,107,0,0.22)", boxShadow: "0 6px 24px rgba(0,0,0,0.22)", transform: "scale(0.9) translateX(-18px)" }}
              >
                <img src={APP_SLIDES[(activeSlide + 1) % 3].src} alt="" loading="lazy" decoding="async" className="w-full block" draggable={false} />
              </div>
            </div>

            <div className="text-center mt-12 max-w-lg">
              <div className="text-2xl font-black mb-3" style={{ color: "#FF6B00" }}>{APP_SLIDES[activeSlide].title}</div>
              <p className={`text-base leading-relaxed ${subColor}`}>{APP_SLIDES[activeSlide].caption}</p>
            </div>

            <div className="flex items-center gap-3 mt-7">
              {APP_SLIDES.map((_, i) => (
                <button key={i} onClick={() => setActiveSlide(i)} className="rounded-full transition-all duration-300"
                  style={{ width: activeSlide === i ? 32 : 9, height: 9, background: activeSlide === i ? "#FF6B00" : isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.15)", boxShadow: activeSlide === i ? "0 0 14px rgba(255,107,0,0.55)" : "none" }} />
              ))}
            </div>
          </motion.div>

          {/* ══ OWNER DUAL VIEW ══ */}
          <motion.div
            initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.08 }}
            className="flex flex-col items-center mb-24"
          >
            <div className="text-center mb-12">
              <div className={`text-[11px] font-black uppercase tracking-widest mb-2 ${isDark ? "text-gray-500" : "text-gray-400"}`}>Your Side of the Platform</div>
              <h3 className={`text-3xl lg:text-4xl font-black ${headingColor}`}>Built for Owners. Built to Convert.</h3>
              <p className={`text-lg mt-3 max-w-xl mx-auto ${subColor}`}>A real enterprise KPI dashboard — retention, revenue, member activity, AI trainer usage. Not a mockup. The full system.</p>
            </div>

            <div className="flex items-end justify-center gap-8 lg:gap-14 w-full max-w-4xl">
              <div className="relative flex-shrink-0">
                <div className="absolute pointer-events-none" style={{ inset: "-14px", borderRadius: "40px", background: "radial-gradient(ellipse at center,rgba(255,107,0,0.4) 0%,transparent 70%)", filter: "blur(16px)" }} />
                <div className="absolute -top-5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest text-white shadow-lg whitespace-nowrap z-10"
                  style={{ background: "linear-gradient(90deg,#FF6B00,#ff4500)", boxShadow: "0 4px 18px rgba(255,107,0,0.5)" }}>
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  Your Members See This
                </div>
                <div onClick={() => setGymImgOpen(true)} className="relative rounded-[30px] overflow-hidden cursor-zoom-in group z-10"
                  style={{ width: 185, border: "3px solid rgba(255,107,0,0.7)", boxShadow: "0 0 0 1px rgba(255,107,0,0.15), 0 28px 65px rgba(0,0,0,0.5)" }}>
                  <img src="/p2p-website/images/app-gym-select.jpg" alt="Members select your gym" className="w-full block" loading="lazy" decoding="async" draggable={false} />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors duration-200 flex items-end justify-center pb-4">
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-white/95 text-black text-[10px] font-bold px-3 py-1.5 rounded-full shadow">Expand ↗</span>
                  </div>
                </div>
                <p className={`text-center text-[10px] font-bold uppercase tracking-widest mt-3 ${isDark ? "text-gray-600" : "text-gray-400"}`}>Live · Real Gyms</p>
              </div>

              <div className="relative flex-1 min-w-0 max-w-lg">
                <div className={`absolute -top-5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg z-10 whitespace-nowrap ${isDark ? "bg-gray-900 border border-white/20 text-white" : "bg-gray-900 text-white"}`}>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FF6B00] animate-pulse" />
                  You See This as the Owner
                </div>
                <div onClick={() => setOwnerImgOpen(true)} className={`rounded-2xl overflow-hidden cursor-zoom-in group relative border ${isDark ? "border-white/10" : "border-gray-200"}`}
                  style={{ boxShadow: isDark ? "0 0 0 1px rgba(255,107,0,0.1), 0 16px 60px rgba(0,0,0,0.5)" : "0 16px 60px rgba(0,0,0,0.1)" }}>
                  <img src="/p2p-website/images/owner-dashboard-screenshot.jpg" alt="Gym owner KPI dashboard" className="w-full block" loading="lazy" decoding="async" draggable={false} />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors duration-200 flex items-end justify-center pb-4">
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-white/95 text-black text-[10px] font-bold px-3 py-1.5 rounded-full shadow">Expand ↗</span>
                  </div>
                </div>
                <p className={`text-center text-[10px] font-bold uppercase tracking-widest mt-3 ${isDark ? "text-gray-600" : "text-gray-400"}`}>KPIs · Retention · Revenue</p>
              </div>
            </div>
          </motion.div>

          {/* ══ FEATURE BULLETS + PRICING CTA ══ */}
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-start">
            <motion.div initial={{ opacity: 0, x: -24 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }} className="space-y-6">
              <h3 className={`text-2xl lg:text-3xl font-black ${headingColor}`}>Everything included — day one.</h3>
              {[
                { label: "Your gym listed in the member app", sub: "Members find and join your facility instantly from the live directory" },
                { label: "AI trainers available 24/7", sub: "Unlimited AI-powered coaching, plans, and accountability for every member" },
                { label: "Full owner dashboard access", sub: "Real KPIs — retention, revenue, member activity — not a sandbox" },
                { label: "Gym setup & staff accounts", sub: "Configure your facility and staff accounts from day one" },
                { label: "AI branding & workflows", sub: "Taglines, SOPs, and onboarding content generated for your brand" },
                { label: "Patient intake & rehab plans", sub: "HIPAA-ready records and rehab programming built in" },
              ].map(item => (
                <div key={item.label} className="flex items-start gap-4">
                  <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: "rgba(255,107,0,0.1)", border: "1.5px solid rgba(255,107,0,0.4)" }}>
                    <CheckCircle2 className="w-4 h-4 text-[#FF6B00]" />
                  </div>
                  <div>
                    <div className={`text-base font-black leading-snug ${headingColor}`}>{item.label}</div>
                    <div className={`text-sm mt-1 ${subColor}`}>{item.sub}</div>
                  </div>
                </div>
              ))}
              <div className="flex flex-wrap gap-2 pt-2">
                {["Boutique Gyms", "Franchises", "Medical Rehab", "CrossFit Boxes"].map(tag => (
                  <span key={tag} className="text-[11px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-full bg-[#FF6B00]/10 border border-[#FF6B00]/20 text-[#FF6B00]">{tag}</span>
                ))}
              </div>
              <a href="/p2p-website/P2P-Enterprise-White-Label-Partnership-Package.docx" download="P2P-Enterprise-White-Label-Partnership-Package.docx" className="inline-flex items-center gap-2 text-sm font-bold text-[#FF6B00] hover:underline">
                <Download className="w-4 h-4" />Download Updated Partnership Package
              </a>
            </motion.div>

            <motion.div initial={{ opacity: 0, x: 24 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.18 }} className="space-y-5">

              {/* ── Boutique card ── */}
              <div className={`${cardBg} border rounded-3xl overflow-hidden`}
                style={{ boxShadow: isDark ? "0 0 0 1px rgba(255,107,0,0.14), 0 20px 50px rgba(0,0,0,0.55)" : "0 20px 50px rgba(0,0,0,0.09), 0 0 0 1px rgba(255,107,0,0.08)" }}>
                <div className="px-7 py-6 text-center" style={{ background: "linear-gradient(135deg,#FF6B00 0%,#ff4500 100%)" }}>
                  <div className="text-white/80 text-[10px] font-black uppercase tracking-widest mb-1">Boutique Gym</div>
                  <div className="text-white/60 text-[10px] font-semibold mb-3">Up to 5,000 Members</div>
                  <div className="flex items-baseline justify-center gap-1 mb-1">
                    <span className="text-6xl font-black text-white leading-none">$250</span>
                    <div className="text-white/70 text-base font-bold">/mo</div>
                  </div>
                  <p className="text-white/75 text-xs font-semibold">Small boutique gyms · Up to 5,000 members</p>
                </div>
                <div className="px-7 py-5 space-y-4">
                  <form onSubmit={handleTryDemo} className="space-y-3">
                    <div>
                      <label className={`block text-[11px] font-black uppercase tracking-widest mb-2 ${subColor}`}>Your Work Email</label>
                      <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="redacted-21a2772a4bca@example.invalid"
                        className={`w-full h-[58px] border rounded-xl px-4 text-[15px] font-medium focus:outline-none focus:ring-2 focus:ring-[#FF6B00]/[0.12] transition-all duration-200 ${inputBg}`} />
                    </div>
                    {error && <p className="text-red-500 text-sm font-semibold">{error}</p>}
                    <motion.button type="submit" whileTap={{ scale: 0.97 }} whileHover={{ scale: 1.015 }} disabled={loading || !email.trim()}
                      className="w-full text-white py-4 rounded-xl font-black text-base flex items-center justify-center gap-2.5 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      style={{ background: "linear-gradient(135deg,#FF6B00,#ff4500)", boxShadow: "0 10px 36px rgba(255,107,0,0.5), 0 0 0 1px rgba(255,107,0,0.3)" }}>
                      {loading
                        ? <><span className="animate-spin w-5 h-5 border-2 border-white/30 border-t-white rounded-full" />Processing…</>
                        : <>Get Your Gym Listed — $250/mo <ArrowRight className="w-4 h-4" /></>}
                    </motion.button>
                  </form>
                  <div className={`flex items-center justify-center gap-4 text-[10px] ${subColor}`}>
                    <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-[#FF6B00]" />Clover onboarding</span>
                    <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-[#FF6B00]" />Instant access</span>
                    <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-[#FF6B00]" />Cancel anytime</span>
                  </div>
                </div>
              </div>

              {/* ── Franchise / Large Gym card ── */}
              <div className={`border rounded-3xl overflow-hidden ${isDark ? "bg-gray-900 border-white/10" : "bg-gray-950 border-gray-800"}`}
                style={{ boxShadow: isDark ? "0 0 0 1px rgba(255,255,255,0.06), 0 20px 50px rgba(0,0,0,0.7)" : "0 20px 50px rgba(0,0,0,0.22), 0 0 0 1px rgba(255,255,255,0.04)" }}>
                <div className="px-7 py-6 text-center" style={{ background: "linear-gradient(135deg,#1a1a2e 0%,#0f0f1a 100%)", borderBottom: "1px solid rgba(255,107,0,0.18)" }}>
                  <div className="text-[#FF6B00] text-[10px] font-black uppercase tracking-widest mb-1">Franchise / Large Gym</div>
                  <div className="text-white/40 text-[10px] font-semibold mb-3">5,000+ Members</div>
                  <div className="flex items-baseline justify-center gap-3 mb-1">
                    <a
                      href={`${BASE}enroll/enterprise-core`}
                      className="text-center rounded-xl px-3 py-2 transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[#FF6B00]"
                      aria-label="Checkout with Clover for Enterprise Starter at $49.99 per month"
                    >
                      <span className="text-4xl font-black text-white leading-none">$49.99</span>
                      <div className="text-white/50 text-xs font-bold">Starter</div>
                    </a>
                    <div className="text-white/30 text-2xl font-light">|</div>
                    <a
                      href={`${BASE}enroll/enterprise-elite`}
                      className="text-center rounded-xl px-3 py-2 transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[#FF6B00]"
                      aria-label="Checkout with Clover for Enterprise Pro at $305.99 per month"
                    >
                      <span className="text-4xl font-black text-[#FF6B00] leading-none">$305.99</span>
                      <div className="text-[#FF6B00]/70 text-xs font-bold">Pro</div>
                    </a>
                  </div>
                  <p className="text-white/50 text-xs font-semibold">Large gyms &amp; franchises · 5,000+ members · /mo</p>
                </div>
                <div className="px-7 pt-6">
                  <div id="enterprise-video-player" className="overflow-hidden rounded-2xl border border-[#FF6B00]/30 bg-black shadow-[0_14px_36px_rgba(0,0,0,0.45)]">
                    <PlayPromptVideo
                      src="/p2p-website/enterprise-explainer.mp4"
                      poster="/p2p-website/enterprise-pricing-49-305.png"
                      className="block w-full aspect-video object-cover"
                      label="P2P FitTech AI enterprise partnership explainer"
                    />
                  </div>
                  <p className="mt-2 text-center text-white/45 text-[10px] font-semibold">
                    Watch the 30-second enterprise partnership overview
                  </p>
                </div>
                <div className="px-7 py-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <a href={`${BASE}enroll/enterprise-core`}
                      className="flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-3 py-4 text-center text-sm font-black text-white transition-all hover:border-[#FF6B00] hover:bg-[#FF6B00]/10">
                      Starter — $49.99 <ArrowRight className="w-4 h-4" />
                    </a>
                    <a href={`${BASE}enroll/enterprise-elite`}
                      className="flex items-center justify-center gap-2 rounded-xl bg-[#FF6B00] px-3 py-4 text-center text-sm font-black text-white transition-all hover:bg-[#e86100]">
                      Pro — $305.99 <ArrowRight className="w-4 h-4" />
                    </a>
                  </div>
                  <p className="text-center text-white/35 text-[10px]">Secure Clover checkout · Start gym onboarding after payment</p>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-px bg-white/8" />
                    <span className="text-white/30 text-[10px] font-bold uppercase tracking-widest">partner deck</span>
                    <div className="flex-1 h-px bg-white/8" />
                  </div>
                  <a href="/p2p-website/P2P-Enterprise-White-Label-Partnership-Package.docx" download="P2P-Enterprise-White-Label-Partnership-Package.docx"
                    className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-sm border transition-all border-[#FF6B00]/30 text-[#FF6B00] hover:bg-[#FF6B00]/10 hover:border-[#FF6B00]/60">
                    <FileText className="w-4 h-4" />Download Partnership Package<Download className="w-3.5 h-3.5 ml-auto" />
                  </a>
                  <p className="text-center text-white/30 text-[10px]">Licensing tiers · Break-even windows · Buyer's agreement</p>
                </div>
              </div>

            </motion.div>
          </div>
  
      </div>

      {/* ── Gym screenshot lightbox ── */}
      <AnimatePresence>
        {gymImgOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[999] flex items-center justify-center p-4"
            style={{ background: "rgba(0,0,0,0.88)", backdropFilter: "blur(10px)" }}
            onClick={() => setGymImgOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.82, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.82, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              className="relative max-w-sm w-full"
              onClick={e => e.stopPropagation()}
            >
              <div
                className="rounded-[32px] overflow-hidden shadow-2xl"
                style={{
                  border: "3px solid rgba(255,107,0,0.7)",
                  boxShadow: "0 0 0 1px rgba(255,107,0,0.3), 0 40px 100px rgba(0,0,0,0.7), 0 0 160px rgba(255,107,0,0.25)",
                }}
              >
                <img
                  src="/p2p-website/images/member-view-screenshot.jpg"
                  alt="P2P FitTech AI — Select Your Gym screen"
                  className="w-full block"
                  draggable={false}
                  loading="lazy" decoding="async"
                />
              </div>
              <button
                onClick={() => setGymImgOpen(false)}
                className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-white text-black flex items-center justify-center shadow-lg hover:bg-gray-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
              <p className="text-center text-white/50 text-xs mt-4">Tap anywhere outside to close</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Owner dashboard lightbox ── */}
      <AnimatePresence>
        {ownerImgOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[999] flex items-center justify-center p-4"
            style={{ background: "rgba(0,0,0,0.88)", backdropFilter: "blur(10px)" }}
            onClick={() => setOwnerImgOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.82, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.82, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              className="relative w-full max-w-2xl"
              onClick={e => e.stopPropagation()}
            >
              <div
                className="rounded-2xl overflow-hidden shadow-2xl"
                style={{
                  border: "2px solid rgba(255,107,0,0.5)",
                  boxShadow: "0 0 0 1px rgba(255,107,0,0.2), 0 40px 100px rgba(0,0,0,0.7), 0 0 120px rgba(255,107,0,0.15)",
                }}
              >
                <img
                  src="/p2p-website/images/owner-dashboard-screenshot.jpg"
                  alt="P2P FitTech AI — Gym Owner Dashboard"
                  className="w-full block"
                  draggable={false}
                  loading="lazy" decoding="async"
                />
              </div>
              <button
                onClick={() => setOwnerImgOpen(false)}
                className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-white text-black flex items-center justify-center shadow-lg hover:bg-gray-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
              <p className="text-center text-white/50 text-xs mt-4">Tap anywhere outside to close</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

// ── App Phone Slideshow Component ─────────────────────────────────────────────
function AppPhoneSlideshow({ base }: { base: string }) {
  const screens = [
    { src: "app-screen-trainers.jpeg",  label: "1,050 Elite Trainers" },
    { src: "app-screens-all.jpeg",      label: "Full Platform Overview" },
    { src: "app-screen-dashboard.jpeg", label: "AI Insights & Memory" },
    { src: "app-screen-watch.jpeg",     label: "Apple Watch Connected" },
  ];
  const [active, setActive] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setActive(i => (i + 1) % screens.length), 2800);
    return () => clearInterval(t);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, x: 30 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true }}
      className="flex-shrink-0 flex flex-col items-center gap-6"
    >
      {/* Phone frame */}
      <div className="relative w-[230px]">
        <div
          className="relative rounded-[40px] overflow-hidden shadow-2xl"
          style={{ border: "5px solid rgba(255,255,255,0.12)", aspectRatio: "9/19", background: "#111" }}
        >
          {/* Notch */}
          <div className="absolute top-3 left-1/2 -translate-x-1/2 w-20 h-4 bg-black rounded-full z-10" />
          {/* Screen slides */}
          <AnimatePresence mode="wait">
            <motion.img
              key={screens[active].src}
              src={`${base}${screens[active].src}`}
              alt={screens[active].label}
              className="absolute inset-0 w-full h-full object-cover object-top"
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.5 }}
            />
          </AnimatePresence>
          {/* Bottom label overlay */}
          <div className="absolute bottom-0 inset-x-0 px-4 py-4 z-10" style={{ background: "linear-gradient(to top, rgba(0,0,0,0.8), transparent)" }}>
            <p className="text-white text-xs font-bold text-center">{screens[active].label}</p>
          </div>
          {/* Glow */}
          <div className="absolute inset-[-20px] bg-[#FF6B00] opacity-[0.12] blur-[50px] rounded-full -z-10" />
        </div>
      </div>

      {/* Dot indicators */}
      <div className="flex gap-2">
        {screens.map((_, i) => (
          <button
            key={i}
            onClick={() => setActive(i)}
            className="rounded-full transition-all duration-300"
            style={{
              width: i === active ? 24 : 8,
              height: 8,
              background: i === active ? "#FF6B00" : "rgba(255,255,255,0.2)",
            }}
          />
        ))}
      </div>
    </motion.div>
  );
}

// ── Private Training onboarding — no payment is collected here ───────────────
function PrivateTrainingSection() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [show4kOptions, setShow4kOptions] = useState(false);
  const [show8kOptions, setShow8kOptions] = useState(false);
  const API = import.meta.env.BASE_URL?.replace(/\/p2p-website\/?$/, "") || "";

  function checkout(tier: string) {
    if (!email || !/\S+@\S+\.\S+/.test(email)) { setError("Please enter a valid email."); return; }
    setError("");
    setLoading(tier);
    window.location.href = `mailto:redacted-e6a0fe67af99@example.invalid?subject=Clover%20onboarding%20request%20(${encodeURIComponent(tier)})&body=${encodeURIComponent(`Please help me get started with ${tier}. My email is ${email}.`)}`;
    setLoading(null);
  }

  return (
    <section className="py-6 border-t border-gray-100" style={{ background: "#fafafa" }}>
      <div className="max-w-sm mx-auto px-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gray-300 text-center mb-3">Private Training</p>
        <input
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="Your email"
          className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 focus:outline-none focus:border-gray-400 bg-white text-gray-700 mb-2"
        />
        {error && <p className="text-[11px] text-red-400 mb-2">{error}</p>}
        <div className="flex gap-2">
          <button
            onClick={() => checkout("personal_training")}
            disabled={!!loading}
            className="flex-1 py-2 text-xs font-bold rounded-lg border border-gray-300 text-gray-500 hover:bg-gray-100 transition-colors disabled:opacity-40"
          >
            {loading === "personal_training" ? "Loading…" : "$2,000 Session"}
          </button>
          <button
            onClick={() => setShow4kOptions(v => !v)}
            disabled={!!loading}
            className="flex-1 py-2 text-xs font-bold rounded-lg border border-gray-300 text-gray-500 hover:bg-gray-100 transition-colors disabled:opacity-40"
          >
            $4,000 Package
          </button>
        </div>
        {show4kOptions && (
          <div className="flex gap-2 mt-2">
            <button
              onClick={() => checkout("personal_training_4k")}
              disabled={!!loading}
              className="flex-1 py-2 text-xs font-bold rounded-lg bg-gray-900 text-white hover:bg-black transition-colors disabled:opacity-40"
            >
              {loading === "personal_training_4k" ? "Opening contact…" : "Contact for Clover setup"}
            </button>
            <button
              onClick={() => checkout("personal_training_4k")}
              disabled={!!loading}
              className="flex-1 py-2 text-xs font-bold rounded-lg border border-emerald-400 text-emerald-600 hover:bg-emerald-50 transition-colors disabled:opacity-40"
            >
              {loading === "personal_training_4k" ? "Opening contact…" : "Contact for Clover setup"}
            </button>
          </div>
        )}
        <button
          onClick={() => setShow8kOptions(v => !v)}
          disabled={!!loading}
          className="w-full mt-2 py-2 text-xs font-bold rounded-lg border border-gray-300 text-gray-500 hover:bg-gray-100 transition-colors disabled:opacity-40"
        >
          $8,000 Premium Package
        </button>
        {show8kOptions && (
          <div className="flex gap-2 mt-2">
            <button
              onClick={() => checkout("personal_training_8k")}
              disabled={!!loading}
              className="flex-1 py-2 text-xs font-bold rounded-lg bg-gray-900 text-white hover:bg-black transition-colors disabled:opacity-40"
            >
              {loading === "personal_training_8k" ? "Opening contact…" : "Contact for Clover setup"}
            </button>
            <button
              onClick={() => checkout("personal_training_8k")}
              disabled={!!loading}
              className="flex-1 py-2 text-xs font-bold rounded-lg border border-emerald-400 text-emerald-600 hover:bg-emerald-50 transition-colors disabled:opacity-40"
            >
              {loading === "personal_training_8k" ? "Opening contact…" : "Contact for Clover setup"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default function Home() {
  const [activeFeatureTab, setActiveFeatureTab] = useState(0);
  const [demoOpen, setDemoOpen] = useState(false);
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [modalTier, setModalTier] = useState<string>("three_months");
  const [successTier, setSuccessTier] = useState<string | null>(null);
  const [successCode, setSuccessCode] = useState<string | null>(null);
  const [successProcessing, setSuccessProcessing] = useState(false);
  const [heroSlide, setHeroSlide] = useState(0);
  const [heroFade, setHeroFade] = useState(true);
  const [fitnessSlide, setFitnessSlide] = useState(0);
  const [fitnessFade, setFitnessFade] = useState(true);
  const [trainerGalleryOpen, setTrainerGalleryOpen] = useState(false);
  const [gymImgOpen, setGymImgOpen] = useState(false);
  const [websiteViews, setWebsiteViews] = useState<{ total: number; today: number } | null>(null);
  const [appCounts, setAppCounts] = useState<{ users: number; trainers: number } | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setHeroFade(false);
      setTimeout(() => {
        setHeroSlide(prev => (prev + 1) % HERO_SLIDES.length);
        setHeroFade(true);
      }, 400);
    }, 2800);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const refreshAppCounts = () => {
      fetch("/api/v1/public/stats")
        .then(response => response.ok ? response.json() : Promise.reject())
        .then(response => {
          const data = response?.data ?? {};
          const users = Number(data.liveUserCount);
          const trainers = Number(data.activeTrainerProfiles);
          if (Number.isFinite(users) && Number.isFinite(trainers)) {
            setAppCounts({ users, trainers });
          }
        })
        .catch(() => {});
    };
    refreshAppCounts();
    const interval = window.setInterval(refreshAppCounts, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setFitnessFade(false);
      setTimeout(() => {
        setFitnessSlide(prev => (prev + 1) % FITNESS_SLIDES.length);
        setFitnessFade(true);
      }, 400);
    }, 2600);
    return () => clearInterval(interval);
  }, []);

  const openModal = (tier?: string) => {
    if (tier === "annual") { window.location.href = `${import.meta.env.BASE_URL}enroll/annual`; return; }
    window.location.href = `${import.meta.env.BASE_URL}enroll`;
  };
  const { isDark } = useTheme();
  const logoSrc = `${BASE}images/p2p-logo.jpeg`;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("waitlist") === "success") {
      const tier = params.get("tier") || "early_access";
      window.history.replaceState({}, "", window.location.pathname);
      if (params.get("session_id")) {
        // Payment status is confirmed directly by the Clover onboarding team.
        setSuccessTier(tier);
        setSuccessProcessing(true);
      } else {
        // No session_id in URL (old flow) — don't show code
      }
    }
  }, []);

  useEffect(() => {
    const sectionId = window.location.hash.slice(1);
    if (!sectionId) return;
    const timer = window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: "auto", block: "start" });
    }, 250);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const API = import.meta.env.BASE_URL?.replace(/\/p2p-website\/?$/, "") || "";
    const refreshCounter = () => {
      fetch(`${API}/api/analytics/saas/public-stats`)
        .then(response => response.ok ? response.json() : Promise.reject())
        .then(data => {
          const total = Number(data?.total_page_views);
          const today = Number(data?.views_today);
          if (Number.isFinite(total) && Number.isFinite(today)) {
            setWebsiteViews({ total, today });
          }
        })
        .catch(() => {});
    };

    fetch(`${API}/api/analytics/saas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event_type: "page_view", page: "/home", user_id: null }),
    }).finally(refreshCounter);
    const interval = window.setInterval(refreshCounter, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const featureTabs = [
    {
      id: "create",
      title: "Create",
      icon: <Plus className="w-5 h-5" />,
      desc: "Build personalized training or rehabilitation programs in seconds using AI that adapts to goals, injuries, equipment access, and performance history.",
      bullets: ["AI-generated workouts", "Body-area targeting", "Progressive overload logic"]
    },
    {
      id: "assign",
      title: "Assign",
      icon: <Users className="w-5 h-5" />,
      desc: "Instantly deploy plans to individuals, groups, facilities, or remote clients. Programs update automatically as users progress or regress.",
      bullets: ["Client & facility assignment", "Tier-based difficulty", "Remote delivery"]
    },
    {
      id: "track",
      title: "Track",
      icon: <Activity className="w-5 h-5" />,
      desc: "Monitor workouts, compliance, recovery, and engagement in real time. Data is logged automatically — no spreadsheets, no guesswork.",
      bullets: ["Workout completion logs", "Performance trends", "Compliance monitoring"]
    },
    {
      id: "adjust",
      title: "Adjust",
      icon: <Settings className="w-5 h-5" />,
      desc: "The system refines programs based on performance, pain signals, missed sessions, or plateau detection — without manual reprogramming.",
      bullets: ["Auto-adjusting intensity", "Recovery-aware logic", "Injury-safe modifications"]
    }
  ];

  // Theme-aware class helpers
  const heroBg = isDark ? "bg-[#0a0e14]" : "bg-background";
  const bodyBg = isDark ? "bg-[#0a0e14]" : "bg-background";
  const altBg = isDark ? "bg-[#0d1117]" : "bg-gray-50/80";
  const cardBg = isDark ? "bg-[#12161d] border-white/5" : "bg-white border-gray-200/80";
  const cardBgHover = isDark
    ? "hover:border-[#FF6B00]/20"
    : "hover:border-[#FF6B00]/30 hover:shadow-md";
  const headingColor = isDark ? "text-white" : "text-gray-900";
  const subColor = isDark ? "text-gray-400" : "text-gray-600";
  const mutedColor = isDark ? "text-gray-500" : "text-gray-400";
  const badgeBg = isDark
    ? "border-[#FF6B00]/30 bg-[#FF6B00]/10"
    : "border-[#FF6B00]/25 bg-[#FF6B00]/8";
  const tickerBg = isDark ? "bg-[#0d1117] border-white/5" : "bg-gray-900 border-white/5";
  const tabActive = isDark
    ? "bg-[#FF6B00]/10 border-[#FF6B00]/25 glow-border-orange"
    : "bg-[#FF6B00]/8 border-[#FF6B00]/30 shadow-sm";
  const tabInactive = isDark
    ? "bg-transparent border-white/[0.06] hover:bg-white/[0.04] hover:border-white/10"
    : "bg-transparent border-[rgba(0,0,0,0.06)] hover:bg-orange-50/30 hover:border-[#FF6B00]/15";
  const tableCardBg = isDark ? "bg-[#12161d] border-white/5" : "bg-white border-gray-200";
  const tableRowHover = isDark ? "hover:bg-[#FF6B00]/[0.03]" : "hover:bg-orange-50/40";
  const tableRowBorder = isDark ? "border-white/5" : "border-gray-100";
  const tableCellText = isDark ? "text-gray-300" : "text-gray-700";
  const tableSubText = isDark ? "text-gray-500" : "text-gray-500";
  const watchDemoBtnClass = isDark
    ? "border border-white/15 text-gray-300 hover:border-[#FF6B00]/60 hover:text-[#FF6B00] hover:bg-[#FF6B00]/5 hover:shadow-[0_0_20px_rgba(255,107,0,0.15)]"
    : "border border-gray-300 text-gray-700 hover:border-[#FF6B00]/50 hover:text-[#FF6B00] hover:bg-[#FF6B00]/5 hover:shadow-[0_0_18px_rgba(255,107,0,0.12)]";
  const ctaBg = isDark ? "bg-[#0d1117]" : "bg-gray-900";
  const inputClass = isDark
    ? "bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:ring-[#FF6B00]/50 focus:border-[#FF6B00]/30"
    : "bg-white/10 border-white/20 text-white placeholder:text-gray-300 focus:ring-[#FF6B00]/50 focus:border-[#FF6B00]/40";

  return (
    <div className={`min-h-screen ${bodyBg} text-foreground font-sans overflow-x-hidden`}>
      <TrialBanner />
      <Navbar />

      {/* Watch Demo Modal */}
      <AnimatePresence>
        {demoOpen && <WatchDemoModal onClose={() => setDemoOpen(false)} />}
      </AnimatePresence>

      {/* AI Trainer Gallery Modal */}
      <AnimatePresence>
        {trainerGalleryOpen && (
          <TrainerGalleryModal
            onClose={() => setTrainerGalleryOpen(false)}
            openModal={() => { setTrainerGalleryOpen(false); openModal(); }}
          />
        )}
      </AnimatePresence>

      {/* Get Started Modal */}
      <AnimatePresence>
        {waitlistOpen && (
          <WaitlistModal
            onClose={() => setWaitlistOpen(false)}
            onSuccess={(plan) => { setWaitlistOpen(false); setSuccessTier(plan); }}
          />
        )}
      </AnimatePresence>

      {/* Waitlist Success */}
      <AnimatePresence>
        {successTier && <WaitlistSuccess tier={successTier} accessCode={successCode} processing={successProcessing} onClose={() => { setSuccessTier(null); setSuccessCode(null); setSuccessProcessing(false); }} />}
      </AnimatePresence>

      {/* 1. HERO */}
      {/* ── MOBILE HERO ── */}
      <section className="lg:hidden relative bg-white overflow-hidden">
        <div className="relative w-full" style={{ height: "100svh", minHeight: 560 }}>
          {/* Full-bleed trainer photos */}
          {HERO_SLIDES.map((slide, i) => (
            <img
              key={slide.img}
              src={`${BASE}images/${slide.img}`}
              alt={slide.name}
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : "low"}
              decoding={i === 0 ? "sync" : "async"}
              className="absolute inset-0 w-full h-full object-cover object-top"
              style={{
                opacity: i === heroSlide ? (heroFade ? 1 : 0) : 0,
                transition: "opacity 0.4s ease-in-out",
                zIndex: i === heroSlide ? 1 : 0,
              }}
            />
          ))}

          {/* Gradient: top fade for navbar readability */}
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/50 to-transparent" style={{ zIndex: 5 }} />
          {/* Gradient: bottom fade — headline lives here */}
          <div className="absolute inset-x-0 bottom-0 h-[65%] bg-gradient-to-t from-black via-black/85 to-transparent" style={{ zIndex: 5 }} />

          {/* Slide dots — top-right */}
          <div className="absolute top-[72px] right-4 flex flex-col items-center gap-1.5" style={{ zIndex: 10 }}>
            {HERO_SLIDES.map((_, i) => (
              <button
                key={i}
                onClick={() => { setHeroFade(false); setTimeout(() => { setHeroSlide(i); setHeroFade(true); }, 300); }}
                className={`rounded-full transition-all duration-300 ${i === heroSlide ? "h-6 w-2 bg-[#FF6B00]" : "h-2 w-2 bg-white/40 hover:bg-white/70"}`}
              />
            ))}
          </div>

          {/* Headline + CTA overlaid on photo, anchored to bottom */}
          <div className="absolute inset-x-0 bottom-0 px-5 pb-8 pt-10" style={{ zIndex: 10 }}>
            {websiteViews && (
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/45 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-white backdrop-blur-sm">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                Live · {websiteViews.total.toLocaleString()} views
                {appCounts ? ` · ${appCounts.users.toLocaleString()} app users · ${appCounts.trainers.toLocaleString()} trainers` : ""}
              </div>
            )}
            {/* Trainer name pill */}
            <div key={heroSlide} style={{ animation: "fadeSlideUp 0.5s ease" }}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 mb-3">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF6B00] animate-pulse" />
              <span className="text-white text-[11px] font-bold">{HERO_SLIDES[heroSlide].name}</span>
              <span className="text-white/50 text-[11px]">·</span>
              <span className="text-[#FF6B00] text-[11px] font-semibold">{HERO_SLIDES[heroSlide].role}</span>
            </div>

            <h1 className="text-[2.6rem] font-black text-white tracking-tight leading-[0.93] mb-5">
              Stop Managing.<br />
              <span className="text-[#FF6B00]">Start Coaching.</span>
            </h1>
            <p className="text-white/70 text-sm font-medium leading-relaxed mb-8">
              AI coaching, real-time tracking, and intelligent recovery — all in one platform.
            </p>

            {/* 🔥 FREE ACCESS — fire CTA */}
            <a
              href={`${import.meta.env.BASE_URL}enroll/trial`}
              className="fire-btn w-full font-black py-5 rounded-2xl text-xl flex items-center justify-center gap-3 mb-3 active:scale-[0.98] no-underline"
              style={{ border: "2px solid rgba(255,107,0,0.4)" }}
            >
              <span style={{ fontSize: "1.25rem" }}>🔥</span>
              Get Free Access
              <span style={{ fontSize: "1.25rem" }}>🔥</span>
            </a>

            {/* CTA button */}
            <button
              onClick={() => openModal()}
              className="w-full text-white font-black py-4 rounded-xl text-base flex items-center justify-center gap-2 mb-4 active:scale-[0.98] transition-all"
              style={{
                background: "linear-gradient(135deg, #FF6B00 0%, #ff8c00 100%)",
                boxShadow: "0 8px 32px rgba(255,107,0,0.5)",
              }}
            >
              <Zap className="w-4 h-4" fill="currentColor" />
              Get My AI Trainer — $19.99
            </button>

            {/* Meet AI Trainers — full-width pill button */}
            <button
              onClick={() => setTrainerGalleryOpen(true)}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-white/20 bg-white/8 backdrop-blur-sm text-white text-sm font-bold hover:bg-white/15 hover:border-[#FF6B00]/50 transition-all active:scale-[0.98] mb-3"
            >
              <Users className="w-4 h-4 text-[#FF6B00]" />
              Meet Your AI Trainers
              <ChevronRight className="w-4 h-4 text-[#FF6B00]" />
            </button>

            {/* 1,000+ Trainers badge — mobile */}
            <div className="flex items-center justify-center mb-3">
              <div className="flex flex-col items-center">
                <span
                  className="font-black leading-none"
                  style={{
                    fontSize: "3.6rem",
                    letterSpacing: "-0.03em",
                    color: "rgba(255,255,255,0.92)",
                    textShadow: "0 0 28px rgba(255,107,0,0.45), 0 0 60px rgba(255,107,0,0.18)",
                  }}
                >
                  1,000+
                </span>
                <span className="text-[#FF6B00] text-[9px] font-black uppercase tracking-widest mt-1 text-center">
                  Real Personal Trainers Active &amp; Ready
                </span>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FF6B00] animate-ping" />
                  <span className="text-[#FF6B00] text-[10px] font-black uppercase tracking-wider">Now Live</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-white/40 text-[10px]">Cancel anytime · Clover secured</span>
              <button onClick={() => setDemoOpen(true)} className="flex items-center gap-1 text-white/50 text-[10px] font-bold hover:text-white/80 transition-colors">
                <PlayCircle className="w-3 h-3" /> Watch Demo
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── DESKTOP HERO: true 2-column layout ── */}
      <section className="hidden lg:block relative bg-white">
        {/* Background glows */}
        <div className="absolute top-10 right-0 w-[700px] h-[600px] bg-[#FF6B00] opacity-[0.04] blur-[140px] rounded-full pointer-events-none" />
        <div className="absolute top-32 left-0 w-[400px] h-[400px] bg-orange-100 opacity-40 blur-[100px] rounded-full pointer-events-none" />

        <div className="page-container pt-[140px] pb-20">
          <div className="grid grid-cols-2 xl:grid-cols-[54%_46%] gap-16 xl:gap-24 items-center" style={{ minHeight: "calc(100vh - 80px)" }}>

              {/* ─── LEFT: copy + CTA ─── */}
              <div className="flex flex-col justify-center py-12 xl:py-16">
                {websiteViews && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-7 inline-flex w-fit items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-black uppercase tracking-wider text-emerald-700"
                  >
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                    </span>
                    Live · {websiteViews.total.toLocaleString()} views
                    {appCounts ? ` · ${appCounts.users.toLocaleString()} app users · ${appCounts.trainers.toLocaleString()} trainers` : ""}
                  </motion.div>
                )}
                <motion.h1
                  initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.08 }}
                  className="text-[3.75rem] lg:text-[4.5rem] xl:text-[5.5rem] font-black text-black tracking-[-0.03em] leading-[0.9] mb-10"
                >
                  Stop<br />Managing.<br />
                  <span className="text-[#FF6B00]">Start<br />Coaching.</span>
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.18 }}
                  className="text-xl text-gray-500 font-medium leading-[1.9] mb-12 max-w-lg"
                >
                  Replace manual programming and scattered tools with adaptive AI coaching, real-time tracking, and intelligent recovery — all in one platform.
                </motion.p>

                {/* PRICE CARD */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.24 }}
                  className="rounded-3xl overflow-hidden mb-8 max-w-lg"
                  style={{ background: "#ffffff", border: "2px solid rgba(255,107,0,0.35)", boxShadow: "0 12px 60px rgba(255,107,0,0.18), 0 4px 16px rgba(0,0,0,0.08)" }}
                >
                  <div className="flex items-center justify-between px-7 pt-5 pb-4 border-b border-orange-100">
                    <div className="flex items-center gap-2.5">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF6B00] opacity-75" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#FF6B00]" />
                      </span>
                      <span className="text-[#FF6B00] text-xs font-black tracking-widest uppercase">Personal AI Trainer</span>
                    </div>
                    <span className="text-xs font-black text-gray-400 uppercase tracking-widest">3 Months</span>
                  </div>
                  <div className="px-7 pt-6 pb-6">
                    <div className="flex items-end gap-5 mb-6">
                      <div>
                        <div className="text-gray-400 text-sm font-bold line-through mb-1">$150+ / 3 mo</div>
                        <div className="font-black leading-none text-[4.5rem]" style={{ color: "#FF6B00" }}>$19.99</div>
                      </div>
                      <div className="pb-2">
                        <div className="bg-[#FF6B00] text-white text-xs font-black px-3 py-1.5 rounded-full uppercase tracking-wide mb-1.5">87% OFF</div>
                        <div className="text-gray-500 text-sm font-semibold">vs in-person trainer</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-y-3 gap-x-4 mb-7">
                      {["AI-matched trainer","Goal-based workouts","Memory-powered coaching","Real-time progress tracking","3 months full access","Access code on purchase"].map(f => (
                        <div key={f} className="flex items-center gap-2 text-gray-700 text-sm font-semibold">
                          <div className="w-4 h-4 rounded-full bg-[#FF6B00] flex items-center justify-center shrink-0">
                            <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={4}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                          </div>
                          {f}
                        </div>
                      ))}
                    </div>
                    {/* 🔥 FREE ACCESS — fire CTA */}
                    <a
                      href={`${import.meta.env.BASE_URL}enroll/trial`}
                      className="fire-btn w-full font-black py-6 rounded-2xl text-2xl flex items-center justify-center gap-3 mb-3 no-underline"
                      style={{ border: "2px solid rgba(255,107,0,0.4)" }}
                    >
                      <span>🔥</span>
                      Get Free Access
                      <span>🔥</span>
                    </a>

                    <motion.button
                      onClick={() => openModal()}
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      className="w-full text-white font-black py-5 rounded-2xl text-lg flex items-center justify-center gap-3 transition-all relative overflow-hidden"
                      style={{ background: "linear-gradient(135deg, #FF6B00 0%, #ff4500 100%)", boxShadow: "0 12px 48px rgba(255,107,0,0.55)" }}
                    >
                      <span className="absolute inset-0 rounded-2xl" style={{ background: "linear-gradient(135deg,rgba(255,255,255,0.12) 0%,transparent 60%)" }} />
                      <Zap className="w-5 h-5 relative z-10" fill="currentColor" />
                      <span className="relative z-10">Get My AI Trainer — $19.99</span>
                    </motion.button>
                    <p className="text-center text-xs text-gray-400 mt-2 font-semibold">Clover onboarding · Cancel anytime</p>
                    <button
                      onClick={() => setTrainerGalleryOpen(true)}
                      className="w-full mt-3 flex items-center justify-center gap-2 py-4 rounded-xl border border-gray-200 bg-gray-50 hover:bg-orange-50 hover:border-[#FF6B00]/30 text-gray-600 hover:text-[#FF6B00] text-base font-bold transition-all"
                    >
                      <Users className="w-4 h-4" />
                      Meet Your AI Trainers
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <div className="flex items-center justify-between mt-4">
                      <span className="text-gray-400 text-xs">Clover onboarding · Cancel anytime</span>
                      <button onClick={() => setDemoOpen(true)} className="flex items-center gap-1.5 text-gray-400 text-xs font-bold hover:text-gray-700 transition-colors">
                        <PlayCircle className="w-3.5 h-3.5" /> Watch Demo
                      </button>
                    </div>
                  </div>
                </motion.div>

                {/* App store badges */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.38 }}
                  className="flex items-center gap-3"
                >
                  <span className="text-gray-400 text-sm font-semibold">Also on:</span>
                  <a href="https://apps.apple.com/us/app/p2p-fit-tech-ai/id6757503524" target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-black bg-black text-white text-sm font-bold hover:bg-gray-900 transition-all">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
                    App Store
                  </a>
                  <a href="/p2p-website/client-app#download"
                    className="flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-black text-black text-sm font-bold hover:bg-black hover:text-white transition-all">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M3.18 23.76c.37.2.8.2 1.19 0l11.46-6.62-2.52-2.52-10.13 9.14zm14.84-8.57L5.19 7.81 3.18.24c-.07-.26 0 23.5 0 23.52l14.84-8.57zm-3.21-5.57L3.37.24C3.18.14 2.96.18 2.79.3L15.31 11.3l-.5-.68zM20.82 11l-3.21-1.86-2.82 2.82 2.82 2.82 3.24-1.87c.92-.53.92-1.38-.03-1.91z"/></svg>
                    Google Play
                  </a>
                </motion.div>
              </div>

              {/* ─── RIGHT: Trainer photo ─── */}
              <motion.div
                initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, delay: 0.2 }}
                className="flex flex-col items-center justify-center h-full py-8"
              >
                <div className="relative w-full max-w-[460px] xl:max-w-[520px] aspect-[3/4] rounded-3xl overflow-hidden"
                  style={{
                    boxShadow: "0 32px 80px rgba(0,0,0,0.18), 0 8px 24px rgba(255,107,0,0.10)",
                    border: "1px solid rgba(255,107,0,0.12)",
                  }}
                >
                  {HERO_SLIDES.map((slide, i) => (
                    <img
                      key={slide.img}
                      src={`${BASE}images/${slide.img}`}
                      alt={slide.name}
                      loading={i === 0 ? "eager" : "lazy"}
                      fetchPriority={i === 0 ? "high" : "low"}
                      decoding={i === 0 ? "sync" : "async"}
                      className="absolute inset-0 w-full h-full object-cover object-top"
                      style={{
                        opacity: i === heroSlide ? (heroFade ? 1 : 0) : 0,
                        transition: "opacity 0.4s ease-in-out",
                        zIndex: i === heroSlide ? 1 : 0,
                      }}
                    />
                  ))}
                  {/* Bottom name overlay */}
                  <div className="absolute inset-x-0 bottom-0 px-6 py-5 z-10"
                    style={{ background: "linear-gradient(to top, rgba(0,0,0,0.75) 0%, transparent 100%)" }}
                  >
                    <div key={heroSlide} style={{ animation: "fadeSlideUp 0.5s ease" }}>
                      <p className="text-white font-black text-lg leading-tight">{HERO_SLIDES[heroSlide].name}</p>
                      <p className="text-[#FF6B00] font-bold text-sm mt-0.5">{HERO_SLIDES[heroSlide].role}</p>
                    </div>
                  </div>
                  {/* Elite label top-left */}
                  <div className="absolute top-4 left-4 z-10 px-3 py-1.5 rounded-full bg-black/40 backdrop-blur-sm border border-white/20">
                    <p className="text-white text-[10px] font-black tracking-widest uppercase">Elite AI Coaching</p>
                  </div>
                </div>

                {/* Slide dots */}
                <div className="flex items-center gap-2.5 mt-5">
                  {HERO_SLIDES.map((_, i) => (
                    <button key={i}
                      onClick={() => { setHeroFade(false); setTimeout(() => { setHeroSlide(i); setHeroFade(true); }, 300); }}
                      className={`rounded-full transition-all duration-300 ${i === heroSlide ? "w-7 h-2 bg-[#FF6B00]" : "w-2 h-2 bg-gray-300 hover:bg-gray-400"}`}
                    />
                  ))}
                </div>

                {/* 1,000+ Trainers badge — desktop */}
                <div className="mt-6 flex flex-col items-center">
                  <span
                    className="font-black leading-none"
                    style={{
                      fontSize: "clamp(3.8rem, 6.5vw, 5.2rem)",
                      letterSpacing: "-0.03em",
                      color: "rgba(255,255,255,0.92)",
                      textShadow: "0 0 35px rgba(255,107,0,0.5), 0 0 70px rgba(255,107,0,0.2)",
                    }}
                  >
                    1,000+
                  </span>
                  <span className="text-[#FF6B00] text-[11px] font-black uppercase tracking-widest mt-1.5 text-center">
                    Real Personal Trainers Active &amp; Ready
                  </span>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="w-2 h-2 rounded-full bg-[#FF6B00] animate-ping" />
                    <span className="text-[#FF6B00] text-xs font-black uppercase tracking-widest">Now Live on Platform</span>
                  </div>
                </div>
              </motion.div>

            </div>
          </div>

          {/* Bottom trust bar — gym marquee on white */}
          <div className="border-t border-gray-100 mt-8 bg-gray-50">
            <p className="text-center text-[10px] font-black tracking-[0.25em] uppercase pt-4 pb-3 text-[#FF6B00]">
              ✦ Trusted by Coaches At ✦
            </p>
            <div className="relative flex w-full overflow-hidden pb-5" style={{ maskImage: "linear-gradient(to right, transparent 0%, black 8%, black 92%, transparent 100%)", WebkitMaskImage: "linear-gradient(to right, transparent 0%, black 8%, black 92%, transparent 100%)" }}>
              <div className="flex whitespace-nowrap animate-marquee items-center">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="flex items-center">
                    {["Gold's Gym", "Equinox Studios", "F45 Training", "CrossFit Affiliates", "YMCA", "Planet Fitness", "Anytime Fitness", "LA Fitness"].map((brand, idx) => (
                      <div key={idx} className="flex items-center mx-10">
                        <span
                          className="text-sm font-black tracking-[0.18em] uppercase animate-glow-brand"
                          style={{ animationDelay: `${(idx * 0.4 + i * 0.1) % 3.2}s` }}
                        >
                          {brand}
                        </span>
                        <span className="ml-10 w-1.5 h-1.5 rounded-full inline-block animate-pulse" style={{ backgroundColor: "#FF6B00", opacity: 0.8 }} />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
      </section>

      {/* 2. SOCIAL PROOF TICKER — always dark for contrast */}
      <section className={`${tickerBg} border-y py-24 overflow-hidden`}>
        <div className="relative flex w-full group/hover">
          <div className="flex whitespace-nowrap animate-marquee items-center group-hover/hover:[animation-play-state:paused]">
            {[...Array(2)].map((_, i) => (
              <div key={i} className="flex items-center">
                {["1,500+ Active Programs", "98% Completion Rate", "1M+ Data Points", "2,000+ Coaches & Clinics"].map((stat, idx) => (
                  <div key={idx} className="flex items-center mx-8">
                    <span className="text-lg md:text-xl font-semibold text-white/70">{stat}</span>
                    <div className="w-1.5 h-1.5 rounded-full bg-[#FF6B00] ml-16 opacity-60"></div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* STOP LEAVING YOUR FITNESS — hero-style two-column with cycling images */}
      <section className={`py-32 lg:py-44 ${bodyBg} border-b ${isDark ? "border-white/5" : "border-gray-100"} overflow-hidden relative`}>
        <div className="absolute top-0 right-0 w-[600px] h-[500px] bg-[#FF6B00] opacity-[0.04] blur-[140px] rounded-full pointer-events-none" />
        <div className="page-container relative z-10">
          <div className="grid lg:grid-cols-[54%_46%] gap-12 lg:gap-20 items-center">

            {/* LEFT: big text — same weight/tracking as hero */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
            >
              <h2 className={`text-[3rem] lg:text-[3.75rem] xl:text-[4.5rem] font-black tracking-[-0.03em] leading-[0.9] mb-8 ${isDark ? "text-white" : "text-black"}`}>
                Stop Leaving<br />Your Fitness<br />
                <span className="text-[#FF6B00]">In Other<br />People's Hands.</span>
              </h2>

              <p className={`text-xl font-medium leading-[1.9] mb-10 max-w-lg ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                P2P FitTech AI connects directly to your{" "}
                <strong className={isDark ? "text-white" : "text-black"}>Apple Watch</strong> and{" "}
                <strong className={isDark ? "text-white" : "text-black"}>Fitbit</strong>{" "}
                — syncing your real-time biometric data to a coach built entirely around you.
              </p>

              <div className="flex items-center gap-4 flex-wrap">
                <div className={`flex items-center gap-3 px-5 py-3 rounded-xl border-2 font-black text-sm ${isDark ? "border-white/15 bg-white/5 text-white" : "border-gray-200 bg-gray-50 text-gray-900"}`}>
                  <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#FF6B00]" fill="currentColor">
                    <path d="M17 2H7C5.9 2 5 2.9 5 4v16c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-5 18c-.83 0-1.5-.67-1.5-1.5S11.17 17 12 17s1.5.67 1.5 1.5S12.83 20 12 20zm5-4H7V4h10v12z"/>
                  </svg>
                  <strong>Fitbit</strong> Connected
                </div>
                <div className={`flex items-center gap-3 px-5 py-3 rounded-xl border-2 font-black text-sm ${isDark ? "border-white/15 bg-white/5 text-white" : "border-gray-200 bg-gray-50 text-gray-900"}`}>
                  <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#FF6B00]" fill="currentColor">
                    <path d="M9 2h6l1 4H8L9 2zm-4 5h14v2H5V7zm2 3h10l-1 11H8L7 10zm5 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/>
                  </svg>
                  <strong>Apple Watch</strong> Connected
                </div>
              </div>
            </motion.div>

            {/* RIGHT: cycling images — same pattern as hero */}
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: 0.2 }}
              className="flex flex-col items-center"
            >
              <div className="relative w-full max-w-[420px] aspect-[3/4] rounded-3xl overflow-hidden"
                style={{
                  boxShadow: "0 32px 80px rgba(0,0,0,0.18), 0 8px 24px rgba(255,107,0,0.10)",
                  border: "1px solid rgba(255,107,0,0.12)",
                }}
              >
                {FITNESS_SLIDES.map((slide, i) => (
                  <img
                    key={slide.img}
                    src={`${BASE}images/${slide.img}`}
                    alt={slide.label}
                    loading={i === 0 ? "eager" : "lazy"}
                    className="absolute inset-0 w-full h-full object-cover object-top"
                    style={{
                      opacity: i === fitnessSlide ? (fitnessFade ? 1 : 0) : 0,
                      transition: "opacity 0.4s ease-in-out",
                      zIndex: i === fitnessSlide ? 1 : 0,
                    }}
                  />
                ))}

                {/* Bottom data overlay */}
                <div className="absolute inset-x-0 bottom-0 px-5 py-4 z-10"
                  style={{ background: "linear-gradient(to top, rgba(0,0,0,0.8) 0%, transparent 100%)" }}
                >
                  <div key={fitnessSlide} style={{ animation: "fadeSlideUp 0.5s ease" }}>
                    <p className="text-white font-black text-base leading-tight">{FITNESS_SLIDES[fitnessSlide].label}</p>
                    <p className="text-[#FF6B00] font-bold text-sm mt-0.5">{FITNESS_SLIDES[fitnessSlide].sub}</p>
                  </div>
                </div>

                {/* Top wearable badge */}
                <div className="absolute top-4 left-4 z-10 px-3 py-1.5 rounded-full bg-black/40 backdrop-blur-sm border border-white/20">
                  <p className="text-white text-[10px] font-black tracking-widest uppercase">⌚ Live Wearable Data</p>
                </div>
              </div>

              {/* Slide dots */}
              <div className="flex items-center gap-2.5 mt-5">
                {FITNESS_SLIDES.map((_, i) => (
                  <button key={i}
                    onClick={() => { setFitnessFade(false); setTimeout(() => { setFitnessSlide(i); setFitnessFade(true); }, 300); }}
                    className={`rounded-full transition-all duration-300 ${i === fitnessSlide ? "w-7 h-2 bg-[#FF6B00]" : "w-2 h-2 bg-gray-300 hover:bg-gray-400"}`}
                  />
                ))}
              </div>
            </motion.div>

          </div>
        </div>
      </section>

      {/* TRAIN WITH THE CEO */}
      <section id="train-ceo" className={`py-16 ${bodyBg} border-b ${isDark ? "border-white/5" : "border-gray-100"} overflow-hidden relative`}>
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute left-0 top-0 w-[500px] h-full bg-[#FF6B00] opacity-[0.04] blur-[100px]" />
        </div>
        <div className="page-container relative z-10">
          <motion.a
            href="/train-with-max/"
            target="_blank"
            rel="noopener noreferrer"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.98 }}
            className="flex flex-col sm:flex-row items-center gap-6 sm:gap-10 w-full rounded-3xl px-8 py-8 sm:px-12 sm:py-10 cursor-pointer group no-underline"
            style={{
              background: isDark
                ? "linear-gradient(135deg, #1a1a1a 0%, #111 60%, #1c0e00 100%)"
                : "linear-gradient(135deg, #0f0f0f 0%, #1a1a1a 60%, #2a1200 100%)",
              border: "1.5px solid rgba(255,107,0,0.35)",
              boxShadow: "0 8px 40px rgba(255,107,0,0.12), 0 2px 12px rgba(0,0,0,0.25)",
            }}
          >
            {/* Icon badge */}
            <div className="shrink-0 w-20 h-20 rounded-2xl flex items-center justify-center"
              style={{ background: "linear-gradient(135deg, #FF6B00 0%, #e85f00 100%)", boxShadow: "0 4px 20px rgba(255,107,0,0.4)" }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" className="w-10 h-10">
                <path d="M12 2l2 6h6l-5 3.6 2 6L12 14l-5 3.6 2-6L4 8h6z" fill="white" stroke="none"/>
                <circle cx="12" cy="12" r="10" strokeWidth="1.5" stroke="rgba(255,255,255,0.3)"/>
              </svg>
            </div>

            {/* Text */}
            <div className="flex-1 text-center sm:text-left">
              <p className="text-[#FF6B00] text-xs font-black tracking-[0.2em] uppercase mb-1">1-on-1 Personal Training</p>
              <h3 className="text-white text-3xl sm:text-4xl font-black leading-tight tracking-tight mb-2">
                Train with The CEO
              </h3>
              <p className="text-gray-400 text-sm leading-relaxed max-w-md">
                Work directly with Coach Max — personalized programs, meal plans, and full accountability. Real coaching. Real results.
              </p>
            </div>

            {/* Arrow CTA */}
            <div className="shrink-0 flex flex-col items-center gap-2">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center transition-all group-hover:translate-x-1"
                style={{ background: "rgba(255,107,0,0.15)", border: "1.5px solid rgba(255,107,0,0.4)" }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="#FF6B00" strokeWidth="2.5" className="w-6 h-6">
                  <path d="M5 12h14M12 5l7 7-7 7"/>
                </svg>
              </div>
              <p className="text-[#FF6B00] text-[10px] font-black tracking-widest uppercase">Book Now</p>
            </div>
          </motion.a>
        </div>
      </section>

      {/* ── 1000+ TRAINERS STAT SLIDESHOW ─────────────────────────────────── */}
      <section className={`py-28 sm:py-40 overflow-hidden border-y ${isDark ? "bg-black border-white/5" : "bg-gray-950 border-black/10"}`}>
        <div className="page-container mb-16 text-center">
          <p className="text-xs font-black uppercase tracking-widest text-[#FF6B00] mb-4">The Network</p>
          <h2 className="text-4xl sm:text-5xl font-black text-white leading-tight mb-4">
            Train With Over <span className="text-[#FF6B00]">1,000+</span> Real Trainers
          </h2>
          <p className="text-gray-400 text-base max-w-md mx-auto">Any goal. Anywhere. We've got you.</p>
        </div>

        {/* Infinite scroll track */}
        <div className="relative">
          <div className="flex gap-6 animate-[trainerScroll_32s_linear_infinite] w-max">
            {[
              { stat: "+1,050", label: "Elite Trainers", sub: "Premium roster of certified fitness professionals", color: "#FF6B00", img: "app-screen-trainers.jpeg" },
              { stat: "4.9★", label: "Average Rating", sub: "Rated by thousands of real clients across the platform", color: "#f59e0b", img: "app-screen-dashboard.jpeg" },
              { stat: "630", label: "Weight Loss Coaches", sub: "Specialists matched to your fat-loss goals", color: "#22c55e", img: "app-screen-watch.jpeg" },
              { stat: "420", label: "Muscle Building", sub: "Strength & hypertrophy coaches ready for you", color: "#3b82f6", img: "app-screen-trainers.jpeg" },
              { stat: "$40–$60", label: "Per Session", sub: "Flexible pricing. Real trainers. Real results.", color: "#a78bfa", img: "app-screen-dashboard.jpeg" },
              { stat: "96h", label: "Avg. Total Time", sub: "The average client logs 96 hours of training history", color: "#FF6B00", img: "app-screen-watch.jpeg" },
              { stat: "128", label: "Avg. Total Workouts", sub: "Active users average 128 logged workouts on platform", color: "#f59e0b", img: "app-screen-trainers.jpeg" },
              { stat: "Real-Time", label: "AI Trainer Insights", sub: "Daily recovery checks, nutrition nudges, progress coaching", color: "#22c55e", img: "app-screen-dashboard.jpeg" },
              // duplicate set for seamless loop
              { stat: "+1,050", label: "Elite Trainers", sub: "Premium roster of certified fitness professionals", color: "#FF6B00", img: "app-screen-trainers.jpeg" },
              { stat: "4.9★", label: "Average Rating", sub: "Rated by thousands of real clients across the platform", color: "#f59e0b", img: "app-screen-dashboard.jpeg" },
              { stat: "630", label: "Weight Loss Coaches", sub: "Specialists matched to your fat-loss goals", color: "#22c55e", img: "app-screen-watch.jpeg" },
              { stat: "420", label: "Muscle Building", sub: "Strength & hypertrophy coaches ready for you", color: "#3b82f6", img: "app-screen-trainers.jpeg" },
              { stat: "$40–$60", label: "Per Session", sub: "Flexible pricing. Real trainers. Real results.", color: "#a78bfa", img: "app-screen-dashboard.jpeg" },
              { stat: "96h", label: "Avg. Total Time", sub: "The average client logs 96 hours of training history", color: "#FF6B00", img: "app-screen-watch.jpeg" },
              { stat: "128", label: "Avg. Total Workouts", sub: "Active users average 128 logged workouts on platform", color: "#f59e0b", img: "app-screen-trainers.jpeg" },
              { stat: "Real-Time", label: "AI Trainer Insights", sub: "Daily recovery checks, nutrition nudges, progress coaching", color: "#22c55e", img: "app-screen-dashboard.jpeg" },
            ].map((card, i) => (
              <div
                key={i}
                className="flex-shrink-0 w-72 rounded-3xl overflow-hidden relative"
                style={{ background: "linear-gradient(160deg,#1a1a2e 0%,#111 100%)", border: "1px solid rgba(255,255,255,0.07)" }}
              >
                <div className="relative h-44 overflow-hidden">
                  <img
                    src={`${BASE}${card.img}`}
                    alt={card.label}
                    className="w-full h-full object-cover object-top opacity-60"
                  />
                  <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, transparent 20%, #111 100%)" }} />
                  <div className="absolute bottom-4 left-4">
                    <p className="text-4xl font-black leading-none" style={{ color: card.color }}>{card.stat}</p>
                    <p className="text-white font-black text-sm mt-0.5">{card.label}</p>
                  </div>
                </div>
                <div className="px-5 pb-6 pt-3">
                  <p className="text-gray-400 text-xs leading-relaxed">{card.sub}</p>
                </div>
              </div>
            ))}
          </div>

          {/* fade edges */}
          <div className="absolute inset-y-0 left-0 w-24 pointer-events-none" style={{ background: "linear-gradient(to right,#030303,transparent)" }} />
          <div className="absolute inset-y-0 right-0 w-24 pointer-events-none" style={{ background: "linear-gradient(to left,#030303,transparent)" }} />
        </div>

        <style>{`
          @keyframes trainerScroll {
            0%   { transform: translateX(0); }
            100% { transform: translateX(-50%); }
          }
        `}</style>
      </section>

      {/* ── APP UI PHONE SLIDESHOW ─────────────────────────────────────────── */}
      <section className={`py-24 sm:py-36 overflow-hidden ${isDark ? "bg-[#080808]" : "bg-gray-950"} border-b border-white/5`}>
        <div className="page-container">
          <div className="flex flex-col lg:flex-row items-center gap-16 lg:gap-24">

            {/* Left: copy */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="flex-1 text-center lg:text-left"
            >
              <p className="text-xs font-black uppercase tracking-widest text-[#FF6B00] mb-4">The App</p>
              <h2 className="text-4xl sm:text-5xl font-black text-white leading-tight mb-5">
                Everything in<br />
                <span className="text-[#FF6B00]">your pocket.</span>
              </h2>
              <p className="text-gray-400 text-base leading-relaxed mb-8 max-w-md mx-auto lg:mx-0">
                AI trainer, live coaching, workout memory, Apple Watch sync, progress tracking — one app, every goal.
              </p>
              <div className="flex flex-col sm:flex-row flex-wrap gap-4 justify-center lg:justify-start">
                {[
                  { icon: "🤖", text: "AI Trainer — Anam" },
                  { icon: "⌚", text: "Apple Watch Sync" },
                  { icon: "📊", text: "Progress Memory" },
                  { icon: "💼", text: "Find My Work" },
                ].map(f => (
                  <div key={f.text} className="flex items-center gap-2.5 text-sm text-gray-300 font-semibold bg-white/5 border border-white/10 rounded-xl px-4 py-2.5">
                    <span>{f.icon}</span><span>{f.text}</span>
                  </div>
                ))}
              </div>
              <div className="flex gap-3 mt-10 justify-center lg:justify-start">
                <a href="https://apps.apple.com" target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-black text-sm font-black hover:bg-gray-100 transition-colors">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
                  App Store
                </a>
                <a href="https://play.google.com" target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 px-5 py-3 rounded-xl border border-white/20 text-white text-sm font-black hover:bg-white/5 transition-colors">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M3.18 23.76c.3.17.64.22.99.14l13.1-7.57-2.83-2.83-11.26 10.26zm-1.45-20.3C1.47 3.83 1.5 4.2 1.5 4.59v14.82c0 .39-.03.76.23 1.13l.07.06 8.3-8.3v-.19L1.66 3.4l.07.06zm17.12 9.54l-2.26-1.3-3.07 3.07 3.07 3.07 2.3-1.33c.65-.38.65-1.13-.04-1.51zM4.17.24L17.27 7.8c.69.4.65 1.13.04 1.51l-3.1 3.1-8.3-8.3.26-.14c0-.39.03-.76-.23-1.13l.07-.06.16-.54z"/></svg>
                  Google Play
                </a>
              </div>
            </motion.div>

            {/* Right: phone slideshow */}
            <AppPhoneSlideshow base={BASE} />
          </div>
        </div>
      </section>

      {/* APP DOWNLOAD BANNER */}
      <section className={`py-36 sm:py-52 ${altBg} border-b ${isDark ? "border-white/5" : "border-gray-200"}`}>
        <div className="page-container">
          <div className="flex flex-col lg:flex-row items-center justify-center gap-16 lg:gap-20">
            {/* Left: Phone mockup */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="flex-shrink-0 relative"
            >
              <div className="relative w-[220px]">
                <div className={`relative rounded-[36px] border-4 overflow-hidden shadow-2xl ${isDark ? "border-white/15" : "border-gray-300"}`} style={{ aspectRatio: "9/19" }}>
                  <div className={`absolute top-2 left-1/2 -translate-x-1/2 w-20 h-4 ${isDark ? "bg-black" : "bg-gray-200"} rounded-full z-10`} />
                  <img src={`${BASE}images/app-screen-1.jpg`} alt="App" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                </div>
                <div className="absolute inset-[-15px] bg-[#FF6B00] opacity-[0.10] blur-[40px] rounded-full -z-10" />
              </div>
            </motion.div>

            {/* Right: Text + badges */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="flex-1 text-center lg:text-left"
            >
              <h2 className={`text-4xl md:text-5xl font-black tracking-tight mb-5 leading-[1.0] ${headingColor}`}>
                Your coach. In your pocket. <span className="gradient-text">Always on.</span>
              </h2>
              <p className={`text-base ${subColor} mb-8 max-w-lg mx-auto lg:mx-0 leading-relaxed`}>
                Download the P2P FitTech AI client app and train with elite AI coaches — anytime, anywhere, on any device.
              </p>
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 mb-5">
                <a
                  href="https://apps.apple.com/us/app/p2p-fit-tech-ai/id6757503524"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex items-center gap-3 px-5 py-3 rounded-2xl border-2 transition-all font-semibold text-sm group ${isDark ? "border-white/15 bg-white/[0.04] text-white hover:border-[#FF6B00]/50 hover:bg-[#FF6B00]/[0.06] hover:shadow-[0_0_20px_rgba(255,107,0,0.12)]" : "border-gray-200 bg-white text-gray-900 hover:border-[#FF6B00]/40 hover:shadow-[0_4px_16px_rgba(255,107,0,0.10)]"}`}
                >
                  <svg className={`w-6 h-6 shrink-0 transition-colors ${isDark ? "text-gray-400 group-hover:text-[#FF6B00]" : "text-gray-600 group-hover:text-[#FF6B00]"}`} viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
                  <div>
                    <div className={`text-[10px] font-normal ${isDark ? "text-gray-400" : "text-gray-500"}`}>Download on the</div>
                    <div className="text-sm font-bold">App Store</div>
                  </div>
                </a>
                <a
                  href="/p2p-website/client-app#download"
                  className={`flex items-center gap-3 px-5 py-3 rounded-2xl border-2 transition-all font-semibold text-sm group ${isDark ? "border-white/15 bg-white/[0.04] text-white hover:border-[#FF6B00]/50 hover:bg-[#FF6B00]/[0.06] hover:shadow-[0_0_20px_rgba(255,107,0,0.12)]" : "border-gray-200 bg-white text-gray-900 hover:border-[#FF6B00]/40 hover:shadow-[0_4px_16px_rgba(255,107,0,0.10)]"}`}
                >
                  <svg className={`w-6 h-6 shrink-0 transition-colors ${isDark ? "text-gray-400 group-hover:text-[#FF6B00]" : "text-gray-600 group-hover:text-[#FF6B00]"}`} viewBox="0 0 24 24" fill="currentColor"><path d="M3.18 23.76c.37.2.8.2 1.19 0l11.46-6.62-2.52-2.52-10.13 9.14zm14.84-8.57L5.19 7.81 3.18.24c-.07-.26 0 23.5 0 23.52l14.84-8.57zm-3.21-5.57L3.37.24C3.18.14 2.96.18 2.79.3L15.31 11.3l-.5-.68zM20.82 11l-3.21-1.86-2.82 2.82 2.82 2.82 3.24-1.87c.92-.53.92-1.38-.03-1.91z"/></svg>
                  <div>
                    <div className={`text-[10px] font-normal ${isDark ? "text-gray-400" : "text-gray-500"}`}>Get it on</div>
                    <div className="text-sm font-bold">Google Play</div>
                  </div>
                </a>
                <button
                  onClick={() => openModal()}
                  className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#FF6B00] text-white font-bold text-sm hover:bg-[#FF7A10] transition shadow-lg shadow-[#FF6B00]/20"
                >
                  Get Your AI Trainer — $19.99
                </button>
              </div>
              <div className="flex items-center gap-3">
                <div className={`flex -space-x-2`}>
                  {["G","J","D","N"].map(l => (
                    <div key={l} className="w-7 h-7 rounded-full bg-[#FF6B00]/20 border-2 border-[#FF6B00]/30 flex items-center justify-center text-[10px] font-black text-[#FF6B00]">{l}</div>
                  ))}
                </div>
                <p className={`text-xs ${subColor}`}>4.9★ · 2,000+ early access members</p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 3. FEATURE TABS */}
      <section id="features" className={`py-36 sm:py-52 ${bodyBg} relative border-t ${isDark ? "border-white/5" : "border-gray-100"}`}>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[#FF6B00] opacity-[0.03] blur-[200px] rounded-full pointer-events-none" />
        <div className="page-container">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            className="max-w-2xl mx-auto text-center mb-14 sm:mb-20"
          >
            <p className="text-xs font-black text-[#FF6B00] tracking-[0.2em] uppercase mb-4">Platform</p>
            <h2 className={`text-4xl md:text-5xl font-black ${headingColor} tracking-tight`}>
              Plan and coach with <span className="gradient-text">advanced tools</span>
            </h2>
          </motion.div>

          <div className="flex flex-col lg:flex-row gap-20 items-start">
            
            {/* Tabs */}
            <div className="w-full lg:w-1/2 flex flex-col gap-5">
              {featureTabs.map((tab, idx) => {
                const isActive = activeFeatureTab === idx;
                return (
                  <motion.button
                    key={tab.id}
                    initial={{ opacity: 0, x: -15 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: idx * 0.08 }}
                    onClick={() => setActiveFeatureTab(idx)}
                    className={`text-left px-5 py-5 rounded-xl transition-all duration-200 relative border ${
                      isActive ? tabActive : tabInactive
                    }`}
                  >
                    {isActive && (
                      <div className="absolute left-0 top-3 bottom-3 w-0.5 bg-[#FF6B00] rounded-full shadow-[0_0_8px_rgba(255,107,0,0.5)]" />
                    )}
                    <div className="flex items-center gap-3 mb-1">
                      <div className={`p-2 rounded-[10px] transition-colors ${
                        isActive
                          ? 'bg-[#FF6B00] text-white shadow-[0_0_15px_rgba(255,107,0,0.4)]'
                          : isDark ? 'bg-white/5 text-gray-500' : 'bg-gray-50 text-gray-400'
                      }`}>
                        {tab.icon}
                      </div>
                      <h4 className={`text-base font-semibold ${
                        isActive ? (isDark ? 'text-white' : 'text-gray-900') : (isDark ? 'text-gray-400' : 'text-gray-600')
                      }`}>
                        {tab.title}
                      </h4>
                    </div>
                    
                    <AnimatePresence>
                      {isActive && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.25 }}
                          className="overflow-hidden"
                        >
                          <p className={`${subColor} text-sm leading-relaxed pt-3 mb-5 pl-11`}>
                            {tab.desc}
                          </p>
                          <ul className="space-y-3 pl-11">
                            {tab.bullets.map((bullet, bi) => (
                              <li key={bi} className={`flex items-center gap-2.5 text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'} font-medium`}>
                                <CheckCircle2 className="w-4 h-4 text-[#FF6B00] shrink-0" />
                                {bullet}
                              </li>
                            ))}
                          </ul>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.button>
                );
              })}
            </div>

            {/* Visual placeholder — globe echo */}
            <div className={`w-full lg:w-1/2 flex justify-center relative rounded-2xl ${isDark ? 'bg-[#0d1117]' : 'bg-gray-50 orange-glow-light'} border ${isDark ? 'border-white/5' : 'border-gray-200'} p-12`}>
              <div className="text-center">
                <div className="w-20 h-20 bg-[#FF6B00]/10 rounded-2xl flex items-center justify-center mx-auto mb-7 text-[#FF6B00] shadow-[0_0_20px_rgba(255,107,0,0.2)]">
                  {featureTabs[activeFeatureTab].icon}
                </div>
                <h3 className={`text-2xl font-bold mb-4 ${headingColor}`}>{featureTabs[activeFeatureTab].title}</h3>
                <p className={`${subColor} text-sm max-w-xs mx-auto leading-relaxed mb-2`}>{featureTabs[activeFeatureTab].desc}</p>
                <ul className="mt-6 space-y-3">
                  {featureTabs[activeFeatureTab].bullets.map((b, i) => (
                    <li key={i} className={`flex items-center justify-center gap-2.5 text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      <CheckCircle2 className="w-4 h-4 text-[#FF6B00] shrink-0" />{b}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. TWO FEATURE PILLARS */}
      <section className={`py-36 sm:py-52 ${altBg} border-t ${isDark ? "border-white/5" : "border-gray-100"}`}>
        <div className="page-container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="max-w-2xl mx-auto text-center mb-20"
          >
            <p className={`text-xs font-black tracking-[0.2em] uppercase text-[#FF6B00] mb-4`}>Built Different</p>
            <h2 className={`text-4xl md:text-5xl font-black ${headingColor} tracking-tight`}>
              Two sides.<br />One platform.
            </h2>
          </motion.div>
          <div className="grid md:grid-cols-2 gap-8 md:gap-10">
            
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className={`${cardBg} ${cardBgHover} border rounded-3xl p-12 group cursor-pointer transition-all duration-300 glow-border-orange`}
            >
              <div className="w-16 h-16 bg-[#FF6B00]/10 rounded-2xl flex items-center justify-center mb-8 text-[#FF6B00] group-hover:bg-[#FF6B00] group-hover:text-white group-hover:shadow-[0_0_25px_rgba(255,107,0,0.4)] transition-all duration-300">
                <ActivitySquare className="w-7 h-7" />
              </div>
              <h3 className={`text-2xl font-bold ${headingColor} mb-5 leading-snug`}>Clinical-Informed Rehab</h3>
              <p className={`${subColor} leading-[1.85] mb-8 text-sm`}>
                Rehabilitation workflows built for recovery, mobility,<br />
                and long-term joint health. Programs auto-adapt<br />
                based on pain input and range-of-motion feedback.
              </p>
              <div className="text-[#FF6B00] font-semibold text-sm flex items-center gap-1.5 group-hover:translate-x-1 transition-transform">
                Learn more <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.08 }}
              className={`${cardBg} ${cardBgHover} border rounded-3xl p-12 group cursor-pointer transition-all duration-300 glow-border-orange`}
            >
              <div className="w-16 h-16 bg-[#FF6B00]/10 rounded-2xl flex items-center justify-center mb-8 text-[#FF6B00] group-hover:bg-[#FF6B00] group-hover:text-white group-hover:shadow-[0_0_25px_rgba(255,107,0,0.4)] transition-all duration-300">
                <Bot className="w-7 h-7" />
              </div>
              <h3 className={`text-2xl font-bold ${headingColor} mb-5 leading-snug`}>Adaptive AI Coaching</h3>
              <p className={`${subColor} leading-[1.85] mb-8 text-sm`}>
                AI trainers guide you through workouts, rehab, and<br />
                recovery with real-time cues and motivation —<br />
                no static video library required.
              </p>
              <div className="text-[#FF6B00] font-semibold text-sm flex items-center gap-1.5 group-hover:translate-x-1 transition-transform">
                Learn more <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 5. COMPARISON TABLE */}
      <section className={`py-36 sm:py-52 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${bodyBg}`}>
        <div className="page-container">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-14 sm:mb-20"
          >
            <p className={`text-xs font-black tracking-[0.2em] uppercase text-[#FF6B00] mb-4`}>The Difference</p>
            <h2 className={`text-4xl md:text-5xl font-black ${headingColor} mb-5 tracking-tight`}>
              Why P2P over the rest?
            </h2>
            <p className={`text-base ${subColor} max-w-lg mx-auto`}>
              While others focus on logging, we provide a unified AI ecosystem built for real growth.
            </p>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className={`${tableCardBg} rounded-2xl overflow-hidden border ${!isDark ? 'orange-glow-light' : ''}`}
          >
            <div className={`grid grid-cols-3 border-b ${tableRowBorder}`}>
              <div className={`p-6 flex items-center text-xs font-semibold ${tableSubText} uppercase tracking-wider`}>Feature</div>
              <div className="p-6 bg-[#FF6B00] text-white text-center flex items-center justify-center shadow-[0_0_30px_rgba(255,107,0,0.3)]">
                <span className="font-bold text-base">P2P FitTech AI</span>
              </div>
              <div className={`p-6 text-center flex items-center justify-center`}>
                <span className={`font-semibold ${tableSubText} text-base`}>Typical Apps</span>
              </div>
            </div>

            {[
              { feat: "Advanced Workout Architecture", us: "Interval, AMRAP, EMOM + custom data", them: "Basic text-based tracking" },
              { feat: "Integrated Habit Coaching", us: "24/7 lifestyle tracking automation", them: "No holistic tracking" },
              { feat: "Business Automation Suite", us: "Auto-schedule, announcements, onboarding", them: "High manual overhead" },
              { feat: "On-Demand Content Library", us: "Host docs, videos, passive income", them: "Limited storage" },
              { feat: "Financial & Sales Tools", us: "Built-in subs + custom sales pages", them: "Requires Clover externally" },
              { feat: "Elite White Labeling", us: "Fully custom-branded app experience", them: "Generic platform branding" }
            ].map((row, i) => (
              <div key={i} className={`grid grid-cols-3 border-b ${tableRowBorder} last:border-0 ${tableRowHover} transition-colors`}>
                <div className={`p-5 md:p-6 flex items-center font-medium ${tableCellText} text-sm`}>
                  {row.feat}
                </div>
                <div className={`p-5 md:p-6 bg-[#FF6B00]/[0.06] flex flex-col justify-center items-center text-center border-x border-[#FF6B00]/10`}>
                  <CheckCircle2 className="w-5 h-5 text-[#FF6B00] mb-1.5" />
                  <span className={`text-sm font-medium ${tableCellText}`}>{row.us}</span>
                </div>
                <div className="p-5 md:p-6 flex flex-col justify-center items-center text-center">
                  <X className="w-4 h-4 text-gray-400 mb-1.5" />
                  <span className={`text-sm ${tableSubText}`}>{row.them}</span>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* PRICING TIERS */}
      <section id="pricing" className={`py-24 ${altBg} border-y ${isDark ? "border-white/5" : "border-gray-200"}`}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className={`text-3xl md:text-4xl font-black tracking-tight mb-3 ${headingColor}`}>
              Choose your plan
            </h2>
            <p className={`text-base ${subColor} max-w-xl mx-auto`}>
              Both plans include your AI-matched personal trainer. Pick the level that fits your goals and timeline.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
            {/* 3-Month Plan */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className={`relative rounded-3xl border-2 p-8 flex flex-col ${isDark ? "bg-[#12161d] border-white/10" : "bg-white border-gray-200"}`}
            >
              <div className="mb-6">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-[#FF6B00]/10 flex items-center justify-center">
                    <Dumbbell className="w-4 h-4 text-[#FF6B00]" />
                  </div>
                  <span className={`font-black text-lg ${headingColor}`}>3-Month Access</span>
                </div>
                <div className="flex items-end gap-2 mb-1">
                  <span className={`text-4xl font-black ${headingColor}`}>$19.99</span>
                  <span className={`${subColor} text-sm mb-1`}>/ 3 months</span>
                </div>
                <p className={`text-sm ${subColor}`}>Jump in and start coaching</p>
              </div>
              <ul className="space-y-3 mb-8 flex-1">
                {[
                  "3 months full access",
                  "AI Personal Trainer",
                  "AI Chatbot",
                  "Guided Trainer module",
                  "Goal-based workouts",
                  "Real-time progress tracking",
                ].map(f => (
                  <li key={f} className={`flex items-center gap-2.5 text-sm ${isDark ? "text-gray-300" : "text-gray-700"}`}>
                    <CheckCircle2 className="w-4 h-4 text-[#FF6B00] shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => setWaitlistOpen(true)}
                className={`w-full border-2 border-[#FF6B00] text-[#FF6B00] font-black py-3.5 rounded-xl text-sm hover:bg-[#FF6B00] hover:text-white transition-all flex items-center justify-center gap-2`}
              >
                <Zap className="w-4 h-4" fill="currentColor" /> Get Started — $19.99
              </motion.button>
            </motion.div>

            {/* Annual Founding Member */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="relative rounded-3xl border-2 border-[#FF6B00] p-8 flex flex-col shadow-xl shadow-[#FF6B00]/10"
              style={{ background: isDark ? "linear-gradient(135deg, #12161d 0%, #1a0f00 100%)" : "linear-gradient(135deg, #fff 0%, #fff7ed 100%)" }}
            >
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-[#FF6B00] text-white text-xs font-black tracking-wide shadow-lg">
                Best Value
              </div>
              <div className="mb-6">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-[#FF6B00] flex items-center justify-center">
                    <Crown className="w-4 h-4 text-white" />
                  </div>
                  <span className={`font-black text-lg ${headingColor}`}>Annual — Founding Member</span>
                </div>
                <div className="flex items-end gap-2 mb-1">
                  <span className={`text-4xl font-black ${headingColor}`}>$10</span>
                  <span className={`${subColor} text-sm mb-1`}>/ month</span>
                </div>
                <p className={`text-sm font-bold text-[#FF6B00]`}>Billed $120/yr · Save 67%</p>
              </div>
              <ul className="space-y-3 mb-8 flex-1">
                {[
                  "Full year of AI coaching",
                  "AI Personal Trainer",
                  "AI Chatbot",
                  "Guided Trainer module",
                  "Discord Community Channel",
                  "Memory Training",
                  "Priority feature access",
                  "Founding price — locked forever",
                ].map(f => (
                  <li key={f} className={`flex items-center gap-2.5 text-sm ${isDark ? "text-gray-300" : "text-gray-700"}`}>
                    <CheckCircle2 className="w-4 h-4 text-[#FF6B00] shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => setWaitlistOpen(true)}
                className="w-full gradient-btn text-white font-black py-3.5 rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#FF6B00]/25"
              >
                <Crown className="w-4 h-4" /> Become a Founding Member — $120/yr
              </motion.button>
              <p className={`text-center text-xs ${mutedColor} mt-3`}>$10/mo · Billed annually · Founding price locked</p>
            </motion.div>
          </div>

          <p className={`text-center text-xs ${mutedColor} mt-8`}>Early access pricing · Cancel anytime · Full access from day one · Affiliate code unlocks $10/6 months</p>
        </div>
      </section>

      {/* UPDATE 2.0 TEASER */}
      <section className={`py-24 relative overflow-hidden ${isDark ? "bg-[#0a0e14]" : "bg-background"}`}>
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-[-10%] right-[-5%] w-[600px] h-[400px] bg-[#FF6B00] opacity-[0.06] blur-[180px] rounded-full" />
          <div className="absolute bottom-[-10%] left-[-5%] w-[500px] h-[300px] bg-violet-600 opacity-[0.04] blur-[160px] rounded-full" />
        </div>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center"
          >
            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border mb-6 ${isDark ? "border-violet-500/30 bg-violet-500/10" : "border-violet-400/30 bg-violet-50"} text-violet-400 text-xs font-black tracking-widest uppercase`}>
              <Zap className="w-3.5 h-3.5" fill="currentColor" /> Update 2.0 — Coming After Beta
            </div>
            <h2 className={`text-4xl md:text-6xl font-black tracking-tight mb-6 leading-[1.05] ${headingColor}`}>
              We're just getting<br />
              <span className="text-transparent bg-clip-text" style={{ backgroundImage: "linear-gradient(135deg, #FF6B00 0%, #ff4500 50%, #c026d3 100%)" }}>
                warmed up.
              </span>
            </h2>
            <p className={`text-lg ${subColor} max-w-2xl mx-auto mb-4 leading-relaxed`}>
              What's coming in Update 2.0 will change everything. We're talking features that the fitness industry has never seen — the kind that make you question how you ever trained without them.
            </p>
            <p className={`text-base ${subColor} max-w-xl mx-auto mb-10 leading-relaxed`}>
              Beta members get first access. No waitlists, no delays — just an unfair advantage the moment it drops.
            </p>

            <div className="grid sm:grid-cols-3 gap-4 mb-12 max-w-3xl mx-auto">
              {[
                { label: "Next-Level AI", desc: "Programming that thinks three moves ahead of you", icon: "🧠" },
                { label: "Real-World Integration", desc: "Your environment, your data, your coach — in sync", icon: "⚡" },
                { label: "Community Power", desc: "Train alone or together — the platform scales either way", icon: "🔥" },
              ].map((item, i) => (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className={`rounded-2xl border p-6 text-center ${isDark ? "bg-white/[0.03] border-white/8" : "bg-white border-gray-200"}`}
                >
                  <div className="text-3xl mb-3">{item.icon}</div>
                  <h3 className={`font-black text-base mb-2 ${headingColor}`}>{item.label}</h3>
                  <p className={`text-xs ${subColor} leading-relaxed`}>{item.desc}</p>
                </motion.div>
              ))}
            </div>

            <motion.button
              whileTap={{ scale: 0.97 }}
              whileHover={{ scale: 1.02 }}
              onClick={() => setWaitlistOpen(true)}
              className="gradient-btn text-white px-10 py-4 rounded-full font-black text-sm flex items-center gap-2 mx-auto shadow-xl shadow-[#FF6B00]/25"
            >
              <Zap className="w-4 h-4" fill="currentColor" /> Stay in the Loop — Get Early Access
            </motion.button>
            <p className={`text-xs ${mutedColor} mt-4`}>Beta members get Update 2.0 first. No extra cost.</p>
          </motion.div>
        </div>
      </section>

      {/* MID-PAGE PRICING */}
      <section id="pricing" className={`py-36 sm:py-52 ${altBg} border-y ${isDark ? "border-white/5" : "border-gray-100"}`}>
        <div className="page-container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="flex flex-col items-center text-center mb-16 sm:mb-24"
          >
            <h2 className={`text-4xl md:text-5xl font-black tracking-tight mb-5 ${headingColor}`}>
              Choose your plan.
            </h2>
            <p className={`text-base ${subColor} max-w-lg`}>
              AI-matched coaching, goal-based programming, real-time progress tracking. Pick the commitment that works for you.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto items-start">

            {/* Card 1: 3-Month Starter */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="relative rounded-3xl p-10 flex flex-col"
              style={{
                background: isDark ? "rgba(255,255,255,0.03)" : "#ffffff",
                border: isDark ? "1.5px solid rgba(255,255,255,0.09)" : "1.5px solid #e5e7eb",
                boxShadow: isDark ? "none" : "0 4px 32px rgba(0,0,0,0.06)",
              }}
            >
              <div className="mb-9">
                <p className={`text-[11px] font-black tracking-[0.18em] uppercase mb-4 ${isDark ? "text-gray-500" : "text-gray-400"}`}>3-Month Plan</p>
                <div className="flex items-end gap-2 mb-2">
                  <span className={`font-black text-5xl leading-none ${headingColor}`}>$19.99</span>
                  <span className={`text-sm pb-1 ${subColor}`}>/ 3 months</span>
                </div>
                <div className="flex items-center gap-2.5 mt-2.5">
                  <span className={`text-xs line-through ${subColor}`}>$150+</span>
                  <span className="bg-[#FF6B00] text-white text-[10px] font-black px-2.5 py-0.5 rounded-full tracking-wide">87% OFF</span>
                  <span className={`text-xs ${subColor}`}>vs in-person trainer</span>
                </div>
              </div>

              <div className="space-y-4 mb-9 flex-1">
                {[
                  "AI-matched personal trainer",
                  "Goal-based workout system",
                  "Memory-powered coaching",
                  "Real-time progress tracking",
                  "Adaptive intensity & recovery",
                ].map(f => (
                  <div key={f} className={`flex items-center gap-2.5 text-sm ${isDark ? "text-gray-300" : "text-gray-700"}`}>
                    <div className="w-4 h-4 rounded-full bg-[#FF6B00] flex items-center justify-center shrink-0">
                      <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"/></svg>
                    </div>
                    {f}
                  </div>
                ))}
              </div>

              <div className={`rounded-xl px-4 py-3 mb-6 border ${isDark ? "bg-white/[0.03] border-white/[0.07]" : "bg-gray-50 border-gray-100"}`}>
                <p className={`text-[11px] font-black tracking-widest uppercase mb-1 ${isDark ? "text-gray-400" : "text-gray-500"}`}>Included Value</p>
                <p className={`text-xs ${subColor} leading-relaxed`}>2 months free app access <span className={`font-semibold ${isDark ? "text-gray-300" : "text-gray-700"}`}>($40 value)</span> · +$30/mo to add a live personal trainer</p>
              </div>

              <button
                onClick={() => openModal()}
                className={`w-full py-4 rounded-xl text-sm font-black flex items-center justify-center gap-2 transition-all border-2 ${isDark ? "border-white/15 text-white hover:bg-white/5" : "border-gray-200 text-gray-900 hover:border-gray-300 hover:bg-gray-50"}`}
              >
                Get Started — $19.99
              </button>
              <p className={`text-center text-xs ${subColor} mt-3`}>3 months · Cancel anytime · Clover onboarding</p>
            </motion.div>

            {/* Card 2: Annual Founding Member */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="relative rounded-3xl p-10 flex flex-col overflow-hidden"
              style={{
                background: isDark
                  ? "linear-gradient(135deg, rgba(255,107,0,0.11) 0%, rgba(255,107,0,0.04) 100%)"
                  : "linear-gradient(145deg, #fff8f2 0%, #fffbf6 100%)",
                border: "2px solid rgba(255,107,0,0.50)",
                boxShadow: "0 8px 48px rgba(255,107,0,0.14), 0 2px 12px rgba(0,0,0,0.05)",
              }}
            >
              <span className="absolute -top-px left-1/2 -translate-x-1/2">
                <span className="inline-flex items-center gap-1.5 px-4 py-1 bg-[#FF6B00] text-white text-[9px] font-black tracking-widest uppercase rounded-b-xl whitespace-nowrap">
                  <Crown className="w-2.5 h-2.5" /> BEST VALUE · FOUNDING MEMBER
                </span>
              </span>

              <div className="mt-3 mb-9">
                <p className="text-[11px] font-black tracking-[0.18em] uppercase mb-4 text-[#FF6B00]">Annual Plan</p>
                <div className="flex items-end gap-2 mb-1">
                  <span className="text-[#FF6B00] font-black text-5xl leading-none">$10</span>
                  <span className={`text-sm pb-1 ${subColor}`}>/ month</span>
                </div>
                <p className={`text-sm ${subColor} mt-1.5`}>Billed <span className={`font-black ${headingColor}`}>$120 / year</span> · <span className="text-[#FF6B00] font-bold">Save $240</span></p>
                <div className="flex items-center gap-2.5 mt-2.5">
                  <span className={`text-xs line-through ${subColor}`}>$360/yr</span>
                  <span className="bg-[#FF6B00] text-white text-[10px] font-black px-2.5 py-0.5 rounded-full tracking-wide">67% OFF</span>
                </div>
              </div>

              <div className="space-y-4 mb-9 flex-1">
                {[
                  { text: "Everything in the 3-Month plan", bold: true },
                  { text: "Locked founding price — forever", bold: false },
                  { text: "First dibs on Splitbod app", bold: false },
                  { text: "Priority feature access", bold: false },
                  { text: "Full year of elite AI coaching", bold: false },
                  { text: "Cancel anytime — no lock-in", bold: false },
                ].map(({ text, bold }) => (
                  <div key={text} className={`flex items-center gap-2.5 text-sm ${isDark ? "text-gray-200" : "text-gray-800"} ${bold ? "font-semibold" : ""}`}>
                    <div className="w-4 h-4 rounded-full bg-[#FF6B00] flex items-center justify-center shrink-0">
                      <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"/></svg>
                    </div>
                    {text}
                  </div>
                ))}
              </div>

              <div className={`rounded-xl px-4 py-3 mb-6 border ${isDark ? "bg-[#FF6B00]/10 border-[#FF6B00]/20" : "bg-[#FF6B00]/6 border-[#FF6B00]/15"}`}>
                <p className="text-[11px] text-[#FF6B00] font-black tracking-widest uppercase mb-1">Splitbod Early Access</p>
                <p className={`text-xs ${subColor} leading-relaxed`}>Founding members get exclusive first access to Splitbod before it opens to the public.</p>
              </div>

              <motion.button
                whileTap={{ scale: 0.97 }}
                whileHover={{ scale: 1.01 }}
                onClick={() => openModal("annual")}
                className="w-full gradient-btn text-white py-4 rounded-xl text-sm font-black flex items-center justify-center gap-2 shadow-xl shadow-[#FF6B00]/25"
              >
                <Crown className="w-4 h-4" /> Become a Founding Member — $120/yr
              </motion.button>
              <p className={`text-center text-xs ${subColor} mt-3`}>$10/mo · Billed annually · Lock in founding price</p>
            </motion.div>

          </div>
        </div>
      </section>

      {/* NEW APP VIDEO */}
      <section id="p2p-app-video" className={`border-t py-24 sm:py-32 ${isDark ? "border-white/5 bg-[#080808]" : "border-gray-100 bg-white"}`}>
        <div className="page-container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mx-auto max-w-3xl text-center"
          >
            <p className="mb-3 text-xs font-black uppercase tracking-[0.22em] text-[#FF6B00]">See P2P in action</p>
            <h2 className={`mb-4 text-4xl font-black tracking-tight sm:text-5xl ${headingColor}`}>
              Your fitness experience, all in one app.
            </h2>
            <p className={`mx-auto mb-10 max-w-xl text-base leading-relaxed ${subColor}`}>
              Watch how members move through the P2P FitTech AI experience.
            </p>
            <div className="mx-auto max-w-[390px] rounded-[28px] border border-[#FF6B00]/30 bg-black p-2 shadow-[0_28px_80px_rgba(0,0,0,0.35),0_0_55px_rgba(255,107,0,0.16)]">
              <PlayPromptVideo
                src="/p2p-website/p2p-app-in-action.mp4"
                poster="/p2p-website/p2p-app-in-action-poster.jpg"
                className="block aspect-[9/16] w-full object-cover"
                label="P2P FitTech AI app experience"
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* ENTERPRISE DEMO SECTION */}
      <EnterpriseDemoCTA isDark={isDark} />

      {/* 6. CTA BANNER — always dark for drama + glow */}
      <section className={`py-40 sm:py-56 relative overflow-hidden ${ctaBg}`}>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[500px] bg-[#FF6B00] opacity-[0.07] blur-[160px] rounded-full pointer-events-none" />
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[#FF6B00] opacity-[0.04] blur-[140px] rounded-full pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-[#FF6B00] opacity-[0.04] blur-[120px] rounded-full pointer-events-none" />

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="page-container relative z-10 text-center"
        >
          <h2 className="text-6xl sm:text-7xl md:text-8xl font-black tracking-tight mb-8 text-white glow-text-orange leading-[0.92] text-center">
            Ready to<br />transform?
          </h2>
          <p className="text-lg text-gray-400 mb-8 max-w-xl mx-auto leading-relaxed">
            Lock in early access pricing — Basic at $7.77 for 2 months or go all-in with Premium at $57 for 6 months. No surprise charges.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-5 mb-10">
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => setDemoOpen(true)}
              className="border border-white/20 text-white px-12 py-5 rounded-full font-bold text-base flex items-center gap-2.5 hover:bg-white/10 transition-colors"
            >
              <PlayCircle className="w-5 h-5" /> Watch Demo
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => openModal()}
              className="gradient-btn text-white px-12 py-5 rounded-full font-bold text-base flex items-center gap-2.5 shadow-xl shadow-[#FF6B00]/20"
            >
              <Zap className="w-5 h-5" fill="currentColor" /> Get Started Now
            </motion.button>
          </div>

          <div className="flex items-center justify-center gap-6 text-sm text-gray-500">
            <span>Basic $7.77 · 2 months</span>
            <span className="text-[#FF6B00]">·</span>
            <span>Premium $57 · 6 months</span>
            <span className="text-[#FF6B00]">·</span>
            <span>Cancel anytime</span>
          </div>
        </motion.div>
      </section>

      {/* ── Referral Strip ────────────────────────────────────────────────── */}
      <ReferralStrip onOpen={() => { setModalTier("referral"); setWaitlistOpen(true); }} isDark={isDark} />

      {/* ── Private Training Clover onboarding — discreet ── */}
      <PrivateTrainingSection />

      <EmailCapturePopup />
      <Footer />

      {/* Gym screenshot lightbox */}
      <AnimatePresence>
        {gymImgOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[999] flex items-center justify-center p-4"
            style={{ background: "rgba(0,0,0,0.85)", backdropFilter: "blur(8px)" }}
            onClick={() => setGymImgOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
              className="relative max-w-sm w-full"
              onClick={e => e.stopPropagation()}
            >
              <div
                className="rounded-[32px] overflow-hidden shadow-2xl"
                style={{
                  border: "3px solid rgba(255,107,0,0.7)",
                  boxShadow: "0 0 0 1px rgba(255,107,0,0.3), 0 40px 100px rgba(0,0,0,0.7), 0 0 160px rgba(255,107,0,0.25)",
                }}
              >
                <img
                  src="/p2p-website/images/member-view-screenshot.jpg"
                  alt="P2P FitTech AI — Select Your Gym screen"
                  className="w-full block"
                  draggable={false}
                  loading="lazy" decoding="async"
                />
              </div>
              <button
                onClick={() => setGymImgOpen(false)}
                className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-white text-black flex items-center justify-center shadow-lg hover:bg-gray-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
              <p className="text-center text-white/50 text-xs mt-4">Tap outside to close</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
