import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Dumbbell, Sparkles, Loader2, Check, Video, Phone, Mic, MicOff,
  VideoOff, Clock, Download, Star, Zap, Lock, Apple, ArrowRight,
  RefreshCw, MessageCircle, X, Watch, Activity, Users, Camera,
  TrendingUp, Heart, ChevronRight, Flame, Shield, Crown
} from "lucide-react";
import { useLocation } from "wouter";

const API = import.meta.env.BASE_URL?.replace(/\/p2p-website\/?$/, "") || "";

type TrialUser = { email: string; name: string; trialEndsAt: string; chatUsed: boolean };

// ── Trainers ──────────────────────────────────────────────────────────────────
const TRAINERS = [
  {
    id: "jessica",
    name: "Jessica Swivrowsky",
    specialty: "Maintain Physique",
    role: "ACE Certified Personal Trainer",
    certs: ["ACE Certified PT", "Group Fitness Instructor", "Precision Nutrition L1"],
    gradient: "from-[#1a0533] to-[#2d0a4e]",
    accent: "#a855f7",
    initials: "JS",
  },
  {
    id: "gabriel",
    name: "Gabriel Rowling",
    specialty: "Maintain Physique",
    role: "Functional Strength Coach",
    certs: ["Certified Functional Strength Coach", "NASM Certified PT", "Precision Nutrition L1"],
    gradient: "from-[#1a1500] to-[#3d2e00]",
    accent: "#f59e0b",
    initials: "GR",
  },
  {
    id: "natalie",
    name: "Natalie Telmina",
    specialty: "Weight Loss Specialist",
    role: "Certified Nutritionist",
    certs: ["Certified Nutritionist", "Weight Loss Specialist", "Behavioral Coaching"],
    gradient: "from-[#001a15] to-[#003328]",
    accent: "#10b981",
    initials: "NT",
  },
  {
    id: "matthew",
    name: "Matthew Colidre",
    specialty: "Boxing Coach",
    role: "Boxing Coach Specialist",
    certs: ["Golden Glove Trained", "NASM Certified PT", "Athletic Conditioning"],
    gradient: "from-[#1a0000] to-[#3d0000]",
    accent: "#ef4444",
    initials: "MC",
  },
  {
    id: "jonathan",
    name: "Jonathan Eldin",
    specialty: "Weight Loss Coach",
    role: "Body Transformation Coach",
    certs: ["ACE Weight Management", "Precision Nutrition L1", "Habit Coaching"],
    gradient: "from-[#001020] to-[#002040]",
    accent: "#3b82f6",
    initials: "JE",
  },
  {
    id: "marcus",
    name: "Marcus Hall",
    specialty: "Muscle Gain",
    role: "Hypertrophy Specialist",
    certs: ["NASM Certified PT", "NSCA Strength Coach", "Precision Nutrition L1"],
    gradient: "from-[#0a1a00] to-[#1a3300]",
    accent: "#84cc16",
    initials: "MH",
  },
  {
    id: "kyle",
    name: "Kyle Torres",
    specialty: "Muscle Gain",
    role: "Performance & Nutrition",
    certs: ["NASM Certified PT", "Performance Nutrition", "Strength & Conditioning"],
    gradient: "from-[#1a0a00] to-[#2d1500]",
    accent: "#FF6B00",
    initials: "KT",
  },
];

const BODY_PARTS = ["Full Body", "Legs", "Arms", "Chest", "Shoulders", "Back", "Core"];
const DURATIONS  = ["10 min", "20 min", "30 min", "1 Hour"];
const INTENSITIES = ["Easy", "Mild", "Hard"];

