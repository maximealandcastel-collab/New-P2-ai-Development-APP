import { useAuth } from "@/context/AuthContext";
import TrainersModule from "@/components/TrainersModule";
import { TRAINERS, TRAINER_SPECIALTIES as SPECIALTIES, TRAINER_STATS } from "@/data/trainersData";
import type { TrainerEntry } from "@/data/trainersData";
import {
  QrCode, BarChart2, Copy, CheckCircle2, ArrowUpRight,
  FileText, Download, ChevronDown, ExternalLink,
  Timer, Activity, DollarSign, AlertCircle, Upload, Search,
  Bell, Users, Sun, Moon, LogOut
} from "lucide-react";
import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import {
  AreaChart, Area, ResponsiveContainer, Tooltip, XAxis, YAxis,
  PieChart, Pie, Cell
} from "recharts";

// ── Color utilities ────────────────────────────────────────────────────────────
function hexToRgba(hex: string, alpha: number): string {
  const c = hex.replace("#", "");
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function extractDominantColor(img: HTMLImageElement): string {
  try {
    const cv = document.createElement("canvas");
    cv.width = 64; cv.height = 64;
    const ctx = cv.getContext("2d");
    if (!ctx) return "#FF6B00";
    ctx.drawImage(img, 0, 0, 64, 64);
    const { data } = ctx.getImageData(0, 0, 64, 64);
    const buckets: Record<string, number> = {};
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 100) continue;
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (lum > 228 || lum < 22) continue;
      const key = `${Math.round(data[i]/40)*40},${Math.round(data[i+1]/40)*40},${Math.round(data[i+2]/40)*40}`;
      buckets[key] = (buckets[key] || 0) + 1;
    }
    let max = 0, best = "#FF6B00";
    for (const [k, n] of Object.entries(buckets)) {
      if (n > max) {
        max = n;
        const [r, g, b] = k.split(",").map(Number);
        best = `#${r.toString(16).padStart(2,"0")}${g.toString(16).padStart(2,"0")}${b.toString(16).padStart(2,"0")}`;
      }
    }
    return best;
  } catch { return "#FF6B00"; }
}

// ── Gym config / onboarding ────────────────────────────────────────────────────
interface GymConfig {
  memberCount: number; liveTrainers: number; aiTrainers: number;
  gymType: string; monthlyRevenueGoal: number; dailyWorkoutTarget: number;
}
const DEFAULT_CFG: GymConfig = {
  memberCount: 85, liveTrainers: 126, aiTrainers: 85,
  gymType: "Boutique Gym", monthlyRevenueGoal: 92450, dailyWorkoutTarget: 2458,
};

// ── Design tokens factory ──────────────────────────────────────────────────────
function tokens(tc: string, dark: boolean) {
  return {
    bg: dark
      ? `radial-gradient(ellipse at top center, #161820 0%, #0b0c0f 100%)`
      : `radial-gradient(ellipse at top center, #ffffff 0%, #f0f2f8 100%)`,
    cardBg: dark ? "rgba(20,22,28,0.92)" : "#ffffff",
    cardBorder: dark ? `rgba(255,255,255,0.07)` : `rgba(0,0,0,0.07)`,
    cardShadow: dark
      ? `0 0 0 1px ${hexToRgba(tc,0.12)}, 0 8px 40px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.06)`
      : `0 0 0 1px rgba(0,0,0,0.05), 0 4px 24px rgba(0,0,0,0.07)`,
    cardGlow: dark
      ? `0 0 0 1px ${hexToRgba(tc,0.14)}, 0 8px 48px rgba(0,0,0,0.5), 0 0 80px ${hexToRgba(tc,0.05)}, inset 0 1px 0 rgba(255,255,255,0.07)`
      : `0 0 0 1px ${hexToRgba(tc,0.18)}, 0 8px 32px ${hexToRgba(tc,0.10)}, 0 2px 8px rgba(0,0,0,0.05)`,
    headerBg: dark ? "rgba(13,14,17,0.95)" : "rgba(255,255,255,0.96)",
    headerBorder: dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.07)",
    textPrimary: dark ? "#f1f5f9" : "#0f1114",
    textSecondary: dark ? "#94a3b8" : "#64748b",
    textMuted: dark ? "#4b5563" : "#9ca3af",
    numGlow: `0 0 28px ${hexToRgba(tc,0.6)}`,
    footerGlow: `0 0 50px ${hexToRgba(tc,0.7)}`,
    inputBg: dark ? "rgba(255,255,255,0.06)" : "#ffffff",
    inputBorder: dark ? "rgba(255,255,255,0.12)" : "#e2e8f0",
    divider: dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)",
    rowHover: dark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
  };
}

