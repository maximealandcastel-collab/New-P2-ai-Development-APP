import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import {
  Bot, Dumbbell, Heart, Palette, Megaphone, BookOpen,
  CreditCard, ShieldCheck, Wifi, CheckCircle2, BarChart3,
  Building2, ArrowRight, Stethoscope, Users, Layers, Lock,
  Cpu, ChevronDown, Phone, Watch, Activity, Briefcase, Video
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { useTheme } from "@/context/ThemeContext";
import { Link } from "wouter";

const fadeIn = { initial: { opacity: 0, y: 20 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-50px" } };

function EnterpriseSection({ isDark, subColor, headingColor }: { isDark: boolean; subColor: string; headingColor: string }) {
  const [activeTab, setActiveTab] = useState<"gym" | "clinical">("gym");
  const [openSections, setOpenSections] = useState<string[]>(["core","ai","business","video","moat"]);

  const toggleSection = (id: string) =>
    setOpenSections(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const card = isDark ? "bg-[#0d1117] border-white/8" : "bg-white border-gray-200";
  const innerCard = isDark ? "bg-white/[0.03] border-white/5" : "bg-gray-50 border-gray-100";
  const textColor = isDark ? "text-white" : "text-gray-900";
  const mutedColor = isDark ? "text-gray-500" : "text-gray-400";

  const gymSections = [
    {
      id: "core",
      icon: <Cpu className="w-4 h-4 text-[#FF6B00]" />,
      title: "Core Platform — Included",
      items: [
        { label: "Free API Access", desc: "Secure REST & Webhook APIs — plug-and-play with your existing gym software, CRM, and apps." },
        { label: "Custom UI / UX Built", desc: "White-label admin, trainer, and member dashboards. Mobile-first, kiosk-ready." },
        { label: "Trained AI (Fitness-Specific)", desc: "AI built on exercise science, injury-aware programming, and behavioral coaching. Chat & voice ready." },
        { label: "Data Integration Layer", desc: "Apple Watch, Fitbit, Whoop, InBody, nutrition apps, and session logs — all connected." },
      ],
    },
    {
      id: "ai",
      icon: <Bot className="w-4 h-4 text-[#FF6B00]" />,
      title: "AI-Driven Features",
      items: [
        { label: "Personalized Training Engine", desc: "Adapts workouts to progress, recovery, and injuries. Auto-regulates volume and deloads." },
        { label: "AI Nutrition Intelligence", desc: "Goal-based meal guidance with dietary preferences, grocery suggestions, and supplement logic." },
        { label: "Client Retention & Churn Prevention AI", desc: "Flags drop-off risk, auto-engages at-risk clients, and keeps streak systems alive." },
        { label: "Trainer Co-Pilot", desc: "Build programs in seconds. Saves trainers 10–15 hrs/week." },
      ],
    },
    {
      id: "business",
      icon: <Briefcase className="w-4 h-4 text-[#FF6B00]" />,
      title: "Business & Revenue Layer",
      items: [
        { label: "Monetization Tools", desc: "Tiered memberships, AI upsells, digital products, and hybrid coaching — built in." },
        { label: "Analytics & Executive Dashboard", desc: "LTV per member, trainer performance, class utilization, and revenue forecasting." },
        { label: "Automation & Workflows", desc: "Onboarding sequences, missed-session follow-ups, check-in reminders, and progress reports." },
      ],
    },
    {
      id: "security",
      icon: <Lock className="w-4 h-4 text-[#FF6B00]" />,
      title: "Security & Infrastructure",
      items: [
        { label: "Enterprise-Grade Security", desc: "End-to-end encryption, role-based access, and OAuth / SSO ready." },
        { label: "Compliance-Aware Design", desc: "HIPAA-adjacent safeguards. Data ownership stays with your gym." },
        { label: "Scalable Infrastructure", desc: "Cloud-native, multi-location, and franchise-ready." },
      ],
    },
    {
      id: "addons",
      icon: <Layers className="w-4 h-4 text-[#FF6B00]" />,
      title: "Optional Add-Ons",
      items: [
        { label: "AI Voice Coach", desc: "Hands-free voice-guided workouts and real-time coaching." },
        { label: "Computer Vision Form Analysis", desc: "Live movement feedback via camera-based AI." },
        { label: "Smart Mirror / Kiosk Mode", desc: "Dedicated hardware interface for gym floor deployment." },
        { label: "Corporate Wellness Programs", desc: "Employer-sponsored fitness programs integrated into the platform." },
        { label: "Insurance / Employer Integrations", desc: "Connect fitness outcomes to employer benefits and incentives." },
        { label: "Trainer & Program Marketplace", desc: "Monetize trainer expertise through a built-in digital marketplace." },
      ],
    },
    {
      id: "onboarding",
      icon: <Users className="w-4 h-4 text-[#FF6B00]" />,
      title: "Onboarding Process",
      items: [
        { label: "Initial Discovery & Intake", desc: "Structured intake session with ownership and management covering business goals, class structure, training philosophy, and revenue model." },
        { label: "Trainer-Level Working Sessions", desc: "Live sessions with all personal trainers to capture training styles, programming logic, coaching methodologies, and communication habits." },
        { label: "Data Migration", desc: "Review and ingestion of active client programs, workout templates, progress data, notes, and assessments — cleaned and structured for AI." },
        { label: "AI Model Calibration", desc: "Platform adapts to your gym's training philosophy, trainer preferences, and client demographics — AI supports trainers instead of replacing them." },
        { label: "Operational Readiness Validation", desc: "Confirm data integrity before launch, validate workflows for trainers and admins, final sign-off prior to full deployment." },
      ],
    },
  ];

  const clinicalSections = [
    {
      id: "marketplace",
      icon: <Users className="w-4 h-4 text-[#FF6B00]" />,
      title: "Nursing Employment Marketplace",
      items: [
        { label: "What It Is", desc: "A real employment marketplace for CNAs, LPNs, RNs, and travel nurses to find temporary, per-diem, and short-term facility work — fast. AI-assisted shift matching + booking." },
        { label: "Nurse-Side Flow", desc: "AI chatbot identifies location, license, and availability — then returns facilities currently short-staffed, pay rates, shift length, and distance. Handles booking, credential verification, and onboarding steps." },
        { label: "Why It Works", desc: "Nurses don't want job boards — they want work now. Facilities don't want resumes — they want coverage now. Your edge is AI interaction + cross-training capability." },
        { label: "Phase 2 — Traveling Nurses", desc: "Multi-state licensing support, housing coordination integrations, longer contracts (4–13 weeks), premium pay discovery. Same AI copilot scales to location-hopping and credential portability." },
      ],
    },
    {
      id: "virtualpt",
      icon: <Video className="w-4 h-4 text-[#FF6B00]" />,
      title: "Virtual Physical Therapy System",
      items: [
        { label: "The Problem", desc: "Facilities face PT shortages, burnout, missed therapy sessions, and compliance risk. P2P solves this with a tablet-based PT system deployed in nursing homes and hospitals." },
        { label: "Mode A — Live Remote PT", desc: "Licensed, board-certified PT appears via video and guides the patient in real time. Facility staff assists with positioning and equipment. True tele-PT." },
        { label: "Mode B — AI-Guided Protocol PT", desc: "For non-mobile patients who need guided movement or rehab protocols without live PT. Tablet displays session, AI PT guides the patient, aide provides equipment. System logs session completion, movement compliance, and progress markers." },
        { label: "What Facilities Pay For", desc: "Reduced staffing gaps, reduced missed sessions, reduced compliance risk, increased patient engagement, and lower cost than full-time PT staff. Budget-justifiable." },
      ],
    },
    {
      id: "moat",
      icon: <ShieldCheck className="w-4 h-4 text-[#FF6B00]" />,
      title: "Clinical Moat & Compliance",
      items: [
        { label: "The Real Moat", desc: "Standardized clinical protocols + data captured from real clinicians. Over time, every PT session strengthens the platform's clinical intelligence — a compounding data advantage." },
        { label: "Not Just AI", desc: "The moat is not 'AI', 'video calls', or 'tablets' — it's the proprietary clinical protocol layer built from real licensed practitioner workflows." },
        { label: "HIPAA-Aligned Workflows", desc: "Compliance and audit logging built in. All clinical AI outputs are guided, assisted, protocol-based, and clinician-supervised. AI never prescribes, diagnoses, or overrides licensed clinical staff." },
        { label: "Facility Dashboard", desc: "Staffing dashboard with real-time coverage visibility, shift management, compliance tracking, and outcome reporting across locations." },
      ],
    },
  ];

  const sections = activeTab === "gym" ? gymSections : clinicalSections;

  return (
    <section className={`py-28 sm:py-40 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${isDark ? "bg-[#0a0e14]" : "bg-gray-50"}`}>
      <div className="page-container">
        {/* Header */}
        <motion.div {...fadeIn} className="text-center mb-20">
          <h2 className={`text-3xl sm:text-4xl md:text-5xl font-black ${headingColor} tracking-tight mb-5 leading-[1.1]`}>
            Built for Institutions That Demand More
          </h2>
          <p className={`${subColor} text-lg max-w-2xl mx-auto leading-[1.85]`}>
            Not just software — an AI-powered operating system for modern fitness businesses and clinical facilities. Trains members. Empowers trainers. Scales revenue.
          </p>
        </motion.div>

        {/* Tab switcher */}
        <div className="flex justify-center mb-10">
          <div className={`flex rounded-2xl p-1 border ${isDark ? "bg-white/[0.03] border-white/8" : "bg-white border-gray-200"} shadow-sm`}>
            {([
              { id: "gym" as const, label: "Gym & Fitness", icon: <Dumbbell className="w-4 h-4" /> },
              { id: "clinical" as const, label: "Clinical & Nursing", icon: <Stethoscope className="w-4 h-4" /> },
            ]).map((tab) => (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); setOpenSections(tab.id === "gym" ? ["core","ai","business","video","moat"] : ["core","ai","legal","moat"]); }}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${
                  activeTab === tab.id
                    ? "bg-[#FF6B00] text-white shadow-md shadow-[#FF6B00]/25"
                    : `${subColor} hover:text-[#FF6B00]`
                }`}
              >
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Accordion sections */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            {sections.map((sec) => {
              const isOpen = openSections.includes(sec.id);
              return (
              <div key={sec.id} className={`rounded-2xl border ${card} overflow-hidden`}>
                <button
                  onClick={() => toggleSection(sec.id)}
                  className={`w-full flex items-center justify-between px-7 py-6 text-left transition-colors hover:bg-[#FF6B00]/[0.03]`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#FF6B00]/10 border border-[#FF6B00]/20 flex items-center justify-center flex-shrink-0">
                      {sec.icon}
                    </div>
                    <span className={`font-bold text-base ${textColor}`}>{sec.title}</span>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-[#FF6B00] transition-transform flex-shrink-0 ${isOpen ? "rotate-180" : ""}`} />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: "easeInOut" }}
                      className="overflow-hidden"
                    >
                      <div className={`px-7 pb-9 border-t ${isDark ? "border-white/5" : "border-gray-100"}`}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-7">
                          {sec.items.map((item) => (
                            <div key={item.label} className={`rounded-xl border p-7 ${innerCard}`}>
                              <div className="flex items-start gap-3 mb-4">
                                <CheckCircle2 className="w-4 h-4 text-[#FF6B00] flex-shrink-0 mt-0.5" />
                                <p className={`text-sm font-bold ${textColor} leading-snug`}>{item.label}</p>
                              </div>
                              <p className={`text-[13px] ${mutedColor} leading-relaxed pl-6`}>{item.desc}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              );
            })}
          </motion.div>
        </AnimatePresence>

        {/* Contact CTA */}
        <motion.div
          {...fadeIn}
          className={`mt-16 rounded-3xl border ${isDark ? "bg-[#0d1117] border-white/8" : "bg-gray-900 border-white/10"} p-14 text-center relative overflow-hidden`}
        >
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[200px] bg-[#FF6B00] opacity-[0.06] blur-[120px] rounded-full pointer-events-none" />
          <div className="relative z-10">
            <p className="text-xs font-bold tracking-widest text-[#FF6B00] uppercase mb-3">Ready to Scale?</p>
            <h3 className="text-2xl md:text-3xl font-bold text-white mb-4">Contact Us for More Details</h3>
            <p className="text-gray-400 text-sm max-w-xl mx-auto mb-8 leading-relaxed">
              Every enterprise deployment is custom-built around your business. Talk to our team to learn what P2P FitTech AI can do for your gym, facility, or organization.
            </p>
            <a
              href="mailto:redacted-c87b3ab920cb@example.invalid"
              className="gradient-btn inline-flex items-center gap-2 text-white px-8 py-3.5 rounded-full font-bold text-sm"
            >
              <Phone className="w-4 h-4" /> Contact For More Details
            </a>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

export default function FeaturesPage() {
  const { isDark } = useTheme();

  const pageBg = isDark ? "bg-[#0a0e14]" : "bg-background";
  const altBg = isDark ? "bg-[#0d1117]" : "bg-gray-50/80";
  const headingColor = isDark ? "text-white" : "text-gray-900";
  const subColor = isDark ? "text-gray-400" : "text-gray-600";
  const cardBg = isDark ? "bg-[#12161d] border-white/5" : "bg-white border-gray-200/80";
  const cardHover = isDark ? "hover:border-[#FF6B00]/20" : "hover:border-[#FF6B00]/30 hover:shadow-md";
  const deepDiveBg = isDark ? "bg-[#12161d] border-white/5" : "bg-white border-gray-200/80";
  const statBg = isDark ? "bg-[#12161d] border-white/5" : "bg-white border-gray-200";

  const features = [
    { icon: <Bot className="w-6 h-6" />, title: "AI Program Builder", desc: "Generate hypertrophy, strength, rehab, or sport-specific programs in seconds with intelligent periodization." },
    { icon: <Heart className="w-6 h-6" />, title: "Habit Coaching", desc: "Track sleep, nutrition, hydration, and lifestyle habits alongside training for complete client wellness." },
    { icon: <BarChart3 className="w-6 h-6" />, title: "Progress Analytics", desc: "Visual dashboards with performance trends, compliance rates, and predictive plateau detection." },
    { icon: <Dumbbell className="w-6 h-6" />, title: "Guided Trainer", desc: "Step-by-step trainer-guided workout flows for Basic plan members — structured sessions with real-time cues and progression tracking.", plan: "Basic" },
    { icon: <Palette className="w-6 h-6" />, title: "White Labeling", desc: "Fully branded app experience — your logo, colors, and domain. Clients see your brand, not ours." },
    { icon: <Megaphone className="w-6 h-6" />, title: "Business Automation", desc: "Auto-schedule sessions, send announcements, onboard clients, and manage workflows effortlessly." },
    { icon: <BookOpen className="w-6 h-6" />, title: "Content Library", desc: "Host exercise videos, nutrition guides, and educational docs. Build passive income through premium content." },
    { icon: <CreditCard className="w-6 h-6" />, title: "Financial Tools", desc: "Built-in subscriptions, custom sales pages, and revenue tracking — no external payment platform needed." },
    { icon: <ShieldCheck className="w-6 h-6" />, title: "Rehab Protocols", desc: "Clinical-informed recovery workflows with pain input tracking, ROM feedback, and compliance monitoring." },
    { icon: <Wifi className="w-6 h-6" />, title: "Remote Coaching", desc: "Full remote delivery with real-time messaging, video consultations, and asynchronous program updates." },
  ];

  const deepDives = [
    {
      title: "AI-Powered Program Design",
      subtitle: "Intelligence meets coaching",
      desc: "Our AI engine analyzes client history, injury status, available equipment, and performance data to generate programs that rival expert-designed plans. It handles progressive overload, deload timing, and exercise substitutions automatically.",
      bullets: ["Periodization-aware programming", "Injury history integration", "Auto-deload detection", "Exercise substitution engine"],
      icon: <Bot className="w-8 h-8" />,
    },
    {
      title: "Complete Business Suite",
      subtitle: "Scale without the overhead",
      desc: "Everything you need to run a coaching business — from client onboarding flows to payment collection, session scheduling, and automated follow-ups. Replace 5+ tools with one platform.",
      bullets: ["Automated client onboarding", "Integrated payment processing", "Session scheduling & reminders", "Custom sales pages & funnels"],
      icon: <Megaphone className="w-8 h-8" />,
    },
    {
      title: "White-Label Experience",
      subtitle: "Your brand, front and center",
      desc: "Clients interact with your brand exclusively. Custom logos, color schemes, domains, and app branding mean your clients never see P2P — they only see you.",
      bullets: ["Custom app icon & splash", "Branded color scheme", "Custom domain support", "Branded email templates"],
      icon: <Palette className="w-8 h-8" />,
    },
  ];

  const stats = [
    { value: "2,000+", label: "Coaches & Clinics" },
    { value: "98%", label: "Completion Rate" },
    { value: "1M+", label: "Data Points Tracked" },
    { value: "1,500+", label: "Active Programs" },
  ];

  return (
    <div className={`min-h-screen ${pageBg} text-foreground font-sans overflow-x-hidden`}>
      <Navbar />

      {/* Hero */}
      <section className={`relative pb-32 sm:pb-44 overflow-hidden ${pageBg} grid-bg`} style={{ paddingTop: "clamp(7rem, 14vw, 12rem)" }}>
        <div className="absolute top-[-5%] left-[-10%] w-[500px] h-[500px] bg-[#FF6B00] opacity-[0.06] blur-[180px] rounded-full pointer-events-none" />
        <div className="page-container relative z-10">
          <motion.div {...fadeIn} className="max-w-5xl">
            <h1 className={`text-3xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl font-black tracking-tight leading-[1.1] mb-8 ${headingColor}`}>
              Every tool you need, <span className="gradient-text glow-text-orange">nothing you don't.</span>
            </h1>
            <p className={`text-lg ${subColor} max-w-3xl leading-[1.85]`}>
              AI-powered program design. White-label branding. Payment processing and remote coaching — all in one platform that replaces your entire tool stack.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Feature Grid — 9 cards */}
      <section className={`py-28 sm:py-40 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${altBg}`}>
        <div className="page-container">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10 lg:gap-12">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                className={`${cardBg} ${cardHover} border rounded-2xl p-10 group cursor-pointer transition-all duration-300`}
              >
                <div className="w-14 h-14 bg-[#FF6B00]/10 rounded-xl flex items-center justify-center mb-7 text-[#FF6B00] group-hover:bg-[#FF6B00] group-hover:text-white group-hover:shadow-[0_0_20px_rgba(255,107,0,0.4)] transition-all duration-300">
                  {f.icon}
                </div>
                <div className="flex items-center gap-2 mb-2">
                  <h3 className={`text-lg font-bold ${headingColor}`}>{f.title}</h3>
                  {"plan" in f && f.plan && (
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#FF6B00]/10 text-[#FF6B00] border border-[#FF6B00]/20">
                      {f.plan}
                    </span>
                  )}
                </div>
                <p className={`${subColor} text-sm leading-relaxed`}>{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Deep Dives — alternating */}
      <section className={`py-28 sm:py-40 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${pageBg}`}>
        <div className="page-container space-y-28">
          {deepDives.map((dd, i) => (
            <motion.div
              key={dd.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className={`flex flex-col ${i % 2 === 1 ? 'lg:flex-row-reverse' : 'lg:flex-row'} gap-16 items-center`}
            >
              {/* Visual */}
              <div className={`flex-1 ${deepDiveBg} border rounded-3xl p-16 flex items-center justify-center`}>
                <div className="text-center">
                  <div className="w-24 h-24 bg-[#FF6B00]/10 rounded-3xl flex items-center justify-center mx-auto mb-6 text-[#FF6B00] shadow-[0_0_30px_rgba(255,107,0,0.15)]">
                    {dd.icon}
                  </div>
                  <p className={`text-sm font-semibold ${isDark ? 'text-gray-500' : 'text-gray-400'} uppercase tracking-wide`}>{dd.subtitle}</p>
                </div>
              </div>

              {/* Content */}
              <div className="flex-1">
                <h3 className={`text-2xl md:text-3xl font-bold ${headingColor} mb-6`}>{dd.title}</h3>
                <p className={`${subColor} leading-relaxed mb-8 text-base`}>{dd.desc}</p>
                <ul className="space-y-4">
                  {dd.bullets.map((b, bi) => (
                    <li key={bi} className={`flex items-center gap-3 text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'} font-medium`}>
                      <CheckCircle2 className="w-4 h-4 text-[#FF6B00] shrink-0" /> {b}
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Stats Bar */}
      <section className={`py-28 sm:py-40 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${altBg}`}>
        <div className="page-container">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-12">
            {stats.map((s, i) => (
              <motion.div
                key={s.label}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className={`${statBg} border rounded-2xl p-10 text-center`}
              >
                <p className={`text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black gradient-text mb-1`}>{s.value}</p>
                <p className={`text-sm ${subColor} font-medium`}>{s.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Enterprise — Live */}
      <EnterpriseSection isDark={isDark} subColor={subColor} headingColor={headingColor} />

      {/* CTA */}
      <section className={`py-36 relative overflow-hidden ${isDark ? "bg-[#0d1117]" : "bg-gray-900"}`}>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-[#FF6B00] opacity-[0.08] blur-[150px] rounded-full pointer-events-none" />
        <div className="page-container relative z-10 text-center">
          <motion.div {...fadeIn} className="max-w-3xl mx-auto">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight mb-6 text-white glow-text-orange text-center">
              Ready to see it in action?
            </h2>
            <p className="text-lg text-center text-gray-400 mb-10 max-w-lg mx-auto leading-relaxed">
              Start your free trial today and explore every feature with full access — no credit card required.
            </p>
            <div className="flex justify-center">
              <Link href="/sign-in" className="gradient-btn text-white px-10 py-4 rounded-full font-semibold text-sm inline-block">
                Start Free Trial
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
