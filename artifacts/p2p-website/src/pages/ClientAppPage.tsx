import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Dumbbell, Brain, HeartPulse, ArrowRight, CheckCircle2,
  Star, Zap, Target, Play, Smartphone, ChevronRight, ChevronLeft
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { useTheme } from "@/context/ThemeContext";
import { Link } from "wouter";

const fadeIn = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-40px" },
  transition: { duration: 0.5 }
};

const BASE = import.meta.env.BASE_URL;

const AI_TRAINERS = [
  {
    img: `${BASE}images/trainer-gabriel.jpeg`,
    name: "Gabriel Rowling",
    specialty: "Physique Maintenance",
    tag: "Body Recomposition",
    rating: "4.9",
    sessions: "2,340",
    desc: "Builds lean, sustainable physique programs tailored to your lifestyle. Specializes in body recomposition and progressive overload.",
    color: "#FF6B00",
  },
  {
    img: `${BASE}images/trainer-jonathan-new.jpeg`,
    name: "Jonathan Eldino",
    specialty: "Weight Loss Coach",
    tag: "Fat Burn & Cardio",
    rating: "4.8",
    sessions: "3,120",
    desc: "High-intensity fat-loss programming with science-backed nutrition guidance. Makes cardio feel like a competition.",
    color: "#FF8C00",
  },
  {
    img: `${BASE}images/trainer-muscle.jpeg`,
    name: "Devon Carter",
    specialty: "Muscle Gain Specialist",
    tag: "Hypertrophy",
    rating: "4.9",
    sessions: "2,780",
    desc: "Advanced hypertrophy protocols for serious muscle building. Optimizes volume, frequency, and recovery for maximum gains.",
    color: "#E05A00",
  },
  {
    img: `${BASE}images/trainer-natalie-new.jpeg`,
    name: "Natalie Telmina",
    specialty: "Wellness & Balance",
    tag: "Mind-Body Wellness",
    rating: "5.0",
    sessions: "1,890",
    desc: "Holistic fitness blending strength, mobility, and mindfulness. Rated #1 for consistency and client well-being.",
    color: "#FF6B00",
  },
];

const APP_STEPS = [
  {
    step: "01",
    title: "Tell Us Your Goals",
    desc: "Select your target body area, available equipment, and fitness level. Takes under 60 seconds.",
    screen: `${BASE}images/app-screen-1.jpg`,
  },
  {
    step: "02",
    title: "Pick Your Equipment",
    desc: "Home, gym, or bodyweight — the AI builds your plan around what you actually have access to.",
    screen: `${BASE}images/app-screen-2.jpg`,
  },
  {
    step: "03",
    title: "Your Plan is Ready",
    desc: "A full personalized program is generated instantly. Start your first workout in seconds.",
    screen: `${BASE}images/app-screen-3.jpg`,
  },
];

// ── App Preview Slideshow Component ────────────────────────────────────────
const SLIDES = [
  {
    img: `app-preview-2.jpeg`,
    label: "Dashboard & Progress",
    caption: "Track daily goals, water intake, and assigned workouts at a glance.",
  },
  {
    img: `app-preview-1.jpeg`,
    label: "Body Scan & Workout Builder",
    caption: "AI body scan generates a tailored split — your program in seconds.",
  },
  {
    img: `app-preview-3.jpeg`,
    label: "Goal Setup Onboarding",
    caption: "Build muscle, lose fat, improve endurance, or get toned — you choose.",
  },
];

