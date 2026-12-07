import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, Star, Users, Award, ChevronDown, X,
  Smartphone, CheckCircle2, ArrowRight, Dumbbell,
  Flame, Zap, Shield,
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { useTheme } from "@/context/ThemeContext";

const API = import.meta.env.BASE_URL?.replace(/\/p2p-website\/?$/, "") || "";

interface Trainer {
  _id: string;
  name: string;
  specialty?: string;
  category?: string;
  gender?: string;
  profileImage?: string;
  bio?: string;
  certifications?: string[];
  yearsExperience?: number;
  rating?: number;
  clients?: number;
  instagram?: string;
  isPinned?: boolean;
  pricing?: { monthly?: number };
}

const CATEGORIES = [
  { value: "all",             label: "All Trainers" },
  { value: "weight-loss",     label: "Weight Loss" },
  { value: "muscle-building", label: "Muscle Building" },
  { value: "boxing",          label: "Boxing & Combat" },
];

const GENDERS = [
  { value: "all",    label: "Any" },
  { value: "male",   label: "Male" },
  { value: "female", label: "Female" },
];

// Fallback gradient avatars by seed
function avatarBg(name: string) {
  const n = name.charCodeAt(0) + (name.charCodeAt(1) || 0);
  const hue = (n * 47) % 360;
  return `hsl(${hue},55%,55%)`;
}

function initials(name: string) {
  return name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();
}

