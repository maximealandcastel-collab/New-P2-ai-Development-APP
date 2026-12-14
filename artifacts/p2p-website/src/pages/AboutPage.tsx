import { useTheme } from "@/context/ThemeContext";
import { motion } from "framer-motion";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { Link } from "wouter";

const fadeIn = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.5 },
};

export default function AboutPage() {
  const { isDark } = useTheme();
  const bg = isDark ? "bg-[#07090d]" : "bg-white";
  const headingColor = isDark ? "text-white" : "text-gray-900";
  const subColor = isDark ? "text-gray-400" : "text-gray-600";
  const cardBg = isDark ? "bg-[#0d1117] border-white/8" : "bg-gray-50 border-gray-200";

  return (
    <div className={`${bg} min-h-screen`}>
      <Navbar />

      <main className="page-container py-24 md:py-36">
        {/* Hero */}
        <motion.div {...fadeIn} className="max-w-3xl mb-20">
          <p className="text-xs font-bold tracking-widest text-[#FF6B00] uppercase mb-4">About P2P FitTech AI</p>
          <h1 className={`text-4xl sm:text-5xl md:text-6xl font-black ${headingColor} tracking-tight leading-[1.08] mb-7`}>
            Built by a founder who<br />
            <span className="gradient-text">lives the mission.</span>
          </h1>
          <p className={`text-lg ${subColor} leading-relaxed max-w-2xl`}>
            P2P FitTech AI was founded by tech entrepreneur Maxime Castel with a single goal — give personal trainers
            the AI infrastructure they need to compete, scale, and win without sacrificing the human connection that
            makes coaching great.
          </p>
        </motion.div>

        {/* Founder section */}
        <motion.div {...fadeIn} className={`rounded-3xl border ${cardBg} p-10 md:p-14 mb-14`}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div>
              <p className="text-xs font-bold tracking-widest text-[#FF6B00] uppercase mb-4">Founder & CEO</p>
              <h2 className={`text-3xl md:text-4xl font-black ${headingColor} mb-5`}>Maxime Castel</h2>
              <p className={`text-base ${subColor} leading-relaxed mb-5`}>
                Maxime Castel is a tech entrepreneur focused on the intersection of artificial intelligence and human performance.
                As the founder of P2P FitTech AI, he leads a team building the next generation of fitness technology —
                platforms that give trainers real-time data, AI coaching tools, and the business infrastructure to grow
                without the overhead.
              </p>
              <p className={`text-base ${subColor} leading-relaxed mb-8`}>
                His work spans mobile app development, AI systems, and SaaS platforms — with a focus on making
                enterprise-grade technology accessible to independent coaches and gyms at every scale.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href="https://www.linkedin.com/in/maxime-castel-0a6492269"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gradient-btn px-5 py-2.5 rounded-full text-sm font-bold"
                >
                  LinkedIn
                </a>
                <a
                  href="https://wikigenius.org/wiki/Maxime_Castel"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`px-5 py-2.5 rounded-full text-sm font-bold border ${isDark ? "border-white/10 text-white hover:border-[#FF6B00] hover:text-[#FF6B00]" : "border-gray-200 text-gray-800 hover:border-[#FF6B00] hover:text-[#FF6B00]"} transition-colors`}
                >
                  Wikipedia
                </a>
                <a
                  href="https://www.imdb.com/name/nm17783804/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`px-5 py-2.5 rounded-full text-sm font-bold border ${isDark ? "border-white/10 text-white hover:border-[#FF6B00] hover:text-[#FF6B00]" : "border-gray-200 text-gray-800 hover:border-[#FF6B00] hover:text-[#FF6B00]"} transition-colors`}
                >
                  IMDB
                </a>
              </div>
            </div>
            <div className={`rounded-2xl border ${isDark ? "border-white/8 bg-white/3" : "border-gray-100 bg-gray-100"} aspect-square flex items-center justify-center`}>
              <div className="text-center p-10">
                <div className="w-20 h-20 bg-[#FF6B00]/10 rounded-full flex items-center justify-center mx-auto mb-5">
                  <span className="text-3xl font-black text-[#FF6B00]">MC</span>
                </div>
                <p className={`font-bold text-lg ${headingColor}`}>Maxime Castel</p>
                <p className="text-[#FF6B00] text-sm font-semibold mt-1">Tech Entrepreneur</p>
                <p className={`${subColor} text-xs mt-2`}>Founder & CEO, P2P FitTech AI</p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Mission + Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-14">
          {[
            { label: "Founded", value: "2023", desc: "Built from the ground up by Maxime Castel" },
            { label: "Trainers Active", value: "2,000+", desc: "Independent coaches and gym operators" },
            { label: "Industry", value: "FitTech AI", desc: "AI-powered sports and fitness technology" },
          ].map((s) => (
            <motion.div key={s.label} {...fadeIn} className={`rounded-2xl border ${cardBg} p-8 text-center`}>
              <p className="text-4xl font-black gradient-text mb-2">{s.value}</p>
              <p className={`font-bold text-sm ${headingColor} mb-1`}>{s.label}</p>
              <p className={`text-xs ${subColor}`}>{s.desc}</p>
            </motion.div>
          ))}
        </div>

        {/* Mission */}
        <motion.div {...fadeIn} className={`rounded-3xl border ${cardBg} p-10 md:p-14 mb-14`}>
          <p className="text-xs font-bold tracking-widest text-[#FF6B00] uppercase mb-4">Our Mission</p>
          <h2 className={`text-2xl md:text-3xl font-black ${headingColor} mb-6`}>
            Every trainer deserves enterprise-grade tools.
          </h2>
          <div className={`grid grid-cols-1 md:grid-cols-2 gap-8 text-sm ${subColor} leading-relaxed`}>
            <p>
              The fitness industry has been underserved by technology for too long. Trainers are stuck managing spreadsheets,
              juggling four different apps, and losing clients because they can't scale their operations. P2P FitTech AI
              changes that — giving independent coaches the same AI infrastructure that billion-dollar gyms use.
            </p>
            <p>
              From adaptive workout programming and real-time recovery scoring to automated billing and a full mobile app
              for clients — everything a trainer needs to build a serious business lives in one platform, powered by AI
              and built for scale.
            </p>
          </div>
        </motion.div>

        {/* CTA */}
        <motion.div {...fadeIn} className="text-center">
          <h2 className={`text-2xl font-black ${headingColor} mb-4`}>Ready to build with us?</h2>
          <p className={`${subColor} mb-8 text-sm`}>Join over 2,000 trainers already running on P2P FitTech AI.</p>
          <Link href="/" className="gradient-btn px-8 py-4 rounded-full font-bold text-base inline-block">
            Get Started Free
          </Link>
        </motion.div>
      </main>

      <Footer />
    </div>
  );
}
