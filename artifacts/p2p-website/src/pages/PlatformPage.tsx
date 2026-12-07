import { motion } from "framer-motion";
import { Plus, Users, Activity, Settings, ArrowRight, CheckCircle2, Zap, Globe, CreditCard, Smartphone, Heart, BarChart3, Shield, Layers } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { useTheme } from "@/context/ThemeContext";
import { Link } from "wouter";

const fadeIn = { initial: { opacity: 0, y: 20 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-50px" } };

export default function PlatformPage() {
  const { isDark } = useTheme();

  const pageBg = isDark ? "bg-[#0a0e14]" : "bg-background";
  const altBg = isDark ? "bg-[#0d1117]" : "bg-gray-50/80";
  const headingColor = isDark ? "text-white" : "text-gray-900";
  const subColor = isDark ? "text-gray-400" : "text-gray-600";
  const cardBg = isDark ? "bg-[#12161d] border-white/5" : "bg-white border-gray-200/80";
  const cardHover = isDark ? "hover:border-[#FF6B00]/20" : "hover:border-[#FF6B00]/30 hover:shadow-md";
  const mutedText = isDark ? "text-gray-500" : "text-gray-400";
  const archBg = isDark ? "bg-[#12161d] border-white/8" : "bg-white border-gray-200";
  const archLevelBg = isDark ? "bg-[#0d1117] border-white/5" : "bg-gray-50 border-gray-200";
  const integBg = isDark ? "bg-[#0d1117] border-white/5" : "bg-gray-50 border-gray-200";

  const pillars = [
    { icon: <Plus className="w-7 h-7" />, title: "Create", desc: "Build personalized training programs in seconds with AI that adapts to goals, injuries, equipment, and history.", bullets: ["AI-generated programs", "Body-area targeting", "Periodization templates", "Custom exercise library"] },
    { icon: <Users className="w-7 h-7" />, title: "Assign", desc: "Deploy plans to individuals, groups, or entire facilities. Programs auto-update as clients progress.", bullets: ["Individual & group assignment", "Facility-wide rollouts", "Tier-based difficulty", "Remote client delivery"] },
    { icon: <Activity className="w-7 h-7" />, title: "Track", desc: "Monitor every workout, compliance metric, and recovery signal in real time — zero spreadsheets.", bullets: ["Live workout feeds", "Compliance dashboards", "Performance trend charts", "Recovery scoring"] },
    { icon: <Settings className="w-7 h-7" />, title: "Adjust", desc: "The system auto-refines programs based on performance data, pain signals, and plateau detection.", bullets: ["Auto-adjusting intensity", "Plateau detection", "Injury-safe modifications", "Recovery-aware scheduling"] },
  ];

  const integrations = [
    { icon: <Heart className="w-6 h-6" />, name: "Apple Health", desc: "Sync biometrics, heart rate, sleep, and activity rings directly from iOS devices into client profiles." },
    { icon: <Activity className="w-6 h-6" />, name: "Google Fit", desc: "Pull daily movement data, step counts, and cardio metrics from Android and Wear OS devices automatically." },
    { icon: <Smartphone className="w-6 h-6" />, name: "Wearables", desc: "Connect Garmin, Fitbit, WHOOP, and Oura Ring for deep recovery, HRV, and sleep quality tracking." },
    { icon: <CreditCard className="w-6 h-6" />, name: "Clover", desc: "Process subscriptions, one-time sessions, and enterprise licenses with secure payment infrastructure built in." },
    { icon: <Zap className="w-6 h-6" />, name: "Zapier", desc: "Automate onboarding flows, CRM updates, email sequences, and task assignments across 5,000+ apps." },
    { icon: <Globe className="w-6 h-6" />, name: "Webhooks", desc: "Push real-time events to your own systems — completed sessions, milestone achievements, or compliance flags." },
    { icon: <BarChart3 className="w-6 h-6" />, name: "Analytics", desc: "Business dashboards with revenue tracking, client retention, program performance, and facility ROI metrics." },
    { icon: <Shield className="w-6 h-6" />, name: "HIPAA", desc: "End-to-end encryption, access controls, audit logs, and data residency options for medical facility compliance." },
  ];

  return (
    <div className={`min-h-screen ${pageBg} text-foreground font-sans overflow-x-hidden`} style={{ wordBreak: "break-word" }}>
      <Navbar />

      {/* Hero */}
      <section className={`relative pb-32 sm:pb-48 overflow-hidden ${pageBg} grid-bg`} style={{ paddingTop: "clamp(8rem, 16vw, 14rem)" }}>
        <div className="absolute top-[-5%] right-[-10%] w-[500px] h-[500px] bg-[#FF6B00] opacity-[0.06] blur-[180px] rounded-full pointer-events-none" />
        <div className="page-container relative z-10">
          <motion.div {...fadeIn} className="max-w-5xl">
            <h1 className={`text-3xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl font-black tracking-tight leading-[1.1] mb-10 ${headingColor}`}>
              The Complete Coaching{" "}
              <span className="gradient-text glow-text-orange">Operating System</span>
            </h1>
            <p className={`text-xl ${subColor} max-w-2xl leading-[2] mb-12`}>
              Program creation. Client management. Performance tracking. Intelligent auto-adjustment — all in one seamless platform built for coaches who scale.
            </p>
            <Link href="/sign-in" className="gradient-btn text-white px-10 py-4 rounded-full text-base font-semibold inline-flex items-center gap-2">
              Start Building <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Platform in Action — browser frame */}
      <section className={`py-36 sm:py-48 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${pageBg}`}>
        <div className="page-container">
          <motion.div {...fadeIn} className="text-center mb-20">
            <p className="text-sm font-semibold text-[#FF6B00] tracking-widest uppercase mb-6">Platform in Action</p>
            <h2 className={`text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black ${headingColor} tracking-tight mb-6`}>
              One dashboard. <span className="gradient-text">Every client.</span>
            </h2>
            <p className={`text-lg ${subColor} max-w-xl mx-auto leading-relaxed`}>Real-time coaching metrics for every client you manage — at a glance.</p>
          </motion.div>

          <motion.div {...fadeIn}>
            {/* Browser chrome */}
            <div className={`rounded-t-2xl border border-b-0 ${isDark ? 'bg-[#1c1c1c] border-white/10' : 'bg-gray-200 border-gray-300'} px-4 py-3 flex items-center gap-3`}>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <div className="w-3 h-3 rounded-full bg-yellow-400" />
                <div className="w-3 h-3 rounded-full bg-green-500" />
              </div>
              <div className={`flex-1 max-w-xs rounded-lg px-4 py-1.5 text-xs font-mono ${isDark ? 'bg-black/40 text-gray-500 border border-white/8' : 'bg-white text-gray-400 border border-gray-200'}`}>
                app.p2pfitechai.com/platform/overview
              </div>
              <div className="flex items-center gap-1 ml-auto">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span className={`text-[10px] font-bold ${isDark ? 'text-green-400' : 'text-green-600'}`}>LIVE</span>
              </div>
            </div>
            {/* Browser content */}
            <div className={`${isDark ? 'bg-[#0d1117] border-white/8' : 'bg-white border-gray-200'} border rounded-b-2xl p-8 md:p-10 shadow-2xl`}>
              {/* Top row stats */}
              <div className="grid grid-cols-2 gap-5 md:gap-6 mb-8">
                {[
                  { label: "Active Clients", val: "2,140", sub: "↑ 18% this month", color: "#FF6B00" },
                  { label: "Programs Live", val: "3,287", sub: "Across 47 facilities", color: "#FF8C00" },
                  { label: "Completion Rate", val: "96.4%", sub: "Industry avg: 61%", color: "#10b981" },
                  { label: "AI Response Time", val: "<200ms", sub: "99.9% uptime SLA", color: "#60a5fa" },
                ].map((s) => (
                  <div key={s.label} className={`${isDark ? 'bg-[#12161d] border-white/5' : 'bg-gray-50 border-gray-100'} border rounded-2xl p-5`}>
                    <p className={`text-[11px] font-bold uppercase tracking-wide mb-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{s.label}</p>
                    <p className="text-3xl font-black leading-none mb-1.5" style={{ color: s.color }}>{s.val}</p>
                    <p className={`text-[11px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>{s.sub}</p>
                  </div>
                ))}
              </div>
              {/* Activity rows */}
              <div className={`rounded-2xl border ${isDark ? 'bg-[#12161d] border-white/5' : 'bg-gray-50 border-gray-100'} p-5`}>
                <div className="flex items-center justify-between mb-3">
                  <p className={`text-xs font-black uppercase tracking-widest ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Live Activity Feed</p>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isDark ? 'bg-green-500/15 text-green-400' : 'bg-green-100 text-green-700'}`}>● Live</span>
                </div>
                {[
                  { name: "Equinox Studios — NYC", event: "47 clients completed upper body sessions", time: "2s ago" },
                  { name: "CrossFit Affiliate — Austin", event: "AI auto-adjusted 12 programs post-deload", time: "18s ago" },
                  { name: "F45 — Los Angeles", event: "New 8-week block deployed to 200 members", time: "1m ago" },
                  { name: "Gold's Gym — Chicago", event: "Churn risk alert: 3 clients flagged for re-engagement", time: "4m ago" },
                ].map((row, i) => (
                  <div key={i} className={`flex items-center justify-between py-2.5 ${i > 0 ? `border-t ${isDark ? 'border-white/[0.04]' : 'border-gray-100'}` : ''}`}>
                    <div className="flex items-center gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#FF6B00] shrink-0 mt-0.5" />
                      <div>
                        <p className={`text-xs font-bold ${isDark ? 'text-gray-300' : 'text-gray-800'}`}>{row.name}</p>
                        <p className={`text-[11px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>{row.event}</p>
                      </div>
                    </div>
                    <span className={`text-[10px] font-mono ${isDark ? 'text-gray-600' : 'text-gray-400'} shrink-0 ml-4`}>{row.time}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 4 Pillars */}
      <section className={`py-28 sm:py-40 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${altBg}`}>
        <div className="page-container">
          <motion.div {...fadeIn} className="text-center mb-16 md:mb-24">
            <h2 className={`text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black ${headingColor} tracking-tight`}>
              Four pillars. <span className="gradient-text">One system.</span>
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-12">
            {pillars.map((p, i) => (
              <motion.div
                key={p.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className={`${cardBg} ${cardHover} border rounded-3xl p-12 group cursor-pointer transition-all duration-300 glow-border-orange`}
              >
                <div className="w-16 h-16 bg-[#FF6B00]/10 rounded-2xl flex items-center justify-center mb-8 text-[#FF6B00] group-hover:bg-[#FF6B00] group-hover:text-white group-hover:shadow-[0_0_25px_rgba(255,107,0,0.4)] transition-all duration-300">
                  {p.icon}
                </div>
                <h3 className={`text-2xl font-bold ${headingColor} mb-5`}>{p.title}</h3>
                <p className={`${subColor} text-sm leading-relaxed mb-7`}>{p.desc}</p>
                <ul className="space-y-3.5">
                  {p.bullets.map((b, bi) => (
                    <li key={bi} className={`flex items-center gap-2.5 text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'} font-medium`}>
                      <CheckCircle2 className="w-4 h-4 text-[#FF6B00] shrink-0" /> {b}
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Integration Grid */}
      <section className={`py-28 sm:py-40 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${pageBg}`}>
        <div className="page-container">
          <motion.div {...fadeIn} className="text-center mb-10 md:mb-20">
            <h2 className={`text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black ${headingColor} tracking-tight`}>
              Connects to what you <span className="gradient-text">already use</span>
            </h2>
            <p className={`mt-4 text-base ${subColor} max-w-lg mx-auto`}>
              Seamless integration with health platforms, payment systems, and automation tools.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">
            {integrations.map((integ, i) => (
              <motion.div
                key={integ.name}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.06 }}
                className={`${integBg} border rounded-2xl p-8 flex flex-col gap-5 transition-all hover:border-[#FF6B00]/30 hover:shadow-sm`}
              >
                <div className="w-14 h-14 bg-[#FF6B00]/10 rounded-xl flex items-center justify-center text-[#FF6B00] shrink-0">
                  {integ.icon}
                </div>
                <div>
                  <span className={`text-sm font-bold ${headingColor} block mb-2`}>{integ.name}</span>
                  <p className={`text-xs leading-relaxed ${subColor}`}>{integ.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture Diagram */}
      <section className={`py-28 sm:py-40 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${altBg}`}>
        <div className="page-container">
          <motion.div {...fadeIn} className="text-center mb-10 md:mb-20">
            <p className="text-sm font-semibold text-[#FF6B00] tracking-wide uppercase mb-3">Architecture</p>
            <h2 className={`text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black ${headingColor} tracking-tight mb-4`}>
              Three layers. <span className="gradient-text">Infinite scale.</span>
            </h2>
            <p className={`text-base ${subColor} max-w-xl mx-auto leading-relaxed`}>
              Every component of P2P FitTech AI operates across three synchronized layers — giving coaches, the platform, and clients a unified real-time experience.
            </p>
          </motion.div>

          <motion.div {...fadeIn} className={`${archBg} border rounded-3xl p-10 md:p-14 space-y-8 mb-14`}>
            {[
              { label: "Coach Layer", desc: "Program creation, client management, analytics dashboard, business automation", color: "bg-[#FF6B00]", detail: "Coaches see every client, every metric, every program — live. Build, assign, and refine plans in minutes instead of hours.", tags: ["Program Builder", "Client CRM", "Revenue Dashboard", "Team Management"] },
              { label: "Platform Layer", desc: "AI engine, data pipeline, scheduling, notifications, payment processing", color: "bg-[#FF8C00]", detail: "The intelligent core processes millions of data points daily — adapting, scheduling, and optimizing without manual intervention.", tags: ["AI Engine", "Auto-Scheduling", "Payment Rails", "Push Notifications"] },
              { label: "Client Layer", desc: "Mobile app, workout execution, progress tracking, habit coaching, recovery", color: "bg-[#FFB347]", detail: "Clients experience their most personalized training plan yet — guided by AI memory that knows their history, goals, and limits.", tags: ["iOS & Android", "Workout Execution", "Progress Feed", "Recovery Scoring"] },
            ].map((layer, i) => (
              <motion.div
                key={layer.label}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.15 }}
                className={`${archLevelBg} border rounded-2xl p-8 flex items-start gap-7`}
              >
                <div className={`${layer.color} w-3 h-20 rounded-full shrink-0 mt-1 shadow-[0_0_12px_rgba(255,107,0,0.4)]`} />
                <div className="flex-1">
                  <h4 className={`font-bold text-lg mb-1.5 ${headingColor}`}>{layer.label}</h4>
                  <p className={`text-sm ${subColor} mb-4 leading-relaxed`}>{layer.detail}</p>
                  <div className="flex flex-wrap gap-2">
                    {layer.tags.map((tag) => (
                      <span key={tag} className={`text-xs font-semibold px-3 py-1 rounded-full ${isDark ? 'bg-[#FF6B00]/10 text-[#FF6B00] border border-[#FF6B00]/15' : 'bg-[#FF6B00]/8 text-[#FF6B00] border border-[#FF6B00]/20'}`}>{tag}</span>
                    ))}
                  </div>
                </div>
              </motion.div>
            ))}

            <div className="flex justify-center gap-2 pt-4">
              {[0, 1].map((i) => (
                <div key={i} className="flex flex-col items-center">
                  <div className="w-px h-8 bg-[#FF6B00]/30" />
                  <div className="w-2 h-2 rounded-full bg-[#FF6B00]/50" />
                </div>
              ))}
            </div>
            <p className={`text-center text-xs ${mutedText} uppercase tracking-wider font-semibold`}>
              Data flows bidirectionally between all layers in real time
            </p>
          </motion.div>

          {/* Stats Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { stat: "2,000+", label: "Active Coaches" },
              { stat: "96%", label: "Completion Rate" },
              { stat: "<200ms", label: "AI Response Time" },
              { stat: "99.9%", label: "Platform Uptime" },
            ].map((s, i) => (
              <motion.div
                key={s.stat}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className={`${archLevelBg} border rounded-2xl p-8 text-center`}
              >
                <p className="text-3xl font-bold gradient-text mb-1">{s.stat}</p>
                <p className={`text-xs font-semibold ${subColor} uppercase tracking-wide`}>{s.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className={`py-36 relative overflow-hidden ${isDark ? "bg-[#0d1117]" : "bg-gray-900"}`}>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-[#FF6B00] opacity-[0.08] blur-[150px] rounded-full pointer-events-none" />
        <div className="page-container relative z-10 text-center">
          <motion.div {...fadeIn} className="max-w-3xl mx-auto">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight mb-6 text-white glow-text-orange text-center">
              Start building your system
            </h2>
            <p className="text-lg text-center text-gray-400 mb-10 max-w-lg mx-auto leading-relaxed">
              Join 2,000+ coaches and clinics already using P2P FitTech AI to scale their practice.
            </p>
            <div className="flex justify-center">
              <Link href="/sign-in" className="gradient-btn text-white px-10 py-4 rounded-full font-semibold text-sm inline-block">
                Get Started Free
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
