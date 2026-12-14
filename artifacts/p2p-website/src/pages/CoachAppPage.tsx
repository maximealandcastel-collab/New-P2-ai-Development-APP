import { motion } from "framer-motion";
import {
  Clock, Users, Eye, CheckCircle2, ArrowRight, BarChart3,
  MessageSquare, Calendar, Zap, Shield, Target, Smartphone, Quote
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { useTheme } from "@/context/ThemeContext";
import { Link } from "wouter";

const fadeIn = { initial: { opacity: 0, y: 20 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-50px" } };

export default function CoachAppPage() {
  const { isDark } = useTheme();

  const pageBg = isDark ? "bg-[#0a0e14]" : "bg-background";
  const altBg = isDark ? "bg-[#0d1117]" : "bg-gray-50/80";
  const headingColor = isDark ? "text-white" : "text-gray-900";
  const subColor = isDark ? "text-gray-400" : "text-gray-600";
  const cardBg = isDark ? "bg-[#12161d] border-white/5" : "bg-white border-gray-200/80";
  const cardHover = isDark ? "hover:border-[#FF6B00]/20" : "hover:border-[#FF6B00]/30 hover:shadow-md";
  const checklistBg = isDark ? "bg-[#0d1117] border-white/5" : "bg-gray-50 border-gray-200";
  const stepBg = isDark ? "bg-[#12161d]" : "bg-white";
  const quoteBg = isDark ? "bg-[#12161d] border-white/8" : "bg-white border-gray-200";

  const benefits = [
    { icon: <Clock className="w-7 h-7" />, title: "Save 10+ Hours / Week", desc: "Automate program creation, scheduling, and client communication. Spend time coaching, not managing.", bullets: ["AI builds programs in 30s", "Auto-schedule based on recovery", "Bulk message entire client base", "Auto-generate progress reports"] },
    { icon: <Users className="w-7 h-7" />, title: "Scale to 100+ Clients", desc: "Manage individual, group, and facility clients from one dashboard without losing personalization.", bullets: ["Unlimited client capacity", "Group program deployment", "Facility-wide rollouts", "Remote + in-person clients"] },
    { icon: <Eye className="w-7 h-7" />, title: "Real-Time Visibility", desc: "See every client's workout in progress, compliance trends, and recovery status at a glance.", bullets: ["Live workout feed", "HRV & recovery scoring", "Compliance rate per client", "Plateau detection alerts"] },
  ];

  const checklist = [
    { icon: <BarChart3 className="w-5 h-5" />, text: "Performance analytics dashboard", desc: "Track every client's training load, progression curves, and compliance rate in a live, filterable dashboard." },
    { icon: <MessageSquare className="w-5 h-5" />, text: "In-app client messaging", desc: "Send check-ins, form corrections, and motivational messages directly inside the platform — no WhatsApp needed." },
    { icon: <Calendar className="w-5 h-5" />, text: "Smart session scheduling", desc: "Auto-schedule sessions around recovery data, availability windows, and progressive overload principles." },
    { icon: <Zap className="w-5 h-5" />, text: "AI program generation", desc: "Generate a complete 12-week periodized program for any client in under 30 seconds using your coaching style." },
    { icon: <Shield className="w-5 h-5" />, text: "Injury-aware modifications", desc: "AI flags pain reports and auto-swaps exercises to keep clients moving safely without interrupting their program." },
    { icon: <Target className="w-5 h-5" />, text: "Goal tracking & milestones", desc: "Set body composition, strength, or performance goals and celebrate client wins with automated milestone alerts." },
    { icon: <Smartphone className="w-5 h-5" />, text: "Cross-device sync", desc: "Your dashboard, your client's app, and all data stay perfectly in sync across iOS, Android, and the web." },
    { icon: <Users className="w-5 h-5" />, text: "Group program management", desc: "Build one program and deploy it to a class, team, or entire facility — with individual auto-adjustments applied." },
  ];

  const steps = [
    { num: "01", title: "Connect", desc: "Sign up and import your existing client roster or start fresh. Setup takes under 5 minutes." },
    { num: "02", title: "Build", desc: "Use AI to generate programs or create custom plans from scratch. Add exercises, set schemes, and periodization." },
    { num: "03", title: "Deploy", desc: "Assign programs to clients instantly. They receive it in the Client App with full exercise details and video demos." },
    { num: "04", title: "Optimize", desc: "Monitor real-time data, review compliance, and let the AI auto-adjust programs based on performance." },
  ];

  return (
    <div className={`min-h-screen ${pageBg} text-foreground font-sans overflow-x-hidden`}>
      <Navbar />

      {/* Hero */}
      <section className={`relative pb-20 sm:pb-28 overflow-hidden ${pageBg} grid-bg`} style={{ paddingTop: "clamp(7rem, 14vw, 12rem)" }}>
        <div className="absolute top-[-5%] right-[-10%] w-[500px] h-[500px] bg-[#FF6B00] opacity-[0.06] blur-[180px] rounded-full pointer-events-none" />
        <div className="page-container relative z-10">
          <div className="flex flex-col lg:flex-row items-center gap-12">
            <motion.div {...fadeIn} className="flex-1">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#FF6B00]/30 bg-[#FF6B00]/10 text-[#FF6B00] text-sm font-medium mb-6">
                <BarChart3 className="w-4 h-4" /> Coach App
              </div>
              <h1 className={`text-3xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl font-black tracking-tight leading-[1.1] mb-6 ${headingColor}`}>
                The Command Center for<br /><span className="gradient-text glow-text-orange">Elite Coaches</span>
              </h1>
              <p className={`text-lg ${subColor} max-w-xl leading-relaxed mb-8`}>
                Create programs, manage clients, track compliance, and scale your coaching business — all from one powerful dashboard.
              </p>
              <Link href="/sign-in" className="gradient-btn text-white px-8 py-3.5 rounded-full text-sm font-semibold inline-flex items-center gap-2">
                Start Free Trial <ArrowRight className="w-4 h-4" />
              </Link>
            </motion.div>

            {/* Browser Chrome Dashboard Mockup */}
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.7, delay: 0.3 }}
              className="flex-shrink-0 w-full max-w-lg"
            >
              {/* Browser chrome */}
              <div className={`rounded-t-2xl border border-b-0 ${isDark ? 'bg-[#1a1a1a] border-white/10' : 'bg-gray-100 border-gray-300'} px-3 py-2.5 flex items-center gap-2`}>
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <div className="w-3 h-3 rounded-full bg-yellow-400" />
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                </div>
                <div className={`flex-1 rounded-lg px-3 py-1 text-xs font-mono ${isDark ? 'bg-black/40 text-gray-500 border border-white/8' : 'bg-white text-gray-400 border border-gray-200'}`}>
                  app.p2pfitechai.com/coach/dashboard
                </div>
              </div>
              <div className={`${isDark ? 'bg-[#12161d] border-white/8' : 'bg-white border-gray-200'} border rounded-b-2xl p-8 shadow-2xl`}>
              <div className={`text-xs font-semibold uppercase tracking-wide ${isDark ? 'text-gray-500' : 'text-gray-400'} mb-5`}>Coach Dashboard</div>
              <div className="grid grid-cols-2 gap-5 mb-5">
                {[
                  { label: "Active Clients", val: "87", delta: "+12" },
                  { label: "Programs Running", val: "124", delta: "+8" },
                  { label: "Completion Rate", val: "96%", delta: "+3%" },
                  { label: "Avg RPE", val: "7.2", delta: "on target" },
                ].map((m) => (
                  <div key={m.label} className={`${isDark ? 'bg-[#0d1117] border-white/5' : 'bg-gray-50 border-gray-200'} border rounded-2xl p-5`}>
                    <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'} mb-1.5`}>{m.label}</p>
                    <p className={`text-2xl font-bold ${headingColor} leading-none mb-1`}>{m.val}</p>
                    <p className="text-[10px] text-green-500 font-bold">{m.delta}</p>
                  </div>
                ))}
              </div>
              <div className={`${isDark ? 'bg-[#0d1117] border-white/5' : 'bg-gray-50 border-gray-200'} border rounded-2xl p-5`}>
                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'} mb-2`}>Live Feed</p>
                {["Sarah K. started Upper Body Push", "Marcus T. completed Week 3 Deload", "Jordan M. logged HRV recovery 72"].map((item, i) => (
                  <div key={i} className={`flex items-center gap-2 py-1.5 ${i > 0 ? `border-t ${isDark ? 'border-white/5' : 'border-gray-100'}` : ''}`}>
                    <div className="w-1.5 h-1.5 rounded-full bg-[#FF6B00] animate-pulse" />
                    <span className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{item}</span>
                  </div>
                ))}
              </div>
              </div>{/* end browser content */}
            </motion.div>
          </div>
        </div>
      </section>

      {/* 3 Benefit Cards */}
      <section className={`py-28 sm:py-40 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${altBg}`}>
        <div className="page-container">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {benefits.map((b, i) => (
              <motion.div
                key={b.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className={`${cardBg} ${cardHover} border rounded-2xl p-10 group cursor-pointer transition-all duration-300 glow-border-orange flex flex-col`}
              >
                <div className="w-14 h-14 bg-[#FF6B00]/10 rounded-xl flex items-center justify-center mb-6 text-[#FF6B00] group-hover:bg-[#FF6B00] group-hover:text-white group-hover:shadow-[0_0_25px_rgba(255,107,0,0.4)] transition-all duration-300">
                  {b.icon}
                </div>
                <h3 className={`text-2xl font-black ${headingColor} mb-3`}>{b.title}</h3>
                <p className={`${subColor} text-base leading-relaxed mb-6`}>{b.desc}</p>
                <ul className="space-y-2 mt-auto pt-4 border-t border-[#FF6B00]/10">
                  {b.bullets.map((bullet: string) => (
                    <li key={bullet} className={`flex items-center gap-2 text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'} font-medium`}>
                      <CheckCircle2 className="w-4 h-4 text-[#FF6B00] shrink-0" /> {bullet}
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 8-Feature Checklist */}
      <section className={`py-28 sm:py-40 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${pageBg}`}>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div {...fadeIn} className="text-center mb-10 md:mb-16">
            <p className="text-sm font-semibold text-[#FF6B00] tracking-wide uppercase mb-3">Everything You Need</p>
            <h2 className={`text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black ${headingColor} tracking-tight`}>
              Built for <span className="gradient-text">professional coaches</span>
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {checklist.map((item, i) => (
              <motion.div
                key={item.text}
                initial={{ opacity: 0, x: i % 2 === 0 ? -15 : 15 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                className={`${checklistBg} border rounded-xl p-6 flex items-start gap-4`}
              >
                <div className="w-10 h-10 bg-[#FF6B00]/10 rounded-xl flex items-center justify-center text-[#FF6B00] shrink-0 mt-0.5">
                  {item.icon}
                </div>
                <div>
                  <p className={`text-sm font-bold ${headingColor} mb-1.5`}>{item.text}</p>
                  <p className={`text-xs leading-relaxed ${subColor}`}>{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 4-Step Workflow */}
      <section className={`py-28 sm:py-40 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${altBg}`}>
        <div className="page-container">
          <motion.div {...fadeIn} className="text-center mb-10 md:mb-20">
            <p className="text-sm font-semibold text-[#FF6B00] tracking-wide uppercase mb-3">How It Works</p>
            <h2 className={`text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black ${headingColor} tracking-tight`}>
              From zero to <span className="gradient-text">coaching at scale</span>
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-12">
            {steps.map((step, i) => (
              <motion.div
                key={step.num}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="text-center"
              >
                <div className={`${stepBg} border ${isDark ? 'border-white/5' : 'border-gray-200'} rounded-2xl p-6 mb-4`}>
                  <span className="text-3xl font-bold gradient-text">{step.num}</span>
                </div>
                <h4 className={`font-bold ${headingColor} mb-2`}>{step.title}</h4>
                <p className={`text-sm ${subColor} leading-relaxed`}>{step.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonial */}
      <section className={`py-28 sm:py-40 border-t ${isDark ? "border-white/5" : "border-gray-100"} ${pageBg}`}>
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div {...fadeIn} className={`${quoteBg} border rounded-2xl p-10 text-center relative`}>
            <Quote className="w-10 h-10 text-[#FF6B00]/30 mx-auto mb-6" />
            <p className={`text-lg md:text-xl ${headingColor} leading-relaxed mb-6 italic`}>
              "P2P FitTech AI completely transformed how I run my practice. I went from 15 clients to over 80 in six months — without hiring anyone. The AI does the heavy lifting so I can focus on what I love: coaching."
            </p>
            <div>
              <p className={`font-bold ${headingColor}`}>Dr. James Whitfield</p>
              <p className={`text-sm ${subColor}`}>Sports Performance Coach — Austin, TX</p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* CTA */}
      <section className={`py-36 relative overflow-hidden ${isDark ? "bg-[#0d1117]" : "bg-gray-900"}`}>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-[#FF6B00] opacity-[0.08] blur-[150px] rounded-full pointer-events-none" />
        <div className="page-container relative z-10 text-center">
          <motion.div {...fadeIn} className="max-w-3xl mx-auto">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight mb-6 text-white glow-text-orange text-center">
              Start your free trial
            </h2>
            <p className="text-lg text-center text-gray-400 mb-10 max-w-lg mx-auto leading-relaxed">
              No credit card required. Full access to every feature for 14 days.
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