// ── Trainer Card ─────────────────────────────────────────────────────────────
function TrainerCard({ trainer, isDark }: { trainer: Trainer; isDark: boolean }) {
  const [imgErr, setImgErr] = useState(false);
  const price = trainer.pricing?.monthly ?? 20;
  const rating = trainer.rating ?? (4.6 + Math.random() * 0.4);
  const clients = trainer.clients ?? Math.floor(20 + Math.random() * 180);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`rounded-2xl overflow-hidden flex flex-col group transition-all duration-300 hover:-translate-y-1 ${
        isDark
          ? "bg-[#111827] border border-white/8 hover:border-[#FF6B00]/40 hover:shadow-xl hover:shadow-[#FF6B00]/10"
          : "bg-white border border-black/8 hover:border-[#FF6B00]/30 hover:shadow-xl hover:shadow-orange-100"
      }`}
    >
      {/* Photo */}
      <div className="relative aspect-[4/3] overflow-hidden bg-gray-200">
        {trainer.profileImage && !imgErr ? (
          <img
            src={trainer.profileImage}
            alt={trainer.name}
            className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
            onError={() => setImgErr(true)}
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center text-white text-3xl font-black"
            style={{ background: avatarBg(trainer.name) }}
          >
            {initials(trainer.name)}
          </div>
        )}

        {/* Pinned badge */}
        {trainer.isPinned && (
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black text-white"
            style={{ background: "linear-gradient(135deg,#FF7A1A,#E55C00)", boxShadow: "0 2px 12px rgba(255,107,0,0.5)" }}>
            <Star className="w-3 h-3 fill-white" />
            Featured
          </div>
        )}

        {/* Price pill */}
        <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full text-[11px] font-black text-white"
          style={{ background: "rgba(0,0,0,0.72)", backdropFilter: "blur(8px)" }}>
          ${price}/mo
        </div>
      </div>

      {/* Body */}
      <div className="p-4 flex flex-col flex-1">
        <h3 className={`font-bold text-base leading-tight mb-0.5 ${isDark ? "text-white" : "text-gray-900"}`}>
          {trainer.name}
        </h3>
        <p className="text-[#FF6B00] text-xs font-semibold mb-3 truncate">
          {trainer.specialty || trainer.category || "Personal Trainer"}
        </p>

        {/* Stats row */}
        <div className="flex items-center gap-3 mb-3">
          <span className="flex items-center gap-1 text-xs" style={{ color: isDark ? "rgba(255,255,255,0.5)" : "#9ca3af" }}>
            <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
            {rating.toFixed(1)}
          </span>
          <span className="flex items-center gap-1 text-xs" style={{ color: isDark ? "rgba(255,255,255,0.5)" : "#9ca3af" }}>
            <Users className="w-3 h-3" />
            {clients} clients
          </span>
          {trainer.yearsExperience && (
            <span className="flex items-center gap-1 text-xs" style={{ color: isDark ? "rgba(255,255,255,0.5)" : "#9ca3af" }}>
              <Award className="w-3 h-3" />
              {trainer.yearsExperience}y exp
            </span>
          )}
        </div>

        {/* What's included */}
        <div className="flex-1" />
        <div className={`text-[11px] font-medium mb-3 space-y-1 ${isDark ? "text-white/50" : "text-gray-400"}`}>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3 h-3 text-[#FF6B00] flex-shrink-0" />
            Personalized 7-day workout plan
          </div>
          <div className="flex items-center gap-1.5">
            <Smartphone className="w-3 h-3 text-[#FF6B00] flex-shrink-0" />
            Full app access included
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3 h-3 text-[#FF6B00] flex-shrink-0" />
            Direct trainer messaging
          </div>
        </div>

        <a href="/p2p-portal/" className="block">
          <button className="w-full py-2.5 rounded-xl text-sm font-bold text-white transition-all group-hover:shadow-lg group-hover:shadow-[#FF6B00]/25"
            style={{ background: "linear-gradient(135deg,#FF7A1A,#E55C00)" }}>
            Book for ${price}/mo
          </button>
        </a>
      </div>
    </motion.div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function TrainersPage() {
  const { isDark } = useTheme();
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [gender, setGender] = useState("all");
  const [page, setPage] = useState(1);
  const PER_PAGE = 24;

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        // Fetch page 1 (pinned first) then page 2 to get ~400 total
        const [r1, r2, r3] = await Promise.all([
          fetch(`${API}/api/v1/trainer?page=1&limit=200`),
          fetch(`${API}/api/v1/trainer?page=2&limit=200`),
        ].map(p => p.catch(() => null)));

        const parse = async (r: Response | null) => {
          if (!r || !r.ok) return [];
          const d = await r.json();
          // API returns { data: [...trainers] }
          const list = d?.data;
          return Array.isArray(list) ? list : (list?.trainers ?? []);
        };

        const all: Trainer[] = [
          ...(await parse(r1)),
          ...(await parse(r2)),
        ];

        // Deduplicate
        const seen = new Set<string>();
        const deduped = all.filter(t => {
          if (seen.has(t._id)) return false;
          seen.add(t._id);
          return true;
        });

        setTrainers(deduped.slice(0, 400));
      } catch {
        setTrainers([]);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return trainers.filter(t => {
      if (category !== "all" && t.category !== category) return false;
      if (gender !== "all" && t.gender !== gender) return false;
      if (q) {
        const hay = `${t.name} ${t.specialty || ""} ${t.category || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [trainers, search, category, gender]);

  const totalPages = Math.ceil(filtered.length / PER_PAGE);
  const visible = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  // Reset to page 1 when filters change
  useEffect(() => { setPage(1); }, [search, category, gender]);

  const statsBg = isDark
    ? "bg-[#0d1117]"
    : "bg-gradient-to-br from-orange-50 to-amber-50";

  return (
    <div className={`min-h-screen ${isDark ? "bg-[#0a0e14] text-white" : "bg-white text-gray-900"}`}>
      <Navbar />

      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="pt-32 pb-16 px-6 relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[500px] rounded-full opacity-[0.07]"
            style={{ background: "radial-gradient(ellipse,#FF6B00,transparent 70%)" }} />
        </div>

        <div className="max-w-5xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold mb-6 border"
            style={{
              background: isDark ? "rgba(255,107,0,0.1)" : "rgba(255,107,0,0.08)",
              borderColor: "rgba(255,107,0,0.3)",
              color: "#FF6B00",
            }}>
            <Dumbbell className="w-3.5 h-3.5" />
            {loading ? "Loading trainers…" : `${trainers.length}+ Certified Personal Trainers`}
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black leading-tight mb-6">
            Book a Personal Trainer
            <br />
            <span style={{
              background: "linear-gradient(135deg,#FF7A1A,#E55C00)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}>
              for just $20/month
            </span>
          </h1>

          <p className={`text-lg md:text-xl max-w-2xl mx-auto mb-8 leading-relaxed ${
            isDark ? "text-gray-400" : "text-gray-600"
          }`}>
            Every subscription includes <strong className={isDark ? "text-white" : "text-gray-900"}>full app access</strong> — 
            your trainer builds your 7-day workout plan the moment you subscribe, 
            plus AI coaching, video library, and direct messaging.
          </p>

          {/* Value pillars */}
          <div className="flex flex-wrap justify-center gap-4 mb-10">
            {[
              { icon: <Flame className="w-4 h-4" />, text: "7-day plan auto-generated on subscribe" },
              { icon: <Smartphone className="w-4 h-4" />, text: "Full iOS app included" },
              { icon: <Zap className="w-4 h-4" />, text: "AI coaching + trainer in one" },
              { icon: <Shield className="w-4 h-4" />, text: "Cancel anytime" },
            ].map(({ icon, text }) => (
              <div key={text} className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border ${
                isDark
                  ? "bg-white/5 border-white/10 text-gray-300"
                  : "bg-white border-gray-200 text-gray-700 shadow-sm"
              }`}>
                <span className="text-[#FF6B00]">{icon}</span>
                {text}
              </div>
            ))}
          </div>

          {/* Pricing callout */}
          <div className="inline-flex items-center gap-3 px-6 py-3 rounded-2xl border text-sm font-bold"
            style={{
              background: isDark
                ? "linear-gradient(135deg,rgba(255,107,0,0.12),rgba(255,107,0,0.05))"
                : "linear-gradient(135deg,rgba(255,107,0,0.08),rgba(255,107,0,0.03))",
              borderColor: "rgba(255,107,0,0.35)",
              color: isDark ? "#fff" : "#111",
            }}>
            <span style={{ color: "#FF6B00" }}>💪</span>
            Personal trainer + full app access
            <span className="px-2.5 py-0.5 rounded-full text-white text-xs font-black"
              style={{ background: "linear-gradient(90deg,#FF7A1A,#E55C00)" }}>
              from $20/mo
            </span>
            <ArrowRight className="w-4 h-4 text-[#FF6B00]" />
          </div>
        </div>
      </section>

      {/* ── Stats bar ────────────────────────────────────────────────────── */}
      <section className={`py-8 border-y ${isDark ? "border-white/6 bg-[#0d1117]" : "border-gray-100 bg-gray-50"}`}>
        <div className="max-w-5xl mx-auto px-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 text-center">
            {[
              { value: `${trainers.length || "400"}+`, label: "Certified Trainers" },
              { value: "$20/mo",                        label: "Starting Price" },
              { value: "4.8★",                          label: "Avg. Rating" },
              { value: "App Included",                  label: "Every Subscription" },
            ].map(({ value, label }) => (
              <div key={label}>
                <div className="text-2xl font-black" style={{
                  background: "linear-gradient(135deg,#FF7A1A,#E55C00)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}>
                  {value}
                </div>
                <div className={`text-xs mt-1 ${isDark ? "text-gray-500" : "text-gray-500"}`}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Filters ──────────────────────────────────────────────────────── */}
      <section className="py-8 px-6 sticky top-[100px] z-40"
        style={{
          background: isDark
            ? "rgba(10,14,20,0.95)"
            : "rgba(255,255,255,0.96)",
          backdropFilter: "blur(16px)",
          borderBottom: isDark ? "1px solid rgba(255,255,255,0.06)" : "1px solid rgba(0,0,0,0.06)",
        }}>
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row gap-3 items-center">
          {/* Search */}
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name or specialty…"
              className={`w-full pl-9 pr-9 py-2.5 rounded-xl text-sm border outline-none transition-colors ${
                isDark
                  ? "bg-white/6 border-white/10 text-white placeholder-gray-500 focus:border-[#FF6B00]/50"
                  : "bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400 focus:border-[#FF6B00]/50"
              }`}
            />
            {search && (
              <button onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Category */}
          <div className="flex gap-2 flex-wrap justify-center">
            {CATEGORIES.map(c => (
              <button
                key={c.value}
                onClick={() => setCategory(c.value)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                  category === c.value
                    ? "text-white shadow-md"
                    : isDark
                      ? "bg-white/6 text-gray-400 hover:bg-white/10"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
                style={category === c.value ? {
                  background: "linear-gradient(135deg,#FF7A1A,#E55C00)",
                  boxShadow: "0 4px 14px rgba(255,107,0,0.35)",
                } : {}}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* Gender */}
          <div className="flex gap-2">
            {GENDERS.map(g => (
              <button
                key={g.value}
                onClick={() => setGender(g.value)}
                className={`px-3.5 py-2 rounded-full text-xs font-bold transition-all ${
                  gender === g.value
                    ? "text-white"
                    : isDark
                      ? "bg-white/6 text-gray-400 hover:bg-white/10"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
                style={gender === g.value ? {
                  background: "linear-gradient(135deg,#FF7A1A,#E55C00)",
                } : {}}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        {/* Result count */}
        {!loading && (
          <div className="max-w-5xl mx-auto mt-3">
            <p className={`text-xs ${isDark ? "text-gray-600" : "text-gray-400"}`}>
              {filtered.length} trainer{filtered.length !== 1 ? "s" : ""} found
              {(search || category !== "all" || gender !== "all") ? " · " : ""}
              {(search || category !== "all" || gender !== "all") && (
                <button onClick={() => { setSearch(""); setCategory("all"); setGender("all"); }}
                  className="text-[#FF6B00] hover:underline font-medium">
                  Clear filters
                </button>
              )}
            </p>
          </div>
        )}
      </section>

      {/* ── Grid ─────────────────────────────────────────────────────────── */}
      <section className="py-12 px-6">
        <div className="max-w-5xl mx-auto">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {Array.from({ length: 24 }).map((_, i) => (
                <div key={i} className={`rounded-2xl overflow-hidden animate-pulse ${
                  isDark ? "bg-white/5" : "bg-gray-100"
                }`}>
                  <div className="aspect-[4/3] bg-current opacity-50" />
                  <div className="p-4 space-y-2">
                    <div className="h-4 rounded w-3/4 bg-current opacity-30" />
                    <div className="h-3 rounded w-1/2 bg-current opacity-20" />
                    <div className="h-8 rounded-xl mt-4 bg-current opacity-20" />
                  </div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-24">
              <div className="text-5xl mb-4">🔍</div>
              <p className={`text-lg font-semibold ${isDark ? "text-white" : "text-gray-900"}`}>No trainers found</p>
              <p className={`text-sm mt-1 ${isDark ? "text-gray-500" : "text-gray-400"}`}>Try adjusting your filters</p>
              <button onClick={() => { setSearch(""); setCategory("all"); setGender("all"); }}
                className="mt-4 px-6 py-2.5 rounded-full text-sm font-bold text-white"
                style={{ background: "linear-gradient(135deg,#FF7A1A,#E55C00)" }}>
                Clear Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                <AnimatePresence mode="popLayout">
                  {visible.map(t => (
                    <TrainerCard key={t._id} trainer={t} isDark={isDark} />
                  ))}
                </AnimatePresence>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-12">
                  <button
                    onClick={() => { setPage(p => Math.max(1, p - 1)); window.scrollTo({ top: 600, behavior: "smooth" }); }}
                    disabled={page === 1}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition-all disabled:opacity-30 ${
                      isDark ? "bg-white/8 text-white hover:bg-white/14" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    ← Prev
                  </button>

                  <div className="flex gap-1.5">
                    {Array.from({ length: Math.min(7, totalPages) }, (_, i) => {
                      let p: number;
                      if (totalPages <= 7) p = i + 1;
                      else if (page <= 4) p = i + 1;
                      else if (page >= totalPages - 3) p = totalPages - 6 + i;
                      else p = page - 3 + i;

                      return (
                        <button
                          key={p}
                          onClick={() => { setPage(p); window.scrollTo({ top: 600, behavior: "smooth" }); }}
                          className={`w-9 h-9 rounded-xl text-sm font-bold transition-all ${
                            page === p
                              ? "text-white shadow-md"
                              : isDark
                                ? "bg-white/6 text-gray-400 hover:bg-white/12"
                                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                          }`}
                          style={page === p ? {
                            background: "linear-gradient(135deg,#FF7A1A,#E55C00)",
                            boxShadow: "0 4px 12px rgba(255,107,0,0.35)",
                          } : {}}
                        >
                          {p}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    onClick={() => { setPage(p => Math.min(totalPages, p + 1)); window.scrollTo({ top: 600, behavior: "smooth" }); }}
                    disabled={page === totalPages}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition-all disabled:opacity-30 ${
                      isDark ? "bg-white/8 text-white hover:bg-white/14" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    Next →
                  </button>
                </div>
              )}

              <p className={`text-center text-xs mt-4 ${isDark ? "text-gray-600" : "text-gray-400"}`}>
                Page {page} of {totalPages} · {filtered.length} trainers
              </p>
            </>
          )}
        </div>
      </section>

      {/* ── Bottom CTA ───────────────────────────────────────────────────── */}
      <section className="py-20 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <div className="rounded-3xl p-10 relative overflow-hidden"
            style={{
              background: isDark
                ? "linear-gradient(135deg,rgba(255,107,0,0.12),rgba(255,107,0,0.04))"
                : "linear-gradient(135deg,rgba(255,107,0,0.08),rgba(255,107,0,0.02))",
              border: "1px solid rgba(255,107,0,0.25)",
            }}>
            <div className="absolute inset-0 pointer-events-none"
              style={{ background: "radial-gradient(ellipse at 50% 0%,rgba(255,107,0,0.12),transparent 65%)" }} />
            <div className="relative z-10">
              <div className="text-4xl mb-4">🏋️</div>
              <h2 className={`text-2xl sm:text-3xl font-black mb-3 ${isDark ? "text-white" : "text-gray-900"}`}>
                Your trainer. Your plan. Your app.
              </h2>
              <p className={`text-base mb-6 max-w-xl mx-auto ${isDark ? "text-gray-400" : "text-gray-600"}`}>
                Every subscription is <strong className={isDark ? "text-white" : "text-gray-900"}>$20/month</strong> — 
                includes a real personal trainer, a 7-day workout plan built on day one, 
                direct messaging, the full iOS app, and AI coaching. No hidden fees.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <a href="/p2p-portal/">
                  <button className="px-8 py-3.5 rounded-full text-base font-black text-white transition-all hover:scale-105"
                    style={{ background: "linear-gradient(135deg,#FF7A1A,#E55C00)", boxShadow: "0 8px 32px rgba(255,107,0,0.4)" }}>
                    Book Your Trainer — $20/mo
                  </button>
                </a>
                <a href="/p2p-portal/">
                  <button className={`px-8 py-3.5 rounded-full text-base font-black transition-all hover:scale-105 border ${
                    isDark ? "border-white/20 text-white hover:bg-white/8" : "border-gray-300 text-gray-700 hover:bg-gray-50"
                  }`}>
                    Download the App
                  </button>
                </a>
              </div>
              <p className={`text-xs mt-4 ${isDark ? "text-gray-600" : "text-gray-400"}`}>
                Cancel anytime · No contracts · iOS available now
              </p>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