// ── Onboarding Modal ───────────────────────────────────────────────────────────
function OnboardingModal({ onComplete, tc, dark }: { onComplete: (c: GymConfig) => void; tc: string; dark: boolean }) {
  const [step, setStep] = useState(0);
  const [cfg, setCfg] = useState<GymConfig>({ ...DEFAULT_CFG });
  const t = tokens(tc, dark);

  const NumField = ({ label, hint, field, min, max, prefix = "" }: {
    label: string; hint: string; field: keyof GymConfig; min: number; max: number; prefix?: string;
  }) => (
    <div>
      <label className="block text-sm font-bold mb-1" style={{ color: t.textPrimary }}>{label}</label>
      <p className="text-xs mb-2" style={{ color: t.textSecondary }}>{hint}</p>
      <div className="relative">
        {prefix && <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-sm" style={{ color: t.textSecondary }}>{prefix}</span>}
        <input
          type="number" min={min} max={max}
          value={cfg[field] as number}
          onChange={e => setCfg(p => ({ ...p, [field]: Math.max(min, Math.min(max, Number(e.target.value))) }))}
          className="w-full rounded-xl py-3 text-sm font-bold focus:outline-none border transition-all"
          style={{ backgroundColor: t.inputBg, borderColor: t.inputBorder, color: t.textPrimary, paddingLeft: prefix ? "2rem" : "1rem", paddingRight: "1rem", boxShadow: `0 0 0 2px ${hexToRgba(tc,0)}`, transition: "box-shadow 0.2s" }}
          onFocus={e => (e.target.style.boxShadow = `0 0 0 2px ${hexToRgba(tc,0.35)}`)}
          onBlur={e => (e.target.style.boxShadow = "none")}
        />
      </div>
    </div>
  );

  const steps = [
    <div className="space-y-5">
      <div className="rounded-2xl border-2 border-amber-400/40 p-4" style={{ background: dark ? "rgba(251,191,36,0.08)" : "rgba(251,191,36,0.06)" }}>
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-black text-amber-500 text-sm mb-1.5">Important — Read Before You Begin</p>
            <p className="text-xs leading-relaxed" style={{ color: t.textSecondary }}>
              The numbers you enter will be displayed <strong>exactly as your live KPI dashboard.</strong> This
              is <em>your</em> personalized enterprise portal — not a generic template. Enter your real gym's
              data accurately so you can evaluate exactly what you're getting. What you put in is what you see.
            </p>
          </div>
        </div>
      </div>
      <div>
        <label className="block text-sm font-bold mb-2" style={{ color: t.textPrimary }}>Gym Type</label>
        <div className="grid grid-cols-2 gap-2">
          {["Boutique Gym", "Franchise", "CrossFit Box", "Medical Rehab"].map(ty => (
            <button key={ty} onClick={() => setCfg(p => ({ ...p, gymType: ty }))}
              className="px-3 py-3 rounded-xl border-2 text-sm font-bold transition-all"
              style={{
                borderColor: cfg.gymType === ty ? tc : t.cardBorder,
                backgroundColor: cfg.gymType === ty ? hexToRgba(tc, 0.1) : t.cardBg,
                color: cfg.gymType === ty ? tc : t.textSecondary,
                boxShadow: cfg.gymType === ty ? `0 0 0 2px ${hexToRgba(tc,0.2)}, 0 0 20px ${hexToRgba(tc,0.15)}` : "none",
              }}>
              {ty}
            </button>
          ))}
        </div>
      </div>
    </div>,

    <div className="space-y-4">
      <NumField label="Active members right now" hint="Your exact current member count — drives retention & activity KPIs." field="memberCount" min={1} max={500000} />
      <NumField label="Live (human) trainers on staff" hint="Current trainer headcount at your facility." field="liveTrainers" min={0} max={10000} />
      <NumField label="AI trainer slots you want" hint="AI trainers serve members 24/7, each handling multiple clients." field="aiTrainers" min={1} max={50000} />
    </div>,

    <div className="space-y-4">
      <NumField label="Monthly revenue goal" hint="Target monthly revenue — powers the Payments Due/Paid KPI." field="monthlyRevenueGoal" min={500} max={50000000} prefix="$" />
      <NumField label="Daily workout target" hint="Total expected workout sessions per day across all members." field="dailyWorkoutTarget" min={1} max={500000} />
    </div>,
  ];

  const titles = ["Welcome — Let's Set Up Your Portal", "Members & Trainers", "Revenue & Workout Goals"];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.75)", backdropFilter: "blur(8px)" }}>
      <div className="w-full max-w-md rounded-3xl overflow-hidden" style={{ background: t.cardBg, boxShadow: `0 0 0 1px ${t.cardBorder}, 0 32px 80px rgba(0,0,0,0.5), 0 0 120px ${hexToRgba(tc,0.12)}` }}>

        {/* Progress header */}
        <div className="px-7 pt-7 pb-5" style={{ borderBottom: `1px solid ${t.divider}` }}>
          <div className="flex items-center gap-2 mb-4">
            {[0,1,2].map(i => (
              <div key={i} className="flex-1 h-1.5 rounded-full transition-all duration-500"
                style={{ background: i <= step ? `linear-gradient(90deg,${tc},${hexToRgba(tc,0.6)})` : t.divider,
                  boxShadow: i === step ? `0 0 12px ${hexToRgba(tc,0.5)}` : "none" }} />
            ))}
          </div>
          <div className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: tc }}>Step {step + 1} of 3</div>
          <h2 className="text-xl font-black" style={{ color: t.textPrimary }}>{titles[step]}</h2>
        </div>

        <div className="px-7 py-6">{steps[step]}</div>

        <div className="px-7 pb-7 flex gap-3">
          {step > 0 && (
            <button onClick={() => setStep(s => s - 1)}
              className="flex-1 py-3 rounded-xl text-sm font-bold border-2 transition-all"
              style={{ borderColor: t.cardBorder, color: t.textSecondary, background: t.cardBg }}>
              Back
            </button>
          )}
          <button onClick={() => step < 2 ? setStep(s => s + 1) : onComplete(cfg)}
            className="flex-1 py-3 rounded-xl text-white font-black text-sm transition-all hover:scale-[1.02]"
            style={{ background: `linear-gradient(135deg,${tc} 0%,${hexToRgba(tc,0.7)} 100%)`,
              boxShadow: `0 8px 30px ${hexToRgba(tc,0.4)}, 0 0 0 1px ${hexToRgba(tc,0.3)}` }}>
            {step < 2 ? "Next →" : "Launch My Dashboard ✦"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Sparkline ──────────────────────────────────────────────────────────────────
function Sparkline({ data, tc }: { data: { v: number }[]; tc: string }) {
  const id = `sp-${tc.replace(/[^a-z0-9]/gi,"")}${Math.random().toString(36).slice(2,5)}`;
  return (
    <ResponsiveContainer width={88} height={34}>
      <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 2, left: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={tc} stopOpacity={0.4} />
            <stop offset="95%" stopColor={tc} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="v" stroke={tc} strokeWidth={2.5} fill={`url(#${id})`} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function buildSparkline(peak: number) {
  return [0.78,0.82,0.80,0.87,0.91,0.95,1.0].map(p => ({ v: Math.round(peak * p) }));
}

// ── Donut ──────────────────────────────────────────────────────────────────────
function Donut({ pct, tc }: { pct: number; tc: string }) {
  return (
    <div className="relative w-[68px] h-[68px] flex-shrink-0">
      <PieChart width={68} height={68}>
        <Pie data={[{ value: pct }, { value: 100 - pct }]} cx={30} cy={30} innerRadius={19} outerRadius={31} dataKey="value" startAngle={90} endAngle={-270} strokeWidth={0}>
          <Cell fill={tc} />
          <Cell fill="rgba(150,150,150,0.18)" />
        </Pie>
      </PieChart>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-[11px] font-black" style={{ color: tc }}>{pct}%</span>
      </div>
    </div>
  );
}

// ── Access code ────────────────────────────────────────────────────────────────
function AccessCode({ gymName, tc, t }: { gymName: string; tc: string; t: ReturnType<typeof tokens> }) {
  const [copied, setCopied] = useState(false);
  const code = `GYM-${gymName.replace(/\s+/g,"").toUpperCase().slice(0,6).padEnd(6,"X")}-2024`;
  return (
    <div className="flex items-center gap-3 rounded-xl px-4 py-3" style={{ background: hexToRgba(tc,0.08), border: `1px solid ${hexToRgba(tc,0.25)}`, boxShadow: `inset 0 1px 0 ${hexToRgba(tc,0.2)}` }}>
      <span className="flex-1 font-black text-base tracking-widest" style={{ color: tc, textShadow: `0 0 16px ${hexToRgba(tc,0.4)}` }}>{code}</span>
      <button onClick={() => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
        className="flex items-center gap-1 text-xs font-bold transition-opacity hover:opacity-70" style={{ color: tc }}>
        {copied ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        {copied ? "Copied!" : "Copy"}
      </button>
    </div>
  );
}

// ── Main Dashboard ─────────────────────────────────────────────────────────────
export default function GymOwnerDashboard() {
  const { user, logout } = useAuth();
  const gymName = user?.gymName || user?.name || "Your Gym";
  const storageKey = `gymSetup_${user?.username || "demo"}`;

  // Dark mode
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem("portalDark") === "true"; } catch { return false; }
  });
  useEffect(() => {
    localStorage.setItem("portalDark", String(dark));
  }, [dark]);

  // Theme color + logo
  const [tc, setTc] = useState("#FF6B00");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoFlash, setLogoFlash] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleLogo = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const color = extractDominantColor(img);
      setTc(color);
      setLogoUrl(url);
      setLogoFlash(true);
      setTimeout(() => setLogoFlash(false), 800);
    };
    img.onerror = () => setLogoUrl(url);
    img.src = url;
    e.target.value = "";
  }, []);

  // Gym config + onboarding
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [cfg, setCfg] = useState<GymConfig>(DEFAULT_CFG);

  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved) { try { setCfg(JSON.parse(saved)); } catch { setShowOnboarding(true); } }
    else setShowOnboarding(true);
  }, [storageKey]);

  const finishOnboarding = useCallback((c: GymConfig) => {
    setCfg(c);
    localStorage.setItem(storageKey, JSON.stringify(c));
    setShowOnboarding(false);
  }, [storageKey]);

  // Access timer
  const { daysLeft, hoursLeft, expired } = useMemo(() => {
    if (!user?.accessExpiresAt) return { daysLeft: 14, hoursLeft: 0, expired: false };
    const ms = new Date(user.accessExpiresAt).getTime() - Date.now();
    if (ms <= 0) return { daysLeft: 0, hoursLeft: 0, expired: true };
    return { daysLeft: Math.floor(ms / 86400000), hoursLeft: Math.floor((ms % 86400000) / 3600000), expired: false };
  }, [user?.accessExpiresAt]);

  // Design tokens
  const t = useMemo(() => tokens(tc, dark), [tc, dark]);

  // Chart data
  const retData = useMemo(() => [
    { date: "Apr 05", value: 80.2 }, { date: "Apr 08", value: 81.0 },
    { date: "Apr 10", value: 80.8 }, { date: "Apr 13", value: 82.4 },
    { date: "Apr 15", value: 83.1 }, { date: "Apr 18", value: 82.9 },
    { date: "Apr 20", value: 84.0 }, { date: "Apr 22", value: 84.7 },
    { date: "Apr 25", value: 85.6 },
  ], []);
  const wkData = useMemo(() => {
    const pts = [0.05,0.15,0.26,0.33,0.43,0.60,0.86,1.0];
    return ["5 AM","7 AM","9 AM","11 AM","1 PM","3 PM","5 PM","7 PM"].map((time,i) => ({ time, value: Math.round(cfg.dailyWorkoutTarget * pts[i]) }));
  }, [cfg.dailyWorkoutTarget]);

  const memberSpark = useMemo(() => buildSparkline(cfg.memberCount), [cfg.memberCount]);
  const trainerSpark = useMemo(() => buildSparkline(cfg.liveTrainers), [cfg.liveTrainers]);
  const aiSpark = useMemo(() => buildSparkline(cfg.aiTrainers), [cfg.aiTrainers]);
  const paidAmt = Math.round(cfg.monthlyRevenueGoal * 0.854);

  const [activeTab, setActiveTab] = useState("Overview");
  const [retRange, setRetRange] = useState("Last 30 days");

  // Trainer tab state
  const [trainerSearch, setTrainerSearch] = useState("");
  const [trainerSpecialty, setTrainerSpecialty] = useState("All");
  const [trainerStatus, setTrainerStatus] = useState("All");
  const [trainerPage, setTrainerPage] = useState(1);
  const [trainerSort, setTrainerSort] = useState<"revenue" | "members" | "workouts" | "rating">("revenue");
  const TRAINER_PAGE_SIZE = 25;

  const filteredTrainers = useMemo(() => {
    let list = TRAINERS.filter(tr => {
      const q = trainerSearch.toLowerCase();
      const matchSearch = !q || tr.name.toLowerCase().includes(q) || tr.specialty.toLowerCase().includes(q) || tr.gym.toLowerCase().includes(q);
      const matchSpec = trainerSpecialty === "All" || tr.specialty === trainerSpecialty;
      const matchStatus = trainerStatus === "All" || tr.status === trainerStatus;
      return matchSearch && matchSpec && matchStatus;
    });
    list = [...list].sort((a, b) => {
      if (trainerSort === "revenue") return b.revenue - a.revenue;
      if (trainerSort === "members") return b.membersAssigned - a.membersAssigned;
      if (trainerSort === "workouts") return b.workoutsCompleted - a.workoutsCompleted;
      return b.rating - a.rating;
    });
    return list;
  }, [trainerSearch, trainerSpecialty, trainerStatus, trainerSort]);

  const trainerPageCount = Math.ceil(filteredTrainers.length / TRAINER_PAGE_SIZE);
  const trainerPageData = filteredTrainers.slice((trainerPage - 1) * TRAINER_PAGE_SIZE, trainerPage * TRAINER_PAGE_SIZE);

  const trainerStats = useMemo(() => ({
    total: TRAINERS.length,
    active: TRAINERS.filter(t => t.status === "Active").length,
    totalRevenue: TRAINERS.reduce((s, t) => s + t.revenue, 0),
    avgRating: +(TRAINERS.reduce((s, t) => s + t.rating, 0) / TRAINERS.length).toFixed(1),
    totalMembers: TRAINERS.reduce((s, t) => s + t.membersAssigned, 0),
    totalWorkouts: TRAINERS.reduce((s, t) => s + t.workoutsCompleted, 0),
  }), []);

  const NAV_TABS = ["Overview","Gym / Gyms","Trainers","Members","Payments","Settings"];
  const PAYMENTS_DUE = [
    { name: "Ben Bradley",     amount: `$${Math.round(cfg.monthlyRevenueGoal*0.00076)}`, initials:"BB", color:"#e07b39" },
    { name: "Maria Hernandez", amount: `$${Math.round(cfg.monthlyRevenueGoal*0.00054)}`, initials:"MH", color:"#5b8dd9" },
    { name: "Jake Collins",    amount: `$${Math.round(cfg.monthlyRevenueGoal*0.00108)}`, initials:"JC", color:"#3bab6f" },
    { name: "Sarah Jones",     amount: `$${Math.round(cfg.monthlyRevenueGoal*0.00054)}`, initials:"SJ", color:"#c96bce" },
    { name: "Josh Carter",     amount: `$${Math.round(cfg.monthlyRevenueGoal*0.00097)}`, initials:"JC", color:"#e0a439" },
  ];
  const ACTIVITY = [
    { gym: "StrongFit Downtown", tag: "Workout Completed", tagColor: tc,       time: "5 mins ago",  initials:"SF", color:"#FF6B00" },
    { gym: "Planet Fitness",     tag: "Onboarded",         tagColor: "#3bab6f", time: "30 mins ago", initials:"PF", color:"#8e44ad" },
    { gym: "Crunch Fitness",     tag: "Onboarded",         tagColor: "#3bab6f", time: "1 hr ago",    initials:"CF", color:"#2980b9" },
    { gym: "Michael Adams",      tag: "Workout Completed", tagColor: tc,        time: "2 hrs ago",   initials:"MA", color:"#e67e22" },
    { gym: "Alex Rivera",        tag: "Workout Completed", tagColor: tc,        time: "3 hrs ago",   initials:"AR", color:"#16a085" },
  ];

  // ── Reusable card style ──────────────────────────────────────────────────
  const cardStyle = (glow = false) => ({
    background: t.cardBg,
    border: `1px solid ${t.cardBorder}`,
    boxShadow: glow ? t.cardGlow : t.cardShadow,
    transition: "all 0.4s ease",
  });

  const sectionCard = (glow = false) => ({
    ...cardStyle(glow),
    borderRadius: "1.25rem",
    overflow: "hidden" as const,
  });

  return (
    <div className="min-h-screen" style={{ background: t.bg, transition: "background 0.5s ease" }}>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleLogo} />

      {/* ── Onboarding ── */}
      {showOnboarding && <OnboardingModal tc={tc} dark={dark} onComplete={finishOnboarding} />}

      {/* ── Demo timer banner ── */}
      <div className="px-5 py-2.5 flex items-center justify-between gap-4 text-white text-sm"
        style={{ background: expired ? "#6b7280" : `linear-gradient(90deg,${tc} 0%,${hexToRgba(tc,0.7)} 100%)`,
          boxShadow: expired ? "none" : `0 4px 24px ${hexToRgba(tc,0.4)}`, transition: "all 0.4s ease" }}>
        <div className="flex items-center gap-2 font-bold">
          {expired ? <AlertCircle className="w-4 h-4" /> : <Timer className="w-4 h-4" />}
          {expired ? "Demo Access Expired — Contact us to upgrade" : `Enterprise Demo — ${daysLeft}d ${hoursLeft}h remaining`}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowOnboarding(true)}
            className="text-xs font-bold bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-lg transition-colors">
            Edit My Metrics
          </button>
          <a href="/p2p-portal/P2P_Two_Tier_Licensing.pdf" target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-1.5 bg-white/20 hover:bg-white/30 text-xs font-bold px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap">
            <FileText className="w-3.5 h-3.5" /> View Licensing
          </a>
        </div>
      </div>

      {/* ── Header ── */}
      <header className="sticky top-0 z-40 px-6" style={{ background: t.headerBg, borderBottom: `1px solid ${t.headerBorder}`, backdropFilter: "blur(18px)", boxShadow: dark ? `0 4px 30px rgba(0,0,0,0.4), 0 0 0 1px ${hexToRgba(tc,0.06)}` : "0 2px 16px rgba(0,0,0,0.07)", transition: "all 0.4s ease" }}>
        <div className="max-w-[1300px] mx-auto flex items-center gap-5 py-3.5">

          {/* Brand logo */}
          <button onClick={() => fileRef.current?.click()} className="relative flex-shrink-0 group flex items-center gap-3.5 cursor-pointer" title="Upload your gym logo to theme the dashboard">
            <div className="w-12 h-12 rounded-2xl overflow-hidden flex items-center justify-center border-2 flex-shrink-0"
              style={{ borderColor: hexToRgba(tc, logoFlash ? 1 : 0.5), backgroundColor: hexToRgba(tc, 0.08),
                boxShadow: `0 0 0 4px ${hexToRgba(tc, logoFlash ? 0.25 : 0.1)}, 0 0 ${logoFlash ? 40 : 20}px ${hexToRgba(tc, logoFlash ? 0.5 : 0.2)}`,
                transition: "all 0.3s ease" }}>
              {logoUrl
                ? <img src={logoUrl} alt="Gym logo" className="w-full h-full object-contain" />
                : <span className="text-2xl font-black select-none" style={{ color: tc }}>◇</span>}
            </div>
            {/* Hover upload overlay */}
            <div className="absolute left-0 top-0 w-12 h-12 rounded-2xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              style={{ background: hexToRgba(tc, 0.9), boxShadow: `0 0 20px ${hexToRgba(tc,0.5)}` }}>
              <Upload className="w-4 h-4 text-white" />
            </div>
            <div className="hidden lg:block">
              <div className="font-black text-[17px] leading-none" style={{ color: t.textPrimary }}>
                {logoUrl ? gymName : <span><span style={{ color: tc }}>YOUR BRAND</span> LOGO</span>}
              </div>
              <div className="text-[10px] font-bold uppercase tracking-widest mt-0.5" style={{ color: hexToRgba(tc, 0.7) }}>
                {logoUrl ? "click to change brand" : "upload logo · auto-theme"}
              </div>
            </div>
          </button>

          {/* Nav */}
          <nav className="hidden md:flex items-center gap-0.5 flex-1 justify-center">
            {NAV_TABS.map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className="px-4 py-2 rounded-xl text-sm transition-all"
                style={{ color: activeTab === tab ? tc : t.textSecondary,
                  backgroundColor: activeTab === tab ? hexToRgba(tc, dark ? 0.12 : 0.08) : "transparent",
                  fontWeight: activeTab === tab ? 800 : 600,
                  boxShadow: activeTab === tab ? `0 0 16px ${hexToRgba(tc, 0.2)}` : "none",
                  transition: "all 0.2s ease" }}>
                {tab}
              </button>
            ))}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-2 flex-shrink-0 ml-auto">
            <button onClick={() => setDark(d => !d)}
              className="p-2 rounded-xl transition-all"
              style={{ color: t.textSecondary, backgroundColor: dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}
              title={dark ? "Switch to light mode" : "Switch to dark mode"}>
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button className="p-2 rounded-xl relative transition-all" style={{ color: t.textSecondary, backgroundColor: dark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)" }}>
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full" style={{ background: tc, boxShadow: `0 0 6px ${tc}` }} />
            </button>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-black"
              style={{ background: `linear-gradient(135deg,${tc},${hexToRgba(tc,0.6)})`, boxShadow: `0 4px 14px ${hexToRgba(tc,0.4)}` }}>
              {gymName.slice(0,1).toUpperCase()}
            </div>
            <button
              onClick={logout}
              title="Sign out"
              className="p-2 rounded-xl transition-all flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide"
              style={{ color: t.textSecondary, backgroundColor: dark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)" }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = "#ef4444"; (e.currentTarget as HTMLButtonElement).style.backgroundColor = "rgba(239,68,68,0.08)"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = t.textSecondary; (e.currentTarget as HTMLButtonElement).style.backgroundColor = dark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)"; }}
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* ── Dashboard body ── */}
      <div className="max-w-[1300px] mx-auto px-6 py-8 space-y-6">

        {/* ══ TRAINERS TAB ══ */}
        {activeTab === "Trainers" && (
          <div className="space-y-6">

            {/* Header */}
            <div className="flex items-start justify-between flex-wrap gap-3">
              <div>
                <h1 className="text-2xl font-black" style={{ color: t.textPrimary }}>
                  Trainer <span style={{ color: tc, textShadow: `0 0 30px ${hexToRgba(tc,0.4)}` }}>Network</span>
                </h1>
                <p className="text-sm mt-0.5" style={{ color: t.textSecondary }}>
                  {trainerStats.active} active trainers · {trainerStats.total} total · Track revenue, members &amp; performance
                </p>
              </div>
              <button className="flex items-center gap-2 text-white font-black text-sm px-5 py-2.5 rounded-xl transition-all hover:opacity-90"
                style={{ background: `linear-gradient(135deg,${tc},${hexToRgba(tc,0.7)})`, boxShadow: `0 6px 20px ${hexToRgba(tc,0.35)}` }}>
                + Add Trainer
              </button>
            </div>

            {/* KPI summary row */}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
              {[
                { label: "Total Trainers", value: trainerStats.total.toLocaleString(), sub: `${trainerStats.active} active` },
                { label: "Total Revenue", value: `$${(trainerStats.totalRevenue / 1000).toFixed(0)}K`, sub: "all trainers" },
                { label: "Members Served", value: trainerStats.totalMembers.toLocaleString(), sub: "across network" },
                { label: "Workouts Logged", value: (trainerStats.totalWorkouts / 1000).toFixed(1) + "K", sub: "all time" },
                { label: "Avg Rating", value: `${trainerStats.avgRating}★`, sub: "out of 5.0" },
                { label: "Inactive", value: (trainerStats.total - trainerStats.active).toString(), sub: "need follow-up" },
              ].map(kpi => (
                <div key={kpi.label} style={{ ...sectionCard(false), borderRadius: "1rem" }} className="p-4 relative">
                  <div className="absolute top-0 left-0 right-0 h-[2px] rounded-t-2xl"
                    style={{ background: `linear-gradient(90deg,transparent,${tc},transparent)`, boxShadow: `0 0 10px ${hexToRgba(tc,0.5)}` }} />
                  <p className="text-[10px] font-black uppercase tracking-wider mb-1" style={{ color: t.textMuted }}>{kpi.label}</p>
                  <p className="text-2xl font-black leading-none" style={{ color: t.textPrimary, textShadow: t.numGlow }}>{kpi.value}</p>
                  <p className="text-[11px] mt-1" style={{ color: t.textMuted }}>{kpi.sub}</p>
                </div>
              ))}
            </div>

            {/* Search + Filters */}
            <div style={{ ...sectionCard(false), borderRadius: "1rem" }}>
              <div className="p-4 flex flex-wrap items-center gap-3">
                {/* Search */}
                <div className="flex items-center gap-2 flex-1 min-w-[200px] rounded-xl px-3 py-2.5 border"
                  style={{ background: t.inputBg, borderColor: t.inputBorder }}>
                  <Search className="w-4 h-4 flex-shrink-0" style={{ color: t.textMuted }} />
                  <input
                    value={trainerSearch}
                    onChange={e => { setTrainerSearch(e.target.value); setTrainerPage(1); }}
                    placeholder="Search name, specialty, gym…"
                    className="flex-1 bg-transparent outline-none text-sm"
                    style={{ color: t.textPrimary }}
                  />
                </div>

                {/* Specialty filter */}
                <select
                  value={trainerSpecialty}
                  onChange={e => { setTrainerSpecialty(e.target.value); setTrainerPage(1); }}
                  className="rounded-xl px-3 py-2.5 text-sm font-semibold border outline-none cursor-pointer"
                  style={{ background: t.inputBg, borderColor: t.inputBorder, color: t.textPrimary }}>
                  <option value="All">All Specialties</option>
                  {SPECIALTIES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>

                {/* Status filter */}
                <select
                  value={trainerStatus}
                  onChange={e => { setTrainerStatus(e.target.value); setTrainerPage(1); }}
                  className="rounded-xl px-3 py-2.5 text-sm font-semibold border outline-none cursor-pointer"
                  style={{ background: t.inputBg, borderColor: t.inputBorder, color: t.textPrimary }}>
                  <option value="All">All Status</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>

                {/* Sort */}
                <select
                  value={trainerSort}
                  onChange={e => setTrainerSort(e.target.value as typeof trainerSort)}
                  className="rounded-xl px-3 py-2.5 text-sm font-semibold border outline-none cursor-pointer"
                  style={{ background: t.inputBg, borderColor: t.inputBorder, color: t.textPrimary }}>
                  <option value="revenue">Sort: Revenue</option>
                  <option value="members">Sort: Members</option>
                  <option value="workouts">Sort: Workouts</option>
                  <option value="rating">Sort: Rating</option>
                </select>

                <span className="text-xs font-bold px-3 py-1.5 rounded-full"
                  style={{ background: hexToRgba(tc, 0.12), color: tc }}>
                  {filteredTrainers.length} trainers
                </span>
              </div>
            </div>

            {/* Trainer table */}
            <div style={sectionCard(false)}>
              {/* Table header */}
              <div className="hidden md:grid grid-cols-[2fr_1.4fr_1fr_1fr_1fr_1fr_0.8fr_0.7fr] gap-3 px-5 py-3 text-[10px] font-black uppercase tracking-widest"
                style={{ borderBottom: `1px solid ${t.divider}`, color: t.textMuted }}>
                <span>Trainer</span>
                <span>Specialty</span>
                <span className="text-right">Members</span>
                <span className="text-right">Active</span>
                <span className="text-right">Workouts</span>
                <span className="text-right">Revenue</span>
                <span className="text-right">Rating</span>
                <span className="text-center">Status</span>
              </div>

              {/* Rows */}
              {trainerPageData.map((tr, idx) => {
                const initials = tr.name.split(" ").map(w => w[0]).join("").slice(0,2).toUpperCase();
                const avatarColors = ["#FF6B00","#3bab6f","#5b8dd9","#c96bce","#e0a439","#e07b39","#16a085","#8e44ad","#2980b9","#e67e22"];
                const avatarColor = avatarColors[(tr.id - 1) % avatarColors.length];
                const retentionPct = Math.round((tr.activeMembers / tr.membersAssigned) * 100);
                return (
                  <div key={tr.id}
                    className="grid grid-cols-1 md:grid-cols-[2fr_1.4fr_1fr_1fr_1fr_1fr_0.8fr_0.7fr] gap-3 items-center px-5 py-3.5 transition-colors cursor-pointer"
                    style={{ borderBottom: `1px solid ${t.divider}` }}
                    onMouseEnter={e => (e.currentTarget.style.background = t.rowHover)}
                    onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>

                    {/* Name + gym */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-white font-black text-xs shadow-sm"
                        style={{ background: avatarColor }}>
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <p className="font-black text-sm truncate" style={{ color: t.textPrimary }}>{tr.name}</p>
                        <p className="text-[11px] truncate" style={{ color: t.textMuted }}>{tr.gym}</p>
                      </div>
                      <span className="md:hidden ml-auto text-[10px] font-black px-2 py-0.5 rounded-full text-white flex-shrink-0"
                        style={{ background: tr.status === "Active" ? "#3bab6f" : "#6b7280" }}>
                        {tr.status}
                      </span>
                    </div>

                    {/* Specialty */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg truncate"
                        style={{ background: hexToRgba(tc, dark ? 0.12 : 0.08), color: tc }}>
                        {tr.specialty}
                      </span>
                    </div>

                    {/* Members */}
                    <div className="text-right">
                      <p className="font-black text-sm" style={{ color: t.textPrimary }}>{tr.membersAssigned}</p>
                      <p className="text-[10px]" style={{ color: t.textMuted }}>assigned</p>
                    </div>

                    {/* Active */}
                    <div className="text-right">
                      <p className="font-black text-sm" style={{ color: retentionPct >= 80 ? "#3bab6f" : retentionPct >= 60 ? tc : "#ef4444" }}>
                        {tr.activeMembers}
                      </p>
                      <p className="text-[10px]" style={{ color: t.textMuted }}>{retentionPct}% ret.</p>
                    </div>

                    {/* Workouts */}
                    <div className="text-right">
                      <p className="font-black text-sm" style={{ color: t.textPrimary }}>{tr.workoutsCompleted.toLocaleString()}</p>
                      <p className="text-[10px]" style={{ color: t.textMuted }}>
                        {tr.trend === "up" ? "↑" : tr.trend === "down" ? "↓" : "→"}
                        {" "}trend
                      </p>
                    </div>

                    {/* Revenue */}
                    <div className="text-right">
                      <p className="font-black text-sm" style={{ color: tc, textShadow: t.numGlow }}>
                        ${tr.revenue >= 1000 ? `${(tr.revenue / 1000).toFixed(1)}K` : tr.revenue}
                      </p>
                      <p className="text-[10px]" style={{ color: t.textMuted }}>generated</p>
                    </div>

                    {/* Rating */}
                    <div className="text-right">
                      <p className="font-black text-sm" style={{ color: tr.rating >= 4.5 ? "#f59e0b" : tr.rating >= 3.8 ? t.textPrimary : "#ef4444" }}>
                        {tr.rating}★
                      </p>
                      <p className="text-[10px]" style={{ color: t.textMuted }}>rating</p>
                    </div>

                    {/* Status */}
                    <div className="hidden md:flex justify-center">
                      <span className="text-[10px] font-black px-2.5 py-1 rounded-full text-white"
                        style={{ background: tr.status === "Active" ? "#3bab6f" : "#6b7280", boxShadow: tr.status === "Active" ? "0 2px 8px rgba(59,171,111,0.4)" : "none" }}>
                        {tr.status}
                      </span>
                    </div>
                  </div>
                );
              })}

              {filteredTrainers.length === 0 && (
                <div className="py-16 text-center" style={{ color: t.textMuted }}>
                  <Users className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  <p className="font-bold">No trainers match your filters</p>
                  <p className="text-sm mt-1">Try adjusting your search or filter criteria</p>
                </div>
              )}
            </div>

            {/* Pagination */}
            {trainerPageCount > 1 && (
              <div className="flex items-center justify-between flex-wrap gap-3">
                <p className="text-xs" style={{ color: t.textMuted }}>
                  Showing {(trainerPage - 1) * TRAINER_PAGE_SIZE + 1}–{Math.min(trainerPage * TRAINER_PAGE_SIZE, filteredTrainers.length)} of {filteredTrainers.length} trainers
                </p>
                <div className="flex items-center gap-1">
                  <button onClick={() => setTrainerPage(p => Math.max(1, p - 1))} disabled={trainerPage === 1}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors disabled:opacity-40"
                    style={{ borderColor: t.cardBorder, color: t.textSecondary, background: "transparent" }}>
                    ← Prev
                  </button>
                  {Array.from({ length: Math.min(7, trainerPageCount) }, (_, i) => {
                    let pg: number;
                    if (trainerPageCount <= 7) pg = i + 1;
                    else if (trainerPage <= 4) pg = i + 1;
                    else if (trainerPage >= trainerPageCount - 3) pg = trainerPageCount - 6 + i;
                    else pg = trainerPage - 3 + i;
                    return (
                      <button key={pg} onClick={() => setTrainerPage(pg)}
                        className="w-8 h-8 rounded-lg text-xs font-black transition-all"
                        style={{
                          background: trainerPage === pg ? tc : "transparent",
                          color: trainerPage === pg ? "#fff" : t.textSecondary,
                          boxShadow: trainerPage === pg ? `0 4px 12px ${hexToRgba(tc,0.4)}` : "none",
                          border: `1px solid ${trainerPage === pg ? tc : t.cardBorder}`,
                        }}>
                        {pg}
                      </button>
                    );
                  })}
                  <button onClick={() => setTrainerPage(p => Math.min(trainerPageCount, p + 1))} disabled={trainerPage === trainerPageCount}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors disabled:opacity-40"
                    style={{ borderColor: t.cardBorder, color: t.textSecondary, background: "transparent" }}>
                    Next →
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══ OTHER COMING SOON TABS ══ */}
        {(activeTab === "Gym / Gyms" || activeTab === "Members" || activeTab === "Payments" || activeTab === "Settings") && (
          <div className="flex flex-col items-center justify-center py-32 text-center space-y-4">
            <div className="w-20 h-20 rounded-3xl flex items-center justify-center"
              style={{ background: hexToRgba(tc, 0.1), border: `2px solid ${hexToRgba(tc, 0.3)}`, boxShadow: `0 0 40px ${hexToRgba(tc, 0.12)}` }}>
              <BarChart2 className="w-9 h-9" style={{ color: tc, filter: `drop-shadow(0 0 8px ${tc})` }} />
            </div>
            <h2 className="text-2xl font-black" style={{ color: t.textPrimary }}>{activeTab}</h2>
            <p className="text-sm max-w-sm" style={{ color: t.textSecondary }}>
              This module is coming soon. The full {activeTab.toLowerCase()} management suite will be available with your enterprise license.
            </p>
            <button className="mt-2 flex items-center gap-2 text-white font-bold text-sm px-6 py-3 rounded-xl transition-all hover:opacity-90"
              style={{ background: `linear-gradient(135deg,${tc},${hexToRgba(tc,0.7)})`, boxShadow: `0 6px 20px ${hexToRgba(tc,0.35)}` }}>
              <ExternalLink className="w-4 h-4" /> Request Early Access
            </button>
          </div>
        )}

        {/* ══ OVERVIEW TAB ══ */}
        {activeTab === "Overview" && <>

        {/* Welcome */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-black" style={{ color: t.textPrimary }}>
              Welcome,{" "}
              <span style={{ color: tc, textShadow: `0 0 30px ${hexToRgba(tc,0.4)}` }}>{gymName}!</span>
            </h1>
            <p className="text-sm mt-0.5" style={{ color: t.textSecondary }}>
              See all of your gym's activity and metrics here
            </p>
          </div>
          <div className="flex items-center gap-2">
            {logoUrl && (
              <div className="flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-bold"
                style={{ borderColor: hexToRgba(tc,0.35), background: hexToRgba(tc,0.07), color: t.textSecondary }}>
                <div className="w-3 h-3 rounded-full" style={{ background: tc, boxShadow: `0 0 8px ${tc}` }} />
                Brand color applied
              </div>
            )}
            <button onClick={() => setShowOnboarding(true)}
              className="px-4 py-2 rounded-xl text-xs font-bold border transition-all"
              style={{ borderColor: hexToRgba(tc,0.3), color: tc, background: hexToRgba(tc,0.07) }}>
              Edit Metrics
            </button>
          </div>
        </div>

        {/* ── KPI cards ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Top accent bar shared style */}
          {([
            {
              label: "Live Trainers", value: cfg.liveTrainers.toLocaleString(),
              delta: "+6", sub: "+1 this week", spark: trainerSpark,
              img: "/p2p-portal/images/trainer-1.jpeg",
            },
            {
              label: "AI Trainers", value: cfg.aiTrainers.toLocaleString(),
              delta: "+24", sub: "+24 this week", spark: aiSpark,
              img: "/p2p-portal/images/trainer-2.jpeg",
            },
          ]).map(card => (
            <div key={card.label} style={sectionCard(true)} className="p-5 relative overflow-hidden">
              {/* Top accent glow bar */}
              <div className="absolute top-0 left-0 right-0 h-[2px] rounded-t-2xl"
                style={{ background: `linear-gradient(90deg,transparent,${tc},transparent)`, boxShadow: `0 0 12px ${hexToRgba(tc,0.7)}` }} />
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl overflow-hidden flex-shrink-0 border-2"
                  style={{ borderColor: hexToRgba(tc,0.4), boxShadow: `0 0 20px ${hexToRgba(tc,0.25)}` }}>
                  <img src={card.img} alt={card.label} className="w-full h-full object-cover"
                    onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide mb-0.5" style={{ color: t.textMuted }}>{card.label}</p>
                  <div className="flex items-end gap-2">
                    <span className="text-3xl font-black leading-none" style={{ color: t.textPrimary }}>{card.value}</span>
                    <span className="text-sm font-black pb-0.5" style={{ color: tc, textShadow: t.numGlow }}>{card.delta}</span>
                  </div>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="text-xs" style={{ color: t.textMuted }}>{card.sub}</span>
                    <Sparkline data={card.spark} tc={tc} />
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Members Onboarded */}
          <div style={sectionCard(true)} className="p-5 relative">
            <div className="absolute top-0 left-0 right-0 h-[2px] rounded-t-2xl"
              style={{ background: `linear-gradient(90deg,transparent,${tc},transparent)`, boxShadow: `0 0 12px ${hexToRgba(tc,0.7)}` }} />
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl flex-shrink-0 flex items-center justify-center border-2"
                style={{ borderColor: hexToRgba(tc,0.4), background: hexToRgba(tc,0.1), boxShadow: `0 0 20px ${hexToRgba(tc,0.2)}` }}>
                <Users className="w-7 h-7" style={{ color: tc, filter: `drop-shadow(0 0 6px ${tc})` }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide mb-0.5" style={{ color: t.textMuted }}>Members Onboarded</p>
                <div className="flex items-end gap-2">
                  <span className="text-3xl font-black leading-none" style={{ color: t.textPrimary }}>{cfg.memberCount.toLocaleString()}</span>
                  <span className="text-sm font-black pb-0.5" style={{ color: tc, textShadow: t.numGlow }}>
                    +{Math.round(cfg.memberCount * 0.013).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-1.5">
                  <span className="text-xs" style={{ color: t.textMuted }}>+{Math.round(cfg.memberCount * 0.013)} this week</span>
                  <Sparkline data={memberSpark} tc={tc} />
                </div>
              </div>
            </div>
          </div>

          {/* Monthly Payments */}
          <div style={sectionCard(true)} className="p-5 relative">
            <div className="absolute top-0 left-0 right-0 h-[2px] rounded-t-2xl"
              style={{ background: `linear-gradient(90deg,transparent,${tc},transparent)`, boxShadow: `0 0 12px ${hexToRgba(tc,0.7)}` }} />
            <div className="flex items-center gap-3.5">
              <Donut pct={85} tc={tc} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide mb-0.5" style={{ color: t.textMuted }}>Monthly Payments Due/Paid</p>
                <div className="text-lg font-black leading-tight" style={{ color: t.textPrimary }}>
                  ${cfg.monthlyRevenueGoal.toLocaleString()}{" "}
                  <span style={{ color: t.textMuted, fontWeight: 600 }}>/</span>{" "}
                  ${paidAmt.toLocaleString()}
                </div>
                <div className="flex items-center gap-1 mt-1.5">
                  <span className="text-sm font-black" style={{ color: tc, textShadow: t.numGlow }}>
                    +${Math.round(cfg.monthlyRevenueGoal * 0.637).toLocaleString()}
                  </span>
                  <span className="text-xs" style={{ color: t.textMuted }}>this week</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Charts ── */}
        <div className="grid lg:grid-cols-2 gap-4">
          {[
            {
              title: "Retention", value: "85.6%", delta: "+3.4%", sub: "vs last period",
              data: retData, key: "value", fmt: (v: number) => `${v}%`,
              domain: [78, 88] as [number,number], gid: "ret-g",
              extra: (
                <button onClick={() => setRetRange(r => r === "Last 30 days" ? "Last 7 days" : "Last 30 days")}
                  className="flex items-center gap-1.5 border rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors"
                  style={{ borderColor: t.cardBorder, color: t.textSecondary, background: "transparent" }}>
                  {retRange} <ChevronDown className="w-3.5 h-3.5" />
                </button>
              ),
            },
          ].map(chart => (
            <div key={chart.title} style={sectionCard(false)} className="p-6 relative">
              <div className="absolute top-0 left-0 right-0 h-[1px]"
                style={{ background: `linear-gradient(90deg,transparent,${hexToRgba(tc,0.4)},transparent)` }} />
              <div className="flex items-start justify-between mb-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide mb-0.5" style={{ color: t.textMuted }}>{chart.title}</p>
                  <div className="text-3xl font-black" style={{ color: t.textPrimary }}>{chart.value}</div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="font-black text-sm" style={{ color: tc, textShadow: t.numGlow }}>{chart.delta}</span>
                    <span className="text-xs" style={{ color: t.textMuted }}>{chart.sub}</span>
                  </div>
                </div>
                {chart.extra}
              </div>
              <div className="h-[160px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chart.data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id={chart.gid} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={tc} stopOpacity={dark ? 0.3 : 0.15} />
                        <stop offset="95%" stopColor={tc} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: t.textMuted }} tickLine={false} axisLine={false} interval={1} />
                    <YAxis domain={chart.domain} tick={{ fontSize: 10, fill: t.textMuted }} tickLine={false} axisLine={false} tickFormatter={chart.fmt} width={36} />
                    <Tooltip contentStyle={{ background: dark ? "#1a1c22" : "#fff", border: `1px solid ${hexToRgba(tc,0.2)}`, borderRadius: 12, fontSize: 12, color: t.textPrimary }} formatter={(v: number) => [chart.fmt(v), chart.title]} />
                    <Area type="monotone" dataKey={chart.key} stroke={tc} strokeWidth={2.5} fill={`url(#${chart.gid})`} dot={false} activeDot={{ r: 5, fill: tc, strokeWidth: 0, filter: `drop-shadow(0 0 6px ${tc})` }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 flex justify-center">
                <button className="flex items-center gap-1.5 text-xs font-bold border px-5 py-2 rounded-xl transition-all"
                  style={{ borderColor: t.cardBorder, color: t.textSecondary, background: "transparent" }}>
                  <BarChart2 className="w-3.5 h-3.5" /> View Full Report
                </button>
              </div>
            </div>
          ))}

          {/* Workouts chart */}
          <div style={sectionCard(false)} className="p-6 relative">
            <div className="absolute top-0 left-0 right-0 h-[1px]"
              style={{ background: `linear-gradient(90deg,transparent,${hexToRgba(tc,0.4)},transparent)` }} />
            <div className="flex items-start justify-between mb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide mb-0.5" style={{ color: t.textMuted }}>Workouts Done Today</p>
                <div className="text-3xl font-black" style={{ color: t.textPrimary }}>{cfg.dailyWorkoutTarget.toLocaleString()}</div>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="font-black text-sm" style={{ color: tc, textShadow: t.numGlow }}>+18%</span>
                  <span className="text-xs" style={{ color: t.textMuted }}>vs yesterday</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: hexToRgba(tc,0.12), boxShadow: `0 0 20px ${hexToRgba(tc,0.2)}` }}>
                <Activity className="w-5 h-5" style={{ color: tc, filter: `drop-shadow(0 0 4px ${tc})` }} />
              </div>
            </div>
            <div className="h-[160px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={wkData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="wk-g" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={tc} stopOpacity={dark ? 0.3 : 0.15} />
                      <stop offset="95%" stopColor={tc} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="time" tick={{ fontSize: 10, fill: t.textMuted }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: t.textMuted }} tickLine={false} axisLine={false} width={40} tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(1)}k` : String(v)} />
                  <Tooltip contentStyle={{ background: dark ? "#1a1c22" : "#fff", border: `1px solid ${hexToRgba(tc,0.2)}`, borderRadius: 12, fontSize: 12, color: t.textPrimary }} formatter={(v: number) => [v.toLocaleString(), "Workouts"]} />
                  <Area type="monotone" dataKey="value" stroke={tc} strokeWidth={2.5} fill="url(#wk-g)" dot={false} activeDot={{ r: 5, fill: tc, strokeWidth: 0, filter: `drop-shadow(0 0 6px ${tc})` }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 flex justify-center">
              <button className="flex items-center gap-1.5 text-xs font-bold border px-5 py-2 rounded-xl transition-all"
                style={{ borderColor: t.cardBorder, color: t.textSecondary }}>
                <BarChart2 className="w-3.5 h-3.5" /> View Full Report
              </button>
            </div>
          </div>
        </div>

        {/* ── Tables ── */}
        <div className="grid lg:grid-cols-2 gap-4">
          {/* Payments Due */}
          <div style={sectionCard(false)}>
            <div className="px-6 py-4 flex items-center justify-between" style={{ borderBottom: `1px solid ${t.divider}` }}>
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4" style={{ color: tc, filter: `drop-shadow(0 0 4px ${tc})` }} />
                <span className="font-black text-sm" style={{ color: t.textPrimary }}>Members Payments Due</span>
              </div>
              <button className="flex items-center gap-1 text-xs font-bold border rounded-lg px-3 py-1.5 transition-colors"
                style={{ borderColor: t.cardBorder, color: t.textSecondary }}>
                VIEW ALL <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
            {PAYMENTS_DUE.map(m => (
              <div key={m.name} className="flex items-center gap-3 px-6 py-3.5 transition-colors"
                style={{ borderBottom: `1px solid ${t.divider}` }}
                onMouseEnter={e => (e.currentTarget.style.background = t.rowHover)}
                onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-white font-bold text-xs shadow-sm" style={{ background: m.color }}>{m.initials}</div>
                <div className="flex-1 font-semibold text-sm" style={{ color: t.textPrimary }}>{m.name}</div>
                <div className="font-black text-sm" style={{ color: t.textPrimary }}>{m.amount}</div>
                <span className="text-[11px] font-black px-3 py-1 rounded-full text-white"
                  style={{ background: tc, boxShadow: `0 4px 12px ${hexToRgba(tc,0.4)}` }}>Due Soon</span>
              </div>
            ))}
          </div>

          {/* Recent Activity */}
          <div style={sectionCard(false)}>
            <div className="px-6 py-4 flex items-center justify-between" style={{ borderBottom: `1px solid ${t.divider}` }}>
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4" style={{ color: tc, filter: `drop-shadow(0 0 4px ${tc})` }} />
                <span className="font-black text-sm" style={{ color: t.textPrimary }}>Recent Member Activity</span>
              </div>
              <button className="flex items-center gap-1 text-xs font-bold border rounded-lg px-3 py-1.5 transition-colors"
                style={{ borderColor: t.cardBorder, color: t.textSecondary }}>
                VIEW ALL <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
            {ACTIVITY.map((a, i) => (
              <div key={i} className="flex items-center gap-3 px-6 py-3.5 transition-colors"
                style={{ borderBottom: `1px solid ${t.divider}` }}
                onMouseEnter={e => (e.currentTarget.style.background = t.rowHover)}
                onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-white font-bold text-xs shadow-sm" style={{ background: a.color }}>{a.initials}</div>
                <div className="flex-1 min-w-0 font-semibold text-sm truncate" style={{ color: t.textPrimary }}>{a.gym}</div>
                <span className="text-[11px] font-black px-2.5 py-1 rounded-full text-white flex-shrink-0"
                  style={{ background: a.tagColor, boxShadow: `0 4px 12px ${hexToRgba(a.tagColor,0.4)}` }}>{a.tag}</span>
                <span className="text-[11px] flex-shrink-0 whitespace-nowrap" style={{ color: t.textMuted }}>{a.time}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Access Code + Licensing ── */}
        <div className="grid lg:grid-cols-2 gap-4">
          <div style={sectionCard(false)}>
            <div className="px-6 py-4 flex items-center gap-2" style={{ borderBottom: `1px solid ${t.divider}` }}>
              <QrCode className="w-4 h-4" style={{ color: tc }} />
              <span className="font-black text-sm" style={{ color: t.textPrimary }}>Member Access Code</span>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs" style={{ color: t.textSecondary }}>Share with members — they get 2 months of FREE AI trainer access.</p>
              <AccessCode gymName={gymName} tc={tc} t={t} />
              <div className="grid grid-cols-2 gap-3 text-center">
                {[["2", "Months Free / member"], ["∞", "No member cap"]].map(([v, l]) => (
                  <div key={l} className="rounded-xl p-3" style={{ background: dark ? "rgba(255,255,255,0.04)" : "#f8fafc", border: `1px solid ${t.divider}` }}>
                    <div className="text-2xl font-black" style={{ color: t.textPrimary }}>{v}</div>
                    <div className="text-[10px] font-semibold uppercase tracking-wide mt-0.5" style={{ color: t.textMuted }}>{l}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div style={sectionCard(false)}>
            <div className="px-6 py-4 flex items-center gap-2" style={{ borderBottom: `1px solid ${t.divider}` }}>
              <FileText className="w-4 h-4" style={{ color: tc }} />
              <span className="font-black text-sm" style={{ color: t.textPrimary }}>Licensing — Two-Tier Model</span>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Boutique Gym", price: "$500/mo", sub: "Up to 5K members · or $250/mo annual", highlight: true },
                  { label: "Franchise / Large", price: "$2,000/mo", sub: "5,000+ members · or $1,000/mo annual", highlight: false },
                ].map(tier => (
                  <div key={tier.label} className="rounded-xl p-4 border-2"
                    style={{
                      borderColor: tier.highlight ? hexToRgba(tc,0.4) : t.cardBorder,
                      background: tier.highlight ? hexToRgba(tc,0.07) : t.cardBg,
                      boxShadow: tier.highlight ? `0 0 20px ${hexToRgba(tc,0.12)}` : "none",
                    }}>
                    <div className="text-[10px] font-black uppercase tracking-wider mb-1" style={{ color: t.textMuted }}>{tier.label}</div>
                    <div className="text-2xl font-black" style={{ color: tier.highlight ? tc : t.textPrimary, textShadow: tier.highlight ? t.numGlow : "none" }}>{tier.price}</div>
                    <div className="text-[11px] mt-1" style={{ color: t.textMuted }}>{tier.sub}</div>
                  </div>
                ))}
              </div>
              <div className="flex gap-3">
                <a href="/p2p-portal/P2P_Two_Tier_Licensing.pdf" target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 text-white font-bold text-sm px-5 py-2.5 rounded-xl transition-all hover:opacity-90"
                  style={{ background: `linear-gradient(135deg,${tc},${hexToRgba(tc,0.7)})`, boxShadow: `0 6px 20px ${hexToRgba(tc,0.35)}` }}>
                  <Download className="w-4 h-4" /> View Agreement
                </a>
                <a href="/p2p-portal/P2P_Two_Tier_Licensing.pdf" target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 font-semibold text-sm px-4 py-2.5 rounded-xl border transition-all"
                  style={{ borderColor: t.cardBorder, color: t.textSecondary }}>
                  <ExternalLink className="w-3.5 h-3.5" /> Preview
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* ── Premium Footer ── */}
        <div className="text-center pt-8 pb-4" style={{ borderTop: `1px solid ${t.divider}` }}>
          <div className="flex items-center justify-center gap-4 mb-2">
            <div className="h-px flex-1" style={{ background: `linear-gradient(90deg,transparent,${hexToRgba(tc,0.4)})` }} />
            <div className="flex items-center gap-3">
              <div className="relative">
                <img src="/p2p-portal/images/p2p-logo.jpeg" alt="P2P FitTech AI"
                  className="w-10 h-10 rounded-xl object-cover"
                  style={{ boxShadow: `0 0 0 2px ${hexToRgba(tc,0.5)}, 0 0 24px ${hexToRgba(tc,0.35)}` }}
                  onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                <div className="absolute -inset-1 rounded-2xl pointer-events-none" style={{ boxShadow: `0 0 30px ${hexToRgba(tc,0.25)}` }} />
              </div>
              <span className="text-xl font-black tracking-wide" style={{ color: t.textPrimary }}>
                Powered by{" "}
                <span style={{ color: tc, textShadow: t.footerGlow }}>P2P FIT TECH AI</span>
              </span>
            </div>
            <div className="h-px flex-1" style={{ background: `linear-gradient(90deg,${hexToRgba(tc,0.4)},transparent)` }} />
          </div>
          <p className="text-xs" style={{ color: t.textMuted }}>Enterprise Demo Portal · Your gateway to full licensing</p>
        </div>

        </>}

      </div>
    </div>
  );
}