// ── Video Session Modal ───────────────────────────────────────────────────────
function VideoSessionModal({
  trainer, token, chatUsed: initialChatUsed, onClose, onChatUsed,
}: {
  trainer: typeof TRAINERS[0];
  token: string;
  chatUsed: boolean;
  onClose: () => void;
  onChatUsed: () => void;
}) {
  const [joined, setJoined]     = useState(false);
  const [muted, setMuted]       = useState(false);
  const [camOff, setCamOff]     = useState(false);
  const [message, setMessage]   = useState("");
  const [reply, setReply]       = useState("");
  const [loading, setLoading]   = useState(false);
  const [chatUsed, setChatUsed] = useState(initialChatUsed);
  const [showLock, setShowLock] = useState(initialChatUsed);

  async function sendMessage() {
    if (!message.trim() || loading) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/trial-access/trainer-chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, trainerId: trainer.id, message }),
      });
      const data = await res.json();
      if (res.status === 403 && data.error === "chat_used") {
        setChatUsed(true); setShowLock(true); return;
      }
      if (!res.ok) { setReply("Sorry, something went wrong. Try again."); return; }
      setReply(data.reply);
      if (data.locked) { setChatUsed(true); onChatUsed(); }
    } catch {
      setReply("Network error. Please try again.");
    } finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.85)", backdropFilter: "blur(8px)" }}>
      <motion.div
        initial={{ opacity: 0, scale: 0.93, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.93, y: 20 }}
        className="w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl"
        style={{ background: "#0d0d0d", border: "1px solid rgba(255,255,255,0.1)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ background: trainer.accent }} />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5" style={{ background: trainer.accent }} />
            </div>
            <span className="text-white font-black text-sm">{trainer.name}</span>
            <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{ background: `${trainer.accent}22`, color: trainer.accent }}>
              {trainer.specialty}
            </span>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all">
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* Video area */}
        <div className={`relative aspect-video bg-gradient-to-br ${trainer.gradient}`}>
          {/* Trainer avatar */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <motion.div
                animate={{ scale: [1, 1.03, 1] }}
                transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
                className="w-24 h-24 rounded-full mx-auto mb-3 flex items-center justify-center text-3xl font-black text-white shadow-2xl border-2"
                style={{ background: `linear-gradient(135deg,${trainer.accent}44,${trainer.accent}22)`, borderColor: `${trainer.accent}66` }}
              >
                {trainer.initials}
              </motion.div>
              <p className="text-white font-black">{trainer.name}</p>
              <p className="text-white/50 text-sm">{trainer.role}</p>
            </div>
          </div>

          {/* Self-view */}
          <div className="absolute bottom-3 right-3 w-24 h-16 rounded-xl overflow-hidden border border-white/20"
            style={{ background: "#1a1a1a" }}>
            {camOff
              ? <div className="w-full h-full flex items-center justify-center"><VideoOff className="w-4 h-4 text-white/30" /></div>
              : <div className="w-full h-full flex items-center justify-center">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs text-white font-black" style={{ background: "#FF6B00" }}>You</div>
                </div>
            }
          </div>

          {/* LIVE badge */}
          <div className="absolute top-3 left-3 flex items-center gap-1.5 px-3 py-1 rounded-full"
            style={{ background: "rgba(0,0,0,0.6)", border: `1px solid ${trainer.accent}55` }}>
            <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: trainer.accent }} />
            <span className="text-xs font-black text-white">PREVIEW SESSION</span>
          </div>

          {/* Join overlay */}
          {!joined && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <button onClick={() => setJoined(true)}
                className="flex items-center gap-2 px-7 py-3.5 rounded-2xl text-white font-black text-sm transition-all hover:scale-105 active:scale-95"
                style={{ background: `linear-gradient(135deg,${trainer.accent},${trainer.accent}bb)`, boxShadow: `0 8px 24px ${trainer.accent}55` }}>
                <Video className="w-4 h-4" /> Join Session
              </button>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-3 py-3 border-y border-white/10">
          <button onClick={() => setMuted(m => !m)}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${muted ? "bg-red-500" : "bg-white/10 hover:bg-white/20"}`}>
            {muted ? <MicOff className="w-4 h-4 text-white" /> : <Mic className="w-4 h-4 text-white" />}
          </button>
          <button onClick={() => setCamOff(c => !c)}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${camOff ? "bg-red-500" : "bg-white/10 hover:bg-white/20"}`}>
            {camOff ? <VideoOff className="w-4 h-4 text-white" /> : <Video className="w-4 h-4 text-white" />}
          </button>
          <button onClick={onClose}
            className="px-5 h-10 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center gap-2 text-white font-bold text-xs transition-all">
            <Phone className="w-3.5 h-3.5 rotate-[135deg]" /> End
          </button>
        </div>

        {/* Chat section */}
        <div className="p-4">
          {showLock ? (
            <div className="text-center py-4">
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center mx-auto mb-2">
                <Lock className="w-5 h-5 text-white/40" />
              </div>
              <p className="text-white font-black text-sm mb-1">Preview Complete</p>
              <p className="text-white/40 text-xs mb-3">Download the app for unlimited 1-on-1 coaching with {trainer.name.split(" ")[0]}.</p>
              <a href="https://apps.apple.com" target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-black transition-all hover:opacity-90"
                style={{ background: "linear-gradient(135deg,#FF6B00,#ff8c00)" }}>
                <Apple className="w-4 h-4" /> Get the App
              </a>
            </div>
          ) : reply ? (
            <div className="space-y-3">
              <div className="flex gap-2.5">
                <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 text-white"
                  style={{ background: trainer.accent }}>
                  {trainer.initials}
                </div>
                <div className="flex-1 rounded-2xl rounded-tl-none px-4 py-3 text-sm text-white/90 leading-relaxed"
                  style={{ background: "rgba(255,255,255,0.08)" }}>
                  {reply}
                </div>
              </div>
              <div className="rounded-xl border border-red-500/30 px-4 py-3 flex items-center gap-3"
                style={{ background: "rgba(239,68,68,0.08)" }}>
                <Lock className="w-4 h-4 text-red-400 shrink-0" />
                <p className="text-red-300 text-xs font-bold">Free preview used — Download the app for unlimited coaching sessions.</p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {!joined ? (
                <p className="text-white/30 text-xs text-center">Join the session first to ask {trainer.name.split(" ")[0]} a question.</p>
              ) : (
                <>
                  <p className="text-white/50 text-xs text-center">Ask {trainer.name.split(" ")[0]} one free question →</p>
                  <div className="flex gap-2">
                    <input
                      value={message}
                      onChange={e => setMessage(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && sendMessage()}
                      placeholder={`Ask ${trainer.name.split(" ")[0]} anything...`}
                      className="flex-1 px-4 py-2.5 rounded-xl text-white text-sm placeholder:text-white/30 outline-none"
                      style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)" }}
                    />
                    <button onClick={sendMessage} disabled={loading || !message.trim()}
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all disabled:opacity-40"
                      style={{ background: trainer.accent }}>
                      {loading ? <Loader2 className="w-4 h-4 text-white animate-spin" /> : <ArrowRight className="w-4 h-4 text-white" />}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

// ── Workout Builder ───────────────────────────────────────────────────────────
function WorkoutBuilder({ token }: { token: string }) {
  const [bodyPart,  setBodyPart]  = useState("Full Body");
  const [duration,  setDuration]  = useState("30 min");
  const [intensity, setIntensity] = useState("Mild");
  const [plan,      setPlan]      = useState("");
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState("");

  async function generate() {
    setError(""); setLoading(true); setPlan("");
    try {
      const res = await fetch(`${API}/api/trial-access/workout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, bodyPart, duration, intensity }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Failed to generate. Try again."); return; }
      setPlan(data.plan);
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(false); }
  }

  function PillGroup({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
    return (
      <div>
        <p className="text-xs font-black text-gray-500 uppercase tracking-widest mb-2">{label}</p>
        <div className="flex flex-wrap gap-2">
          {options.map(opt => (
            <button key={opt} onClick={() => onChange(opt)}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${value === opt ? "text-white shadow-lg" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
              style={value === opt ? { background: "linear-gradient(135deg,#FF6B00,#ff8c00)" } : {}}>
              {opt}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PillGroup label="Body Part" options={BODY_PARTS} value={bodyPart} onChange={setBodyPart} />
      <PillGroup label="Duration"  options={DURATIONS}  value={duration}  onChange={setDuration} />
      <PillGroup label="Intensity" options={INTENSITIES} value={intensity} onChange={setIntensity} />

      {error && <p className="text-red-500 text-sm font-medium">{error}</p>}

      <button onClick={generate} disabled={loading}
        className="w-full py-4 rounded-2xl text-white font-black text-base flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] disabled:opacity-60"
        style={{ background: "linear-gradient(135deg,#FF6B00,#ff8c00)", boxShadow: "0 6px 24px rgba(255,107,0,0.35)" }}>
        {loading
          ? <><Loader2 className="w-5 h-5 animate-spin" /> Building your {bodyPart} workout…</>
          : <><Sparkles className="w-5 h-5" fill="currentColor" /> {plan ? "Regenerate" : `Build My ${bodyPart} Workout`}</>
        }
      </button>

      <AnimatePresence>
        {plan && (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-gray-100 overflow-hidden"
            style={{ boxShadow: "0 4px 24px rgba(0,0,0,0.06)" }}>
            <div className="px-5 py-3 flex items-center justify-between border-b border-gray-100"
              style={{ background: "linear-gradient(135deg,#fff7ed,#fff)" }}>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#FF6B00] flex items-center justify-center">
                  <Dumbbell className="w-3.5 h-3.5 text-white" />
                </div>
                <div>
                  <p className="font-black text-gray-900 text-sm">{bodyPart} · {duration} · {intensity}</p>
                  <p className="text-gray-400 text-xs">Powered by Claude AI</p>
                </div>
              </div>
              <button onClick={generate}
                className="flex items-center gap-1 text-xs font-bold text-[#FF6B00] hover:opacity-70 transition">
                <RefreshCw className="w-3 h-3" /> New
              </button>
            </div>
            <div className="px-5 py-5">
              <pre className="whitespace-pre-wrap font-sans text-sm text-gray-700 leading-relaxed">{plan}</pre>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── App Features Promo ────────────────────────────────────────────────────────
const APP_FEATURES = [
  { icon: Watch,      label: "Apple Watch Sync",      desc: "Real-time heart rate & workout data synced automatically.", locked: true },
  { icon: Activity,   label: "Live Progress Tracking", desc: "Every rep, set, and PR logged and graphed over time.", locked: true },
  { icon: Camera,     label: "Progress Photos",        desc: "Side-by-side before/after comparison built right in.", locked: true },
  { icon: Heart,      label: "Nutrition & Macros AI",  desc: "Claude-powered meal plans matched to your training split.", locked: true },
  { icon: Users,      label: "Trainer Community",      desc: "Private channels and direct messaging with your coaches.", locked: true },
  { icon: TrendingUp, label: "Body Composition",       desc: "Track weight, body fat, and muscle mass over time.", locked: true },
  { icon: MessageCircle, label: "24/7 AI Coach Chat",  desc: "Ask Coach Max anything, any time. No waiting.", locked: true },
  { icon: Shield,     label: "Habit & Accountability", desc: "Daily check-ins, streak tracking, and nudge alerts.", locked: true },
];

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function TrialDashboardPage() {
  const [, navigate]       = useLocation();
  const [token, setToken]  = useState("");
  const [user, setUser]    = useState<TrialUser | null>(null);
  const [verifying, setVerifying] = useState(true);
  const [error, setError]  = useState("");
  const [activeTab, setActiveTab]   = useState<"workout" | "chat">("workout");
  const [activeTrainer, setActiveTrainer] = useState<typeof TRAINERS[0] | null>(null);
  const [chatUsed, setChatUsed] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tok = params.get("token");
    if (!tok) { setError("No trial token found. Please start your trial first."); setVerifying(false); return; }
    setToken(tok);

    fetch(`${API}/api/trial-access/verify?token=${encodeURIComponent(tok)}`)
      .then(r => r.json())
      .then(data => {
        if (data.active) {
          setUser({ email: data.email, name: data.name, trialEndsAt: data.trialEndsAt, chatUsed: data.chatUsed });
          setChatUsed(data.chatUsed);
        } else {
          setError(data.error || "Trial verification failed. Contact support.");
        }
      })
      .catch(() => setError("Could not verify your trial. Please refresh."))
      .finally(() => setVerifying(false));
  }, []);

  const daysLeft = user
    ? Math.max(0, Math.ceil((new Date(user.trialEndsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;

  if (verifying) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-10 h-10 animate-spin text-[#FF6B00] mx-auto mb-4" />
          <p className="text-white/50 font-medium">Activating your trial…</p>
        </div>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center px-6">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-7 h-7 text-white/30" />
          </div>
          <h2 className="text-2xl font-black text-white mb-2">Access Not Found</h2>
          <p className="text-white/40 mb-6">{error || "Could not verify your trial access."}</p>
          <button onClick={() => navigate("/enroll")}
            className="px-8 py-3 rounded-xl text-white font-black text-sm transition-all hover:opacity-90"
            style={{ background: "#FF6B00" }}>
            Get Trial Access →
          </button>
        </div>
      </div>
    );
  }

  const firstName = user.name?.split(" ")[0] || "Athlete";

  return (
    <div className="min-h-screen bg-gray-50">

      {/* ── Sticky Header ─────────────────────────────────────────────────────── */}
      <div className="bg-black sticky top-0 z-40 border-b border-white/10">
        <div className="max-w-6xl mx-auto px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#FF6B00] flex items-center justify-center">
              <Zap className="w-3.5 h-3.5 text-white" fill="currentColor" />
            </div>
            <span className="font-black text-white text-sm">P2P FitTech AI</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
              style={{ background: daysLeft <= 1 ? "rgba(239,68,68,0.15)" : "rgba(255,107,0,0.15)", color: daysLeft <= 1 ? "#ef4444" : "#FF6B00", border: `1px solid ${daysLeft <= 1 ? "rgba(239,68,68,0.3)" : "rgba(255,107,0,0.3)"}` }}>
              <Clock className="w-3 h-3" />
              {daysLeft}d left
            </div>
            <a href="https://apps.apple.com" target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-white text-xs font-black transition-all hover:opacity-90"
              style={{ background: "linear-gradient(135deg,#FF6B00,#ff8c00)" }}>
              <Apple className="w-3 h-3" /> Get App
            </a>
          </div>
        </div>
      </div>

      {/* ── HERO ──────────────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden" style={{ background: "linear-gradient(135deg,#0a0a0a 0%,#1a0800 50%,#0a0a0a 100%)" }}>
        {/* Subtle grid overlay */}
        <div className="absolute inset-0 opacity-5" style={{ backgroundImage: "linear-gradient(rgba(255,107,0,0.5) 1px,transparent 1px),linear-gradient(90deg,rgba(255,107,0,0.5) 1px,transparent 1px)", backgroundSize: "40px 40px" }} />

        <div className="relative max-w-6xl mx-auto px-6 py-16 sm:py-24">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full mb-6 text-xs font-black"
              style={{ background: "rgba(255,107,0,0.15)", border: "1px solid rgba(255,107,0,0.35)", color: "#FF6B00" }}>
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF6B00] animate-pulse" />
              TRIAL ACTIVE — {daysLeft} DAYS REMAINING
            </div>

            {/* Main headline */}
            <h1 className="text-5xl sm:text-7xl font-black text-white leading-none mb-4">
              Welcome,<br />
              <span style={{ color: "#FF6B00" }}>{firstName}.</span>
            </h1>
            <p className="text-white/50 text-xl max-w-lg mb-10">
              Your AI fitness experience is live. Build your workout, meet your trainers, and feel the difference — free for 7 days.
            </p>

            {/* Quick action buttons */}
            <div className="flex flex-wrap gap-3">
              <button onClick={() => { setActiveTab("workout"); document.getElementById("tools")?.scrollIntoView({ behavior: "smooth" }); }}
                className="flex items-center gap-2 px-6 py-3.5 rounded-2xl text-white font-black text-sm transition-all hover:scale-105 active:scale-95"
                style={{ background: "linear-gradient(135deg,#FF6B00,#ff8c00)", boxShadow: "0 8px 24px rgba(255,107,0,0.4)" }}>
                <Dumbbell className="w-4 h-4" /> Build Workout
              </button>
              <button onClick={() => { setActiveTab("chat"); document.getElementById("tools")?.scrollIntoView({ behavior: "smooth" }); }}
                className="flex items-center gap-2 px-6 py-3.5 rounded-2xl font-black text-sm transition-all hover:scale-105 active:scale-95"
                style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", color: "#fff" }}>
                <MessageCircle className="w-4 h-4" /> Chat with Trainer
              </button>
            </div>
          </motion.div>

          {/* Floating stats */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
            className="flex flex-wrap gap-4 mt-14">
            {[
              { label: "AI Trainers", value: "7" },
              { label: "Workout Types", value: "50+" },
              { label: "Days of Access", value: "7" },
            ].map(s => (
              <div key={s.label} className="px-5 py-3 rounded-2xl"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
                <p className="text-2xl font-black text-white">{s.value}</p>
                <p className="text-white/40 text-xs font-medium">{s.label}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </div>

      {/* ── TRAINER HOUSE ─────────────────────────────────────────────────────── */}
      <div className="py-16" style={{ background: "#111" }}>
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-[#FF6B00] text-xs font-black uppercase tracking-widest mb-1">Your Trainer House</p>
              <h2 className="text-3xl sm:text-4xl font-black text-white">Meet Your Coaches</h2>
            </div>
            <p className="text-white/30 text-sm hidden sm:block">Tap any trainer to start a preview session</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {TRAINERS.map((trainer, i) => (
              <motion.div
                key={trainer.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07 }}
                onClick={() => setActiveTrainer(trainer)}
                className={`relative rounded-2xl overflow-hidden cursor-pointer group bg-gradient-to-br ${trainer.gradient}`}
                style={{ border: `1px solid ${trainer.accent}22`, aspectRatio: "3/4" }}
              >
                {/* Hover glow */}
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-all duration-300 rounded-2xl"
                  style={{ boxShadow: `inset 0 0 0 1.5px ${trainer.accent}66` }} />

                {/* Content */}
                <div className="absolute inset-0 flex flex-col justify-between p-4">
                  {/* Avatar */}
                  <div className="flex justify-between items-start">
                    <div className="w-12 h-12 rounded-full flex items-center justify-center text-lg font-black text-white"
                      style={{ background: `${trainer.accent}33`, border: `2px solid ${trainer.accent}55` }}>
                      {trainer.initials}
                    </div>
                    <div className="w-6 h-6 rounded-full bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all">
                      <Video className="w-3 h-3 text-white" />
                    </div>
                  </div>

                  {/* Info */}
                  <div>
                    <p className="text-xs font-black mb-0.5" style={{ color: trainer.accent }}>{trainer.specialty}</p>
                    <p className="text-white font-black text-sm leading-tight mb-2">{trainer.name}</p>
                    <div className="text-white/40 text-xs leading-relaxed hidden sm:block">
                      {trainer.certs.slice(0, 2).map(c => (
                        <p key={c} className="truncate">· {c}</p>
                      ))}
                    </div>
                    <button className="mt-3 w-full py-2 rounded-xl text-xs font-black text-white transition-all"
                      style={{ background: `${trainer.accent}33`, border: `1px solid ${trainer.accent}44` }}>
                      Preview Session
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* ── ACTIVE TOOLS ──────────────────────────────────────────────────────── */}
      <div id="tools" className="py-16 bg-gray-50">
        <div className="max-w-3xl mx-auto px-6">
          <div className="text-center mb-8">
            <p className="text-[#FF6B00] text-xs font-black uppercase tracking-widest mb-1">Your Free Tools</p>
            <h2 className="text-3xl sm:text-4xl font-black text-gray-900">Start Training Now</h2>
          </div>

          {/* Tab bar */}
          <div className="flex gap-2 mb-8 p-1 rounded-2xl bg-gray-200/60 w-fit mx-auto">
            {([
              { id: "workout" as const, label: "Build My Workout", icon: Dumbbell },
              { id: "chat"    as const, label: "AI Coach Chat",    icon: MessageCircle },
            ]).map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${activeTab === id ? "text-white shadow-lg" : "text-gray-500 hover:text-gray-700"}`}
                style={activeTab === id ? { background: "linear-gradient(135deg,#FF6B00,#ff8c00)" } : {}}>
                <Icon className="w-4 h-4" /> {label}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            {activeTab === "workout" && (
              <motion.div key="workout" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <div className="bg-white rounded-3xl p-7 shadow-sm border border-gray-100">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-2xl bg-orange-50 flex items-center justify-center">
                      <Sparkles className="w-5 h-5 text-[#FF6B00]" />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-gray-900">AI Workout Builder</h3>
                      <p className="text-gray-400 text-sm">Pick your target · Set duration · Go</p>
                    </div>
                  </div>
                  <WorkoutBuilder token={token} />
                </div>
              </motion.div>
            )}

            {activeTab === "chat" && (
              <motion.div key="chat" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <div className="bg-white rounded-3xl p-7 shadow-sm border border-gray-100">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-2xl bg-orange-50 flex items-center justify-center">
                      <MessageCircle className="w-5 h-5 text-[#FF6B00]" />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-gray-900">AI Trainer Chat</h3>
                      <p className="text-gray-400 text-sm">Pick a trainer below and start your free preview session</p>
                    </div>
                  </div>

                  {chatUsed ? (
                    <div className="text-center py-8">
                      <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
                        <Lock className="w-7 h-7 text-red-400" />
                      </div>
                      <h4 className="text-xl font-black text-gray-900 mb-2">Free Preview Used</h4>
                      <p className="text-gray-500 text-sm mb-6 max-w-xs mx-auto">
                        You've used your free coaching preview. Download the app for unlimited 1-on-1 sessions with all 7 trainers.
                      </p>
                      <a href="https://apps.apple.com" target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl text-white font-black text-sm transition-all hover:opacity-90"
                        style={{ background: "linear-gradient(135deg,#FF6B00,#ff8c00)" }}>
                        <Apple className="w-4 h-4" /> Download the App
                      </a>
                    </div>
                  ) : (
                    <div>
                      <p className="text-gray-500 text-sm mb-4">Choose your trainer — tap their card to open the session:</p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {TRAINERS.map(t => (
                          <button key={t.id} onClick={() => setActiveTrainer(t)}
                            className={`flex items-center gap-2.5 p-3 rounded-2xl text-left transition-all hover:scale-[1.02] active:scale-[0.98] bg-gradient-to-br ${t.gradient}`}
                            style={{ border: `1px solid ${t.accent}33` }}>
                            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-black text-white shrink-0"
                              style={{ background: `${t.accent}44` }}>
                              {t.initials}
                            </div>
                            <div className="min-w-0">
                              <p className="text-white font-black text-xs truncate">{t.name.split(" ")[0]}</p>
                              <p className="text-xs truncate" style={{ color: t.accent }}>{t.specialty}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                      <p className="text-center text-gray-400 text-xs mt-4">
                        <Lock className="w-3 h-3 inline mr-1" />1 free exchange · unlimited access in the app
                      </p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ── APP FEATURES PROMO ─────────────────────────────────────────────────── */}
      <div className="py-16 bg-white">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-10">
            <p className="text-[#FF6B00] text-xs font-black uppercase tracking-widest mb-1">Full App Experience</p>
            <h2 className="text-3xl sm:text-4xl font-black text-gray-900 mb-2">Everything Waiting for You</h2>
            <p className="text-gray-400">These features unlock when you download the app with your trial login.</p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {APP_FEATURES.map(({ icon: Icon, label, desc }) => (
              <div key={label} className="relative rounded-2xl p-5 border border-gray-100 overflow-hidden group"
                style={{ background: "#fafafa" }}>
                <div className="absolute top-3 right-3">
                  <Lock className="w-3.5 h-3.5 text-gray-300" />
                </div>
                <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center mb-3">
                  <Icon className="w-5 h-5 text-[#FF6B00]" />
                </div>
                <p className="font-black text-gray-900 text-sm mb-1">{label}</p>
                <p className="text-gray-500 text-xs leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>

          {/* Sync data row */}
          <div className="mt-8 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6"
            style={{ background: "linear-gradient(135deg,#0a0a0a,#1a0800)", border: "1px solid rgba(255,107,0,0.2)" }}>
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center shrink-0"
              style={{ background: "rgba(255,107,0,0.15)", border: "1px solid rgba(255,107,0,0.3)" }}>
              <Watch className="w-8 h-8 text-[#FF6B00]" />
            </div>
            <div className="flex-1 text-center sm:text-left">
              <p className="text-white font-black text-lg mb-1">Connect & Sync Your Wearables</p>
              <p className="text-white/50 text-sm">Apple Watch, Garmin, Fitbit, Whoop — your data feeds directly into your AI coaching plan. Your trainer sees everything in real time.</p>
            </div>
            <a href="https://apps.apple.com" target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 px-6 py-3 rounded-2xl text-white font-black text-sm transition-all hover:opacity-90 whitespace-nowrap shrink-0"
              style={{ background: "linear-gradient(135deg,#FF6B00,#ff8c00)" }}>
              <Apple className="w-4 h-4" /> Get the App
            </a>
          </div>
        </div>
      </div>

      {/* ── FIND YOUR TRAINER ─────────────────────────────────────────────────── */}
      <div className="py-16 bg-gray-50">
        <div className="max-w-4xl mx-auto px-6">
          <div className="text-center mb-8">
            <p className="text-[#FF6B00] text-xs font-black uppercase tracking-widest mb-1">Coaching Options</p>
            <h2 className="text-3xl sm:text-4xl font-black text-gray-900">Find Your Trainer</h2>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              {
                icon: Sparkles,
                title: "AI Trainer",
                desc: "Always on. Never tired. Coach Max adapts your plan daily based on your performance, sleep, and goals.",
                tags: ["24/7 Available", "Adaptive Plans", "Instant Feedback"],
                cta: "Train with AI",
                dark: false,
              },
              {
                icon: Users,
                title: "Live Human Trainer",
                desc: "Real certified coaches, real 1-on-1 video sessions. Same platform, same app — your choice.",
                tags: ["Certified Coaches", "Live Video Sessions", "Personal Accountability"],
                cta: "Book a Session",
                dark: true,
              },
            ].map(({ icon: Icon, title, desc, tags, cta, dark }) => (
              <div key={title} className={`rounded-3xl p-7 ${dark ? "text-white" : "bg-white border border-gray-100"}`}
                style={dark ? { background: "linear-gradient(135deg,#0a0a0a,#1a0800)", border: "1px solid rgba(255,107,0,0.2)" } : {}}>
                <div className="w-12 h-12 rounded-2xl mb-4 flex items-center justify-center"
                  style={{ background: dark ? "rgba(255,107,0,0.15)" : "#fff7ed" }}>
                  <Icon className="w-6 h-6 text-[#FF6B00]" />
                </div>
                <h3 className={`text-xl font-black mb-2 ${dark ? "text-white" : "text-gray-900"}`}>{title}</h3>
                <p className={`text-sm mb-4 leading-relaxed ${dark ? "text-white/50" : "text-gray-500"}`}>{desc}</p>
                <div className="flex flex-wrap gap-2 mb-5">
                  {tags.map(t => (
                    <span key={t} className="px-3 py-1 rounded-full text-xs font-bold"
                      style={dark ? { background: "rgba(255,107,0,0.15)", color: "#FF6B00" } : { background: "#fff7ed", color: "#FF6B00" }}>
                      {t}
                    </span>
                  ))}
                </div>
                <a href="https://apps.apple.com" target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm font-black transition-all hover:opacity-70"
                  style={{ color: "#FF6B00" }}>
                  {cta} <ChevronRight className="w-4 h-4" />
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── UPGRADE CTA ───────────────────────────────────────────────────────── */}
      <div className="py-20" style={{ background: "linear-gradient(135deg,#0a0a0a 0%,#1a0800 50%,#0a0a0a 100%)" }}>
        <div className="max-w-4xl mx-auto px-6 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full mb-6 text-xs font-black"
              style={{ background: "rgba(255,107,0,0.15)", border: "1px solid rgba(255,107,0,0.3)", color: "#FF6B00" }}>
              <Flame className="w-3.5 h-3.5" />
              UPGRADE YOUR ACCESS
            </div>
            <h2 className="text-4xl sm:text-6xl font-black text-white mb-4 leading-none">
              Ready to go<br />
              <span style={{ color: "#FF6B00" }}>all in?</span>
            </h2>
            <p className="text-white/40 text-lg mb-12 max-w-xl mx-auto">
              Unlock the full app, all 7 trainers, Apple Watch sync, progress tracking, and unlimited AI coaching.
            </p>

            <div className="grid sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
              {/* $9.99/mo */}
              <div className="rounded-3xl p-7 text-left"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}>
                <p className="text-white/50 text-xs font-black uppercase tracking-widest mb-3">First Month</p>
                <div className="flex items-end gap-1.5 mb-1">
                  <span className="text-5xl font-black text-white">$9.99</span>
                  <span className="text-white/30 mb-1.5">/mo</span>
                </div>
                <p className="text-white/40 text-sm mb-5">Then $19.99/mo · Cancel anytime</p>
                <ul className="space-y-2 mb-6">
                  {["Full app access", "All 7 AI trainers", "Apple Watch sync", "Unlimited coaching chat"].map(f => (
                    <li key={f} className="flex items-center gap-2 text-white/70 text-sm">
                      <Check className="w-3.5 h-3.5 text-[#FF6B00] shrink-0" strokeWidth={3} />{f}
                    </li>
                  ))}
                </ul>
                <button onClick={() => navigate("/enroll")}
                  className="w-full py-3.5 rounded-2xl text-white font-black text-sm transition-all hover:opacity-90"
                  style={{ background: "rgba(255,107,0,0.25)", border: "1px solid rgba(255,107,0,0.4)" }}>
                  Start First Month — $9.99
                </button>
              </div>

              {/* $49.99/yr */}
              <div className="rounded-3xl p-7 text-left relative overflow-hidden"
                style={{ background: "linear-gradient(135deg,#FF6B00,#e55f00)", boxShadow: "0 20px 60px rgba(255,107,0,0.4)" }}>
                <div className="absolute top-4 right-4 flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/20 text-white text-xs font-black">
                  <Crown className="w-3 h-3" /> BEST VALUE
                </div>
                <p className="text-white/70 text-xs font-black uppercase tracking-widest mb-3">Annual Plan</p>
                <div className="flex items-end gap-1.5 mb-1">
                  <span className="text-5xl font-black text-white">$49.99</span>
                  <span className="text-white/60 mb-1.5">/yr</span>
                </div>
                <p className="text-white/70 text-sm mb-5">Just $4.17/mo · Save 79%</p>
                <ul className="space-y-2 mb-6">
                  {["Everything in Monthly", "Priority trainer access", "Progress photo vault", "Founding member price locked"].map(f => (
                    <li key={f} className="flex items-center gap-2 text-white text-sm">
                      <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={3} />{f}
                    </li>
                  ))}
                </ul>
                <button onClick={() => navigate("/enroll/annual")}
                  className="w-full py-3.5 rounded-2xl font-black text-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
                  style={{ background: "rgba(0,0,0,0.2)", color: "#fff" }}>
                  Go Annual — $49.99/yr
                </button>
              </div>
            </div>

            <p className="text-white/20 text-xs mt-8">
              Trial ends {new Date(user.trialEndsAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })} · Use your same login in the app
            </p>
          </motion.div>
        </div>
      </div>

      {/* Video Session Modal */}
      <AnimatePresence>
        {activeTrainer && (
          <VideoSessionModal
            trainer={activeTrainer}
            token={token}
            chatUsed={chatUsed}
            onClose={() => setActiveTrainer(null)}
            onChatUsed={() => { setChatUsed(true); setUser(u => u ? { ...u, chatUsed: true } : u); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