function AppPreviewSlideshow({ isDark, altBg, headingColor, subColor, base }: {
  isDark: boolean; altBg: string; headingColor: string; subColor: string; base: string;
}) {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startTimer = () => {
    timerRef.current = setInterval(() => {
      setCurrent((c) => (c + 1) % SLIDES.length);
    }, 3200);
  };

  useEffect(() => {
    if (!paused) startTimer();
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [paused]);

  const goTo = (i: number) => {
    if (timerRef.current) clearInterval(timerRef.current);
    setCurrent(i);
    if (!paused) startTimer();
  };

  const prev = () => goTo((current - 1 + SLIDES.length) % SLIDES.length);
  const next = () => goTo((current + 1) % SLIDES.length);

  const slide = SLIDES[current];

  return (
    <section className={`py-28 sm:py-40 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${altBg} overflow-hidden`}>
      <div className="page-container">
        <div className="grid lg:grid-cols-2 gap-16 items-center">

          {/* Left — text + feature list */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <p className="text-sm font-semibold text-[#FF6B00] tracking-wide uppercase mb-3">Inside the App</p>
            <h2 className={`text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black ${headingColor} tracking-tight mb-5`}>
              Every screen, <span className="gradient-text">built for performance</span>
            </h2>
            <p className={`text-base ${subColor} leading-relaxed mb-8`}>
              The P2P FitTech AI app is designed for the gym floor — scan your body, build a plan, track every rep, and let the AI coach you through it in real time.
            </p>

            {/* Feature list */}
            <div className="space-y-4 mb-8">
              {[
                { title: "AI Body Scan", desc: "Analyze muscle groups and generate a precision workout split" },
                { title: "Goal Onboarding", desc: "Build muscle, lose fat, get toned — AI tailors everything to you" },
                { title: "Live Progress Tracking", desc: "Daily goals, water intake, assigned workouts — all in one view" },
                { title: "Exercise Library", desc: "500+ exercises with reps, sets, and duration — one tap to start" },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3">
                  <div className="w-5 h-5 rounded-full bg-[#FF6B00]/10 flex items-center justify-center shrink-0 mt-0.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#FF6B00]" />
                  </div>
                  <div>
                    <span className={`text-sm font-semibold ${headingColor}`}>{item.title}</span>
                    <span className={`text-sm ${subColor}`}> — {item.desc}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Slide caption */}
            <AnimatePresence mode="wait">
              <motion.div
                key={current}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.3 }}
                className={`rounded-2xl border px-5 py-4 ${isDark ? "bg-[#0d1117] border-white/8" : "bg-white border-gray-200"}`}
              >
                <p className="text-xs font-bold text-[#FF6B00] uppercase tracking-widest mb-1">{slide.label}</p>
                <p className={`text-sm ${subColor}`}>{slide.caption}</p>
              </motion.div>
            </AnimatePresence>
          </motion.div>

          {/* Right — slideshow */}
          <div className="flex flex-col items-center gap-6">
            {/* Main image with phone frame */}
            <div
              className="relative"
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
            >
              {/* Ambient glow */}
              <div className="absolute inset-[-30px] bg-[#FF6B00] opacity-[0.10] blur-[70px] rounded-full pointer-events-none -z-10" />

              {/* Phone frame */}
              <div
                className={`relative w-[300px] sm:w-[340px] rounded-[44px] border-4 overflow-hidden shadow-2xl ${
                  isDark ? "border-white/15 bg-[#0d1117]" : "border-gray-300 bg-gray-100"
                }`}
                style={{ aspectRatio: "9/19.5" }}
              >
                {/* Notch */}
                <div className={`absolute top-3 left-1/2 -translate-x-1/2 w-24 h-5 ${isDark ? "bg-black" : "bg-gray-200"} rounded-full z-20`} />

                {/* Slide image */}
                <AnimatePresence mode="wait">
                  <motion.img
                    key={current}
                    src={`${base}images/${slide.img}`}
                    alt={slide.label}
                    initial={{ opacity: 0, scale: 1.04 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.45, ease: "easeInOut" }}
                    className="w-full h-full object-cover object-top"
                  />
                </AnimatePresence>

                {/* Progress bar at bottom of phone */}
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/30 z-30">
                  <motion.div
                    className="h-full bg-[#FF6B00]"
                    key={current}
                    initial={{ width: "0%" }}
                    animate={{ width: paused ? undefined : "100%" }}
                    transition={{ duration: 3.2, ease: "linear" }}
                  />
                </div>
              </div>

              {/* Prev / Next arrows */}
              <button
                onClick={prev}
                className={`absolute left-[-18px] top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center shadow-lg transition-all ${
                  isDark
                    ? "bg-[#0d1117] border border-white/10 text-gray-400 hover:text-white hover:border-white/25"
                    : "bg-white border border-gray-200 text-gray-500 hover:text-gray-900 hover:border-gray-300"
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={next}
                className={`absolute right-[-18px] top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center shadow-lg transition-all ${
                  isDark
                    ? "bg-[#0d1117] border border-white/10 text-gray-400 hover:text-white hover:border-white/25"
                    : "bg-white border border-gray-200 text-gray-500 hover:text-gray-900 hover:border-gray-300"
                }`}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Dot + label navigation */}
            <div className="flex items-center gap-3">
              {SLIDES.map((s, i) => (
                <button
                  key={i}
                  onClick={() => goTo(i)}
                  className={`flex items-center gap-2 transition-all duration-300 ${
                    i === current ? "opacity-100" : "opacity-40 hover:opacity-70"
                  }`}
                >
                  <span className={`rounded-full transition-all duration-300 ${
                    i === current ? "w-5 h-2 bg-[#FF6B00]" : "w-2 h-2 bg-[#FF6B00]/50"
                  }`} />
                </button>
              ))}
              <span className={`text-xs ml-1 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                {current + 1} / {SLIDES.length}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function ClientAppPage() {
  const { isDark } = useTheme();
  const [activeStep, setActiveStep] = useState(0);
  const [activeTrainer, setActiveTrainer] = useState<number | null>(null);

  const pageBg = isDark ? "bg-[#0a0e14]" : "bg-background";
  const altBg = isDark ? "bg-[#0d1117]" : "bg-gray-50/80";
  const headingColor = isDark ? "text-white" : "text-gray-900";
  const subColor = isDark ? "text-gray-400" : "text-gray-600";
  const cardBg = isDark ? "bg-[#12161d] border-white/5" : "bg-white border-gray-200/80";
  const cardHover = isDark ? "hover:border-[#FF6B00]/20" : "hover:border-[#FF6B00]/30 hover:shadow-md";
  const phoneBg = isDark ? "bg-[#0d1117] border-white/8" : "bg-gray-100 border-gray-200";

  const pillars = [
    { icon: <Dumbbell className="w-7 h-7" />, title: "Personalized Programs", desc: "Every workout built for your goals, fitness level, and available equipment. No templates — your plan evolves as you do." },
    { icon: <Brain className="w-7 h-7" />, title: "Real-Time AI Guidance", desc: "Get live coaching cues, rest timers, and form reminders during every workout. Like a personal trainer in your pocket." },
    { icon: <HeartPulse className="w-7 h-7" />, title: "Recovery Intelligence", desc: "Track sleep, soreness, and readiness. The app adjusts your next session based on how recovered you actually are." },
  ];

  return (
    <div className={`min-h-screen ${pageBg} text-foreground font-sans overflow-x-hidden`}>
      <Navbar />

      {/* ── HERO ── */}
      <section className={`relative min-h-[92vh] flex items-center pt-32 sm:pt-40 lg:pt-48 pb-16 overflow-hidden grid-bg`}>
        <div className="absolute top-[-10%] right-[-5%] w-[600px] h-[600px] bg-[#FF6B00] opacity-[0.07] blur-[180px] rounded-full pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-[#FF6B00] opacity-[0.04] blur-[140px] rounded-full pointer-events-none" />

        <div className="page-container relative z-10 w-full">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
            {/* Left */}
            <div>
              <motion.div
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border ${isDark ? "border-[#FF6B00]/30 bg-[#FF6B00]/10" : "border-[#FF6B00]/25 bg-[#FF6B00]/8"} text-[#FF6B00] text-sm font-medium mb-7`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Available on iOS & Android
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08 }}
                className={`text-3xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl font-black tracking-tight leading-[1.1] mb-6 ${headingColor}`}
              >
                Your AI Trainer<br />
                <span className="gradient-text glow-text-orange">Is Ready Now.</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.15 }}
                className={`text-lg ${subColor} max-w-xl leading-relaxed mb-8`}
              >
                Choose from elite AI coaches. Tell them your goals, your equipment, your schedule. Get a personalized program in seconds — and a trainer that pushes you every rep.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.22 }}
                className="flex flex-wrap gap-3 mb-8"
              >
                {/* App Store */}
                <a href="#download" className="gradient-btn text-white px-6 py-3.5 rounded-full text-sm font-semibold flex items-center gap-2 no-underline">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
                  App Store
                </a>
                {/* Google Play */}
                <a href="#download" className={`border border-[#FF6B00]/30 text-[#FF6B00] hover:bg-[#FF6B00]/10 px-6 py-3.5 rounded-full text-sm font-semibold flex items-center gap-2 transition-colors no-underline`}>
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M3.18 23.76c.37.2.8.2 1.19 0l11.46-6.62-2.52-2.52-10.13 9.14zm14.84-8.57L5.19 7.81 3.18.24c-.07-.26 0 23.5 0 23.52l14.84-8.57zm-3.21-5.57L3.37.24C3.18.14 2.96.18 2.79.3L15.31 11.3l-.5-.68zM20.82 11l-3.21-1.86-2.82 2.82 2.82 2.82 3.24-1.87c.92-.53.92-1.38-.03-1.91z"/></svg>
                  Google Play
                </a>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }}
                className="flex items-center gap-4"
              >
                <div className="flex -space-x-2">
                  {[1,2,3,4].map(i => (
                    <div key={i} className="w-8 h-8 rounded-full bg-[#FF6B00]/10 border-2 border-[#FF6B00]/20 flex items-center justify-center text-xs font-bold text-[#FF6B00]">{i}</div>
                  ))}
                </div>
                <div>
                  <div className="flex items-center gap-1 mb-0.5">
                    {[...Array(5)].map((_, i) => <Star key={i} className="w-3.5 h-3.5 fill-[#FF6B00] text-[#FF6B00]" />)}
                  </div>
                  <p className={`text-xs ${subColor}`}>4.9 · 2,000+ active users</p>
                </div>
              </motion.div>
            </div>

            {/* Right — Meet Your AI Coach Image */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, delay: 0.3 }}
              className="relative flex justify-center lg:justify-end"
            >
              <div className="relative w-full max-w-sm">
                {/* Glow behind image */}
                <div className="absolute inset-0 bg-[#FF6B00] opacity-[0.12] blur-[80px] rounded-3xl" />
                <div className={`relative rounded-3xl overflow-hidden border ${isDark ? "border-white/10" : "border-gray-200"} shadow-2xl`}>
                  <img
                    src={`${BASE}images/meet-ai-coach.jpeg`}
                    alt="Meet Your AI Coach"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-auto object-cover"
                  />
                  {/* Overlay badge */}
                  <div className="absolute bottom-4 left-4 right-4">
                    <div className={`${isDark ? "bg-black/60" : "bg-white/80"} backdrop-blur-md rounded-xl px-4 py-3 border ${isDark ? "border-white/10" : "border-gray-200"}`}>
                      <p className={`text-xs font-semibold uppercase tracking-wide text-[#FF6B00] mb-0.5`}>P2P FitTech AI</p>
                      <p className={`font-bold ${headingColor} text-sm`}>Meet Your AI Coach</p>
                      <p className={`text-xs ${subColor}`}>Personalized. Adaptive. Always on.</p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className={`py-28 sm:py-40 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${altBg}`}>
        <div className="page-container">
          <motion.div {...fadeIn} className="text-center mb-28">
            <p className="text-sm font-semibold text-[#FF6B00] tracking-wide uppercase mb-3">Find Your Workout</p>
            <h2 className={`text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black ${headingColor} tracking-tight`}>
              Your perfect workout in <span className="gradient-text">3 steps</span>
            </h2>
            <p className={`text-base ${subColor} mt-4 max-w-xl mx-auto`}>
              No more scrolling through generic programs. Our AI builds yours in seconds.
            </p>
          </motion.div>

          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Steps list */}
            <div className="space-y-4">
              {APP_STEPS.map((s, i) => (
                <motion.button
                  key={i}
                  {...fadeIn}
                  transition={{ delay: i * 0.1 }}
                  onClick={() => setActiveStep(i)}
                  className={`w-full text-left p-6 rounded-2xl border transition-all duration-300 ${
                    activeStep === i
                      ? isDark ? "bg-[#12161d] border-[#FF6B00]/30 shadow-[0_0_30px_rgba(255,107,0,0.12)]" : "bg-white border-[#FF6B00]/30 shadow-md"
                      : isDark ? "bg-[#0d1117]/50 border-white/5 hover:border-white/10" : "bg-white border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <span className={`text-3xl font-black ${activeStep === i ? "text-[#FF6B00]" : isDark ? "text-white/10" : "text-gray-200"} transition-colors shrink-0 leading-none`}>
                      {s.step}
                    </span>
                    <div className="flex-1">
                      <h3 className={`font-bold text-base mb-1.5 ${headingColor}`}>{s.title}</h3>
                      <AnimatePresence>
                        {activeStep === i && (
                          <motion.p
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className={`text-sm ${subColor} leading-relaxed`}
                          >
                            {s.desc}
                          </motion.p>
                        )}
                      </AnimatePresence>
                    </div>
                    {activeStep === i && <ChevronRight className="w-5 h-5 text-[#FF6B00] shrink-0 mt-0.5" />}
                  </div>
                </motion.button>
              ))}
            </div>

            {/* Phone mockup */}
            <motion.div
              key={activeStep}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="flex justify-center"
            >
              <div className="relative w-[260px] sm:w-[300px]">
                {/* Phone frame */}
                <div className={`relative rounded-[40px] border-4 overflow-hidden shadow-2xl ${isDark ? "border-white/15 bg-[#0d1117]" : "border-gray-300 bg-gray-100"}`}
                  style={{ aspectRatio: "9/19" }}>
                  {/* Notch */}
                  <div className={`absolute top-3 left-1/2 -translate-x-1/2 w-24 h-5 ${isDark ? "bg-black" : "bg-gray-200"} rounded-full z-20`} />
                  {/* Screen content */}
                  <img
                    src={APP_STEPS[activeStep].screen}
                    alt={APP_STEPS[activeStep].title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                  {/* Step label overlay */}
                  <div className="absolute bottom-4 left-3 right-3 bg-[#FF6B00] rounded-xl py-2 px-3 text-center">
                    <p className="text-white text-xs font-bold">Step {APP_STEPS[activeStep].step} — {APP_STEPS[activeStep].title}</p>
                  </div>
                </div>
                {/* Glow */}
                <div className="absolute inset-[-20px] bg-[#FF6B00] opacity-[0.10] blur-[50px] rounded-full pointer-events-none -z-10" />
                {/* Step dots */}
                <div className="flex justify-center gap-2 mt-5">
                  {APP_STEPS.map((_, i) => (
                    <button key={i} onClick={() => setActiveStep(i)} className={`w-2 h-2 rounded-full transition-all ${activeStep === i ? "bg-[#FF6B00] w-6" : isDark ? "bg-white/20" : "bg-gray-300"}`} />
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── AI TRAINERS GRID ── */}
      <section className={`py-28 sm:py-40 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${pageBg}`}>
        <div className="page-container">
          <motion.div {...fadeIn} className="text-center mb-28">
            <p className="text-sm font-semibold text-[#FF6B00] tracking-wide uppercase mb-3">Your AI Squad</p>
            <h2 className={`text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black ${headingColor} tracking-tight mb-4`}>
              Choose Your <span className="gradient-text">AI Trainer</span>
            </h2>
            <p className={`text-base ${subColor} max-w-xl mx-auto mb-3`}>
              Each AI trainer has a distinct specialty, coaching style, and programming philosophy — pick the one that matches your vibe.
            </p>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF6B00]/10 border border-[#FF6B00]/25 text-[#FF6B00] text-xs font-bold">
              30+ AI Trainer Personas Available at Launch
            </span>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-12">
            {AI_TRAINERS.map((trainer, i) => (
              <motion.div
                key={trainer.name}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                onHoverStart={() => setActiveTrainer(i)}
                onHoverEnd={() => setActiveTrainer(null)}
                className={`${cardBg} ${cardHover} border rounded-2xl overflow-hidden group cursor-pointer transition-all duration-300 ${activeTrainer === i ? (isDark ? "border-[#FF6B00]/30 shadow-[0_0_30px_rgba(255,107,0,0.12)]" : "border-[#FF6B00]/30 shadow-lg") : ""}`}
              >
                {/* Trainer Photo */}
                <div className="relative overflow-hidden" style={{ aspectRatio: "3/4" }}>
                  <img
                    src={trainer.img}
                    alt={trainer.name}
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                  {/* Gradient overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  {/* Tag */}
                  <div className="absolute top-3 left-3">
                    <span className="bg-[#FF6B00] text-white text-xs font-bold px-2.5 py-1 rounded-full">{trainer.tag}</span>
                  </div>
                  {/* Rating */}
                  <div className="absolute bottom-3 right-3 flex items-center gap-1 bg-black/50 backdrop-blur-sm px-2 py-1 rounded-full">
                    <Star className="w-3 h-3 fill-[#FF6B00] text-[#FF6B00]" />
                    <span className="text-white text-xs font-bold">{trainer.rating}</span>
                  </div>
                  {/* AI Badge */}
                  <div className="absolute bottom-3 left-3">
                    <span className={`text-xs font-bold px-2 py-1 rounded-full ${isDark ? "bg-white/10 backdrop-blur-sm text-white border border-white/20" : "bg-white/80 text-gray-800"}`}>AI Trainer</span>
                  </div>
                </div>

                {/* Info */}
                <div className="p-4">
                  <h3 className={`font-bold ${headingColor} mb-0.5`}>{trainer.name}</h3>
                  <p className="text-[#FF6B00] text-xs font-semibold mb-2">{trainer.specialty}</p>
                  <p className={`text-xs ${subColor} leading-relaxed mb-3`}>{trainer.desc}</p>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs ${subColor}`}>{trainer.sessions} sessions</span>
                    <div className={`w-7 h-7 rounded-full bg-[#FF6B00]/10 flex items-center justify-center group-hover:bg-[#FF6B00] transition-colors`}>
                      <Play className={`w-3 h-3 ${isDark ? "text-[#FF6B00] group-hover:text-white" : "text-[#FF6B00] group-hover:text-white"} transition-colors`} />
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── APP UI PREVIEW — AUTO-ADVANCING SLIDESHOW ── */}
      <AppPreviewSlideshow isDark={isDark} altBg={altBg} headingColor={headingColor} subColor={subColor} base={BASE} />

      {/* ── 3 PILLARS ── */}
      <section className={`py-28 sm:py-40 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${pageBg}`}>
        <div className="page-container">
          <motion.div {...fadeIn} className="text-center mb-24">
            <h2 className={`text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black ${headingColor} tracking-tight`}>
              The <span className="gradient-text">AI advantage</span>
            </h2>
          </motion.div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {pillars.map((p, i) => (
              <motion.div
                key={p.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className={`${cardBg} ${cardHover} border rounded-2xl p-10 group transition-all duration-300`}
              >
                <div className="w-12 h-12 bg-[#FF6B00]/10 rounded-xl flex items-center justify-center mb-5 text-[#FF6B00] group-hover:bg-[#FF6B00] group-hover:text-white group-hover:shadow-[0_0_25px_rgba(255,107,0,0.4)] transition-all duration-300">
                  {p.icon}
                </div>
                <h3 className={`text-lg font-bold ${headingColor} mb-2`}>{p.title}</h3>
                <p className={`text-sm ${subColor} leading-relaxed`}>{p.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── DOWNLOAD CTA ── */}
      <section id="download" className="py-36 bg-gray-900 relative overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[400px] bg-[#FF6B00] opacity-[0.08] blur-[160px] rounded-full pointer-events-none" />
        <div className="page-container relative z-10 text-center">
          <motion.div {...fadeIn} className="max-w-4xl mx-auto">
            <div className="w-16 h-16 bg-[#FF6B00]/10 rounded-2xl flex items-center justify-center mx-auto mb-6 text-[#FF6B00]">
              <Smartphone className="w-8 h-8" />
            </div>
            <h2 className="text-4xl md:text-5xl font-bold text-white tracking-tight mb-5 glow-text-orange text-center">
              Train smarter<br />starting today.
            </h2>
            <p className="text-center text-gray-400 text-lg mb-10 max-w-xl mx-auto leading-relaxed">
              Download P2P FitTech AI, choose your trainer, and get your personalized program in under 2 minutes.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-8">
              {/* App Store Button */}
              <motion.a
                href="#"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="gradient-btn text-white px-8 py-4 rounded-full font-semibold text-base flex items-center gap-3 no-underline"
              >
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
                <div className="text-left">
                  <div className="text-xs opacity-80">Download on the</div>
                  <div className="text-base font-bold leading-none">App Store</div>
                </div>
              </motion.a>

              {/* Google Play Button */}
              <motion.a
                href="#"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="border border-[#FF6B00]/40 text-white hover:bg-[#FF6B00]/10 px-8 py-4 rounded-full font-semibold text-base flex items-center gap-3 no-underline transition-colors"
              >
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor"><path d="M3.18 23.76c.37.2.8.2 1.19 0l11.46-6.62-2.52-2.52-10.13 9.14zm14.84-8.57L5.19 7.81 3.18.24c-.07-.26 0 23.5 0 23.52l14.84-8.57zm-3.21-5.57L3.37.24C3.18.14 2.96.18 2.79.3L15.31 11.3l-.5-.68zM20.82 11l-3.21-1.86-2.82 2.82 2.82 2.82 3.24-1.87c.92-.53.92-1.38-.03-1.91z"/></svg>
                <div className="text-left">
                  <div className="text-xs opacity-80">Get it on</div>
                  <div className="text-base font-bold leading-none">Google Play</div>
                </div>
              </motion.a>
            </div>
            <p className="text-gray-500 text-sm">Free to download · Premium plans available</p>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
