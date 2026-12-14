import { useState, useEffect, useCallback, useRef } from "react";
import { useTheme } from "@/context/ThemeContext";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight, Lock, User, TrendingUp, Users, DollarSign,
  Activity, BarChart2, Search, RefreshCw, Send, Smartphone, Dumbbell,
  Flame, Globe, Key, CheckCircle, AlertCircle, Zap, Clock,
  Award, ShieldCheck, CreditCard, Eye, MousePointerClick,
  LogOut, ChevronDown, ChevronUp, ExternalLink, Moon, Sun,
  Wallet, XCircle, Phone, Mail, UserPlus, ArrowLeft,
  MessageSquare, Bot, AlertTriangle
} from "lucide-react";
import { Link } from "wouter";
import Navbar from "@/components/layout/Navbar";
import AgentBlackOps from "@/components/AgentBlackOps";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from "recharts";

const ADMIN_USER = "FounderP2";
const PT_USER = "Maxime 22";
const PT_PASS = "godisgood123";
const API_BASE = "/api";

interface SaasData {
  stats: {
    total_subscriptions: number;
    revenue_this_month: string;
    revenue_this_month_cents: number;
    total_revenue?: string;
    total_revenue_cents?: number;
  };
  revenue_over_time: { month: string; revenue: number; subscriptions: number }[];
  revenue_by_plan: { plan: string; count: number; revenue: string }[];
  recent_subscriptions: { email?: string; plan: string; amount_cents: number; created_at: string }[];
}
interface AppData {
  stats: { total_workouts: number; active_sessions_today: number; calories_burned_today: number; avg_workout_minutes: number };
  trainer_leaderboard: { name: string; workouts: number; total_calories: number; avg_duration_minutes: number }[];
  platform_breakdown: { platform: string; count: number }[];
  daily_workouts: { day: string; completed: number }[];
  recent_workouts: { trainer_id: string; duration_seconds: number; calories: number; platform: string; created_at: string }[];
}
interface WaitlistEntry {
  id: number;
  email: string;
  name: string | null;
  phone: string | null;
  tier: string;
  clover_session_id: string | null;
  clover_customer_id: string | null;
  payment_status: string;
  created_at: string;
}
interface P2PSubscriber {
  id: number;
  first_name: string;
  last_name: string | null;
  email: string;
  phone: string | null;
  goal: string | null;
  card_last_four: string | null;
  card_expiry_month: string | null;
  card_expiry_year: string | null;
  clover_payment_method_id: string | null;
  created_at: string;
}
interface ChargeLogEntry {
  id: number;
  email: string;
  name: string | null;
  amount_cents: number;
  status: string;
  payment_intent_id: string | null;
  error_message: string | null;
  charged_at: string;
}
interface WaitlistStats {
  total: number;
  one_month: number;
  early_access: number;
  two_year: number;
  paid_total: number;
  paid_one_month: number;
  paid_early_access: number;
  paid_two_year: number;
  one_month_revenue_cents: number;
  early_access_revenue_cents: number;
  two_year_revenue_cents: number;
  total_revenue_cents: number;
}
interface CloverCharge {
  id: string;
  amount_cents: number;
  refunded_cents: number;
  net_cents: number;
  currency: string;
  status: string;
  description: string | null;
  created_at: string;
}
interface CloverRevenue {
  source: "clover";
  live: boolean;
  refreshed_at: string;
  total_revenue_cents: number;
  current_customer_count: number;
  historical_pre_clover: {
    gross_cents: number;
    label: string;
    recorded_at: string;
  };
  clover: {
    gross_cents: number;
    refunded_cents: number;
    net_cents: number;
    successful_charge_count: number;
    failed_charge_count: number;
    refund_count: number;
    recent_charges: CloverCharge[];
  };
}
interface ActivityEvent {
  type: string;
  label: string;
  meta: string | null;
  amount_cents: number;
  ref: string | null;
  created_at: string;
}
interface WebAnalytics {
  total_page_views: number;
  checkout_clicks: number;
  today_views: number;
  today_checkout_clicks: number;
  today_signups: number;
  today_purchases: number;
  conversion_rate: string;
  today_conversion_rate: string;
  by_page: { page: string; views: number }[];
}

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function fmtMoney(cents: number) {
  return "$" + (cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatPlan(p: string) {
  if (p === "early_access") return "Early Access";
  if (p === "two_year") return "2-Year Access";
  return p.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

function isJsonResponse(response: Response) {
  return response.headers.get("content-type")?.includes("application/json") ?? false;
}

function AnimatedNumber({ value, prefix = "", suffix = "" }: { value: number | string; prefix?: string; suffix?: string }) {
  const [display, setDisplay] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    if (prev.current !== value) {
      prev.current = value;
      setDisplay(value);
    }
  }, [value]);
  return <span>{prefix}{display}{suffix}</span>;
}

function PulsingDot({ hex = "#4ade80" }: { hex?: string }) {
  return (
    <span className="relative flex h-3 w-3 flex-shrink-0">
      <span
        style={{
          backgroundColor: hex,
          animation: "live-ping 1.6s ease-out infinite",
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          opacity: 0.7,
        }}
      />
      <span
        style={{
          backgroundColor: hex,
          animation: "live-blink 1.6s ease-in-out infinite",
          position: "relative",
          display: "inline-flex",
          borderRadius: "50%",
          width: "12px",
          height: "12px",
        }}
      />
    </span>
  );
}

function ActivityIcon({ type }: { type: string }) {
  if (type === "purchase") return <span className="text-green-400 text-sm">💳</span>;
  if (type === "signup") return <span className="text-[#FF6B00] text-sm">📋</span>;
  if (type === "checkout_click") return <span className="text-yellow-400 text-sm">🖱️</span>;
  if (type === "page_view") return <span className="text-blue-400 text-sm">👁</span>;
  if (type === "subscription") return <span className="text-green-400 text-sm">⭐</span>;
  return <span className="text-gray-400 text-sm">•</span>;
}

function ActivityRow({ ev }: { ev: ActivityEvent }) {
  const labelColor =
    ev.type === "purchase" ? "text-green-400" :
    ev.type === "signup" ? "text-[#FF6B00]" :
    ev.type === "checkout_click" ? "text-yellow-300" :
    "text-gray-400";

  const typeLabel =
    ev.type === "purchase" ? "Payment confirmed" :
    ev.type === "signup" ? "Waitlist signup" :
    ev.type === "checkout_click" ? "Checkout click" :
    ev.type === "page_view" ? "Page view" :
    ev.type;

  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-white/[0.04] last:border-0">
      <div className="mt-0.5 flex-shrink-0"><ActivityIcon type={ev.type} /></div>
      <div className="flex-1 min-w-0">
        <p className={`text-xs font-semibold ${labelColor} truncate`}>{typeLabel}</p>
        <p className="text-xs text-gray-500 truncate">{ev.label}</p>
        {ev.amount_cents > 0 && (
          <p className="text-xs text-green-400 font-bold">{fmtMoney(ev.amount_cents)}</p>
        )}
      </div>
      <span className="text-[10px] text-gray-600 flex-shrink-0 mt-0.5">{timeAgo(ev.created_at)}</span>
    </div>
  );
}

export default function SignInPage() {
  const { isDark } = useTheme();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [ptLoggedIn, setPtLoggedIn] = useState(false);
  const [token, setToken] = useState<string | null>(() => {
    try { return localStorage.getItem("p2p_admin_token"); } catch { return null; }
  });
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [advancedTab, setAdvancedTab] = useState<"saas" | "app" | "keys">("saas");
  const [waitlistSearch, setWaitlistSearch] = useState("");

  const [saasData, setSaasData] = useState<SaasData | null>(null);
  const [appData, setAppData] = useState<AppData | null>(null);
  const [waitlistEntries, setWaitlistEntries] = useState<WaitlistEntry[]>([]);
  const [waitlistStats, setWaitlistStats] = useState<WaitlistStats | null>(null);
  const [cloverRevenue, setCloverRevenue] = useState<CloverRevenue | null>(null);
  const [activityFeed, setActivityFeed] = useState<ActivityEvent[]>([]);
  const [webAnalytics, setWebAnalytics] = useState<WebAnalytics | null>(null);
  const [apiKeys, setApiKeys] = useState<{ key_hash: string; label: string; scope: string; last_used_at: string | null }[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [adminDark, setAdminDark] = useState(false);
  // Keep the founder's original live operations board as the opening view.
  // It contains the live purchase feed, customer/revenue details, and CRM
  // entry points the Founder Console was built around.
  const [adminSection, setAdminSection] = useState<"main" | "messages" | "analytics" | "enterprise" | "agent">("main");
  const [entLeadsHigh, setEntLeadsHigh] = useState<any[]>([]);
  const [entLeadsLow, setEntLeadsLow] = useState<any[]>([]);
  const [entHighTotal, setEntHighTotal] = useState(0);
  const [entLowTotal, setEntLowTotal] = useState(0);
  const [entHighOpen, setEntHighOpen] = useState(true);
  const [entLowOpen, setEntLowOpen] = useState(false);
  const [entLoading, setEntLoading] = useState(false);
  const [blastingHigh, setBlastingHigh] = useState(false);
  const [blastingLow, setBlastingLow] = useState(false);
  const [blastResultHigh, setBlastResultHigh] = useState<string | null>(null);
  const [blastResultLow, setBlastResultLow] = useState<string | null>(null);
  const [entCampaigns, setEntCampaigns] = useState<any[]>([]);
  const [entCampaignsLoading, setEntCampaignsLoading] = useState(false);
  const [p2botConvos, setP2botConvos] = useState<{ id: number; session_id: string; user_message: string; bot_response: string; created_at: string }[]>([]);
  const [convosLoading, setConvosLoading] = useState(false);
  const [convosSearch, setConvosSearch] = useState("");
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [withdrawConfirm, setWithdrawConfirm] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawResult, setWithdrawResult] = useState<{ success: boolean; message: string } | null>(null);
  const [settingSchedule, setSettingSchedule] = useState(false);
  const [p2pSubscribers, setP2pSubscribers] = useState<P2PSubscriber[]>([]);
  const [chargeLog, setChargeLog] = useState<ChargeLogEntry[]>([]);
  const [chargingAll, setChargingAll] = useState(false);
  const [chargingId, setChargingId] = useState<number | null>(null);
  const [chargeResult, setChargeResult] = useState<{ charged: number; failed: number; skipped_no_method: number } | null>(null);
  const [chargeAmountStr, setChargeAmountStr] = useState("19.99");
  const [subscriberSearch, setSubscriberSearch] = useState("");

  const logoSrc = `${import.meta.env.BASE_URL}images/p2p-logo.jpeg`;

  const fetchData = useCallback(async (jwt: string, silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const h = { Authorization: `Bearer ${jwt}`, "Content-Type": "application/json" };
      const [saasRes, appRes, waitlistRes, statsRes, cloverRevenueRes, activityRes, webRes, keysRes, subRes, chargeLogRes] = await Promise.all([
        fetch(`${API_BASE}/admin/saas`, { headers: h }),
        fetch(`${API_BASE}/admin/app`, { headers: h }),
        fetch(`${API_BASE}/clover/waitlist?limit=200`, { headers: h }),
        fetch(`${API_BASE}/clover/waitlist/stats`, { headers: h }),
        fetch(`${API_BASE}/admin/clover-revenue`, { headers: h }),
        fetch(`${API_BASE}/admin/activity`, { headers: h }),
        fetch(`${API_BASE}/admin/web-analytics`, { headers: h }),
        fetch(`${API_BASE}/admin/keys`, { headers: h }),
        fetch(`${API_BASE}/p2p/waitlist`, { headers: h }),
        fetch(`${API_BASE}/p2p/charge-log`, { headers: h }),
      ]);
      if (saasRes.ok && isJsonResponse(saasRes)) setSaasData(await saasRes.json());
      if (appRes.ok && isJsonResponse(appRes)) setAppData(await appRes.json());
      if (waitlistRes.ok && isJsonResponse(waitlistRes)) { const d = await waitlistRes.json(); setWaitlistEntries(d.data || []); }
      if (statsRes.ok && isJsonResponse(statsRes)) setWaitlistStats(await statsRes.json());
      if (cloverRevenueRes.ok && isJsonResponse(cloverRevenueRes)) setCloverRevenue(await cloverRevenueRes.json());
      if (activityRes.ok && isJsonResponse(activityRes)) { const d = await activityRes.json(); setActivityFeed(d.events || []); }
      if (webRes.ok && isJsonResponse(webRes)) setWebAnalytics(await webRes.json());
      if (keysRes.ok && isJsonResponse(keysRes)) { const d = await keysRes.json(); setApiKeys(d.keys || []); }
      if (subRes.ok && isJsonResponse(subRes)) { const d = await subRes.json(); setP2pSubscribers(d.signups || []); }
      if (chargeLogRes.ok && isJsonResponse(chargeLogRes)) { const d = await chargeLogRes.json(); setChargeLog(d.logs || []); }
      setLastUpdated(new Date());
    } catch (err) {
      console.error("fetch error", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchConvos = useCallback(async (search = "") => {
    setConvosLoading(true);
    try {
      const url = `${API_BASE}/p2bot/conversations?limit=100${search ? `&search=${encodeURIComponent(search)}` : ""}`;
      const res = await fetch(url);
      if (res.ok) { const d = await res.json(); setP2botConvos(d.conversations || []); }
    } catch { /* ignore */ }
    finally { setConvosLoading(false); }
  }, []);

  useEffect(() => {
    if (adminSection === "messages") fetchConvos(convosSearch);
  }, [adminSection, fetchConvos]);

  const fetchAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/analytics/dashboard`);
      if (res.ok) setAnalyticsData(await res.json());
    } catch { /* ignore */ }
    finally { setAnalyticsLoading(false); }
  }, []);

  useEffect(() => {
    if (adminSection === "analytics") fetchAnalytics();
  }, [adminSection, fetchAnalytics]);

  const fetchEnterpriseLeads = useCallback(async () => {
    setEntLoading(true);
    try {
      const [highRes, lowRes, kpiRes] = await Promise.all([
        fetch(`${API_BASE}/enterprise/leads?segment=enterprise_high&limit=500`),
        fetch(`${API_BASE}/enterprise/leads?segment=enterprise_low&limit=500`),
        fetch(`${API_BASE}/enterprise/kpi`),
      ]);
      if (highRes.ok) { const d = await highRes.json(); setEntLeadsHigh(d.leads || []); }
      if (lowRes.ok) { const d = await lowRes.json(); setEntLeadsLow(d.leads || []); }
      if (kpiRes.ok) {
        const k = await kpiRes.json();
        setEntHighTotal(k.enterprise_high_total ?? 0);
        setEntLowTotal(k.enterprise_low_total ?? 0);
      }
    } catch { /* ignore */ }
    finally { setEntLoading(false); }
  }, []);

  const fetchEntCampaigns = useCallback(async () => {
    setEntCampaignsLoading(true);
    try { const r = await fetch(`${API_BASE}/enterprise/campaigns`); const d = await r.json(); setEntCampaigns(d.campaigns || []); } catch {}
    finally { setEntCampaignsLoading(false); }
  }, []);

  async function handleResendEnt(c: any) {
    if (!confirm(`Resend "${c.template_name}" to ${c.segment}?`)) return;
    try {
      await fetch(`${API_BASE}/enterprise/campaigns/launch`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ segment: c.segment, template_id: c.template_id, name: `${c.template_name} — Resend` }) });
      setTimeout(fetchEntCampaigns, 800);
    } catch {}
  }

  useEffect(() => {
    if (adminSection === "enterprise") { fetchEnterpriseLeads(); fetchEntCampaigns(); }
  }, [adminSection, fetchEnterpriseLeads, fetchEntCampaigns]);

  useEffect(() => {
    if (adminSection !== "enterprise") return;
    const hasSending = entCampaigns.some((c: any) => c.status === "sending");
    if (!hasSending) return;
    const iv = setInterval(fetchEntCampaigns, 4000);
    return () => clearInterval(iv);
  }, [adminSection, entCampaigns, fetchEntCampaigns]);

  async function handleBlast(segment: "enterprise_high" | "enterprise_low") {
    const setBlasting = segment === "enterprise_high" ? setBlastingHigh : setBlastingLow;
    const setResult = segment === "enterprise_high" ? setBlastResultHigh : setBlastResultLow;
    setBlasting(true);
    setResult(null);
    try {
      const res = await fetch(`${API_BASE}/enterprise/campaigns/launch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ segment }),
      });
      const d = await res.json();
      if (res.ok && d.success) {
        setResult(`Campaign launched — ${d.recipientCount} recipients · template: "${d.template}"`);
      } else {
        setResult(`Error: ${d.error || "Unknown error"}`);
      }
    } catch {
      setResult("Network error — try again");
    } finally {
      setBlasting(false);
    }
  }

  // Auto-restore the server-issued Founder Console session. Data providers
  // (for example, a payment provider) may be temporarily unavailable, but
  // that must not discard an otherwise valid signed admin session on reload.
  useEffect(() => {
    if (!token || loggedIn) return;
    setLoggedIn(true);
    fetchData(token);
  }, [token, loggedIn, fetchData]);

  useEffect(() => {
    if (!token || !loggedIn) return;
    const interval = setInterval(() => fetchData(token, true), 10000);
    return () => clearInterval(interval);
  }, [token, loggedIn, fetchData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    try {
      const res = await fetch(`${API_BASE}/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (res.ok && data.token) {
        localStorage.setItem("p2p_admin_token", data.token);
        setToken(data.token);
        setLoggedIn(true);
        fetchData(data.token);
      } else {
        setLoginError(data.error || "Invalid credentials");
      }
    } catch {
      setLoginError("Could not connect. Please try again.");
    }
  };

  // ── LOGIN PAGE STATE ───────────────────────────────────────────────────────
  const [loginRole, setLoginRole] = useState<"trainer" | "admin" | "enterprise" | "gymowner">("trainer");
  const [showPassword, setShowPassword] = useState(false);
  const isReturning = typeof window !== "undefined" && !!localStorage.getItem("p2p_visited");

  // ── PT REGISTRATION STATE ──────────────────────────────────────────────────
  const [ptRegView, setPtRegView] = useState(false);
  const [ptRegLoading, setPtRegLoading] = useState(false);
  const [ptRegError, setPtRegError] = useState("");
  const [ptRegSuccess, setPtRegSuccess] = useState<{ username: string } | null>(null);
  const [regFirstName, setRegFirstName] = useState("");
  const [regLastName, setRegLastName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regMobilePlatform, setRegMobilePlatform] = useState("");
  const [regMobileAppInfo, setRegMobileAppInfo] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");

  const handlePtRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regPassword !== regConfirmPassword) { setPtRegError("Passwords do not match"); return; }
    if (regPassword.length < 8) { setPtRegError("Password must be at least 8 characters"); return; }
    setPtRegLoading(true); setPtRegError("");
    try {
      const res = await fetch(`${API_BASE}/pt/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: regFirstName, lastName: regLastName,
          email: regEmail, phone: regPhone,
          mobilePlatform: regMobilePlatform, mobileAppInfo: regMobileAppInfo,
          password: regPassword,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPtRegSuccess({ username: data.username });
      } else {
        setPtRegError(data.error || "Registration failed");
      }
    } catch {
      setPtRegError("Could not connect. Please try again.");
    } finally {
      setPtRegLoading(false);
    }
  };

  // ── LOGIN PAGE ─────────────────────────────────────────────────────────────
  if (!loggedIn && !ptLoggedIn) {
    const gridStyle: React.CSSProperties = {
      backgroundImage: `
        linear-gradient(rgba(255,107,0,0.06) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255,107,0,0.06) 1px, transparent 1px)
      `,
      backgroundSize: "40px 40px",
    };

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoginError("");

      // ── Gym Owner: validate gym owner accounts then deep-link into portal ──
      if (loginRole === "gymowner") {
        try {
          const gymAccounts: Array<{ username: string; password: string; gymName: string }> =
            JSON.parse(localStorage.getItem("p2p_gym_owner_accounts") || "[]");
          const match = gymAccounts.find(
            a => a.username.toLowerCase() === username.trim().toLowerCase() && a.password === password
          );
          if (match) {
            const gymUser = { id: `gym_${match.username}`, name: match.gymName || match.username, role: "gymowner", roleLabel: "Gym Owner", gymName: match.gymName, email: "" };
            localStorage.setItem("p2p_user", JSON.stringify(gymUser));
            localStorage.setItem("p2p_visited", "1");
            window.location.href = "/p2p-portal";
          } else {
            setLoginError("No gym owner account found. Purchase the $77 demo to get access.");
          }
        } catch { setLoginError("Could not load gym accounts."); }
        return;
      }

      // ── Enterprise: validate locally then deep-link into the portal ──
      if (loginRole === "enterprise") {
        setLoginError("Founder accounts must sign in from the Admin tab.");
        return;
      }

      if (loginRole === "trainer") {
        if (username.trim() === PT_USER && password === PT_PASS) {
          localStorage.setItem("p2p_visited", "1");
          setPtLoggedIn(true);
        } else {
          setLoginError("Invalid trainer credentials");
        }
        return;
      }
      try {
        const res = await fetch(`${API_BASE}/admin/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: username.trim(), password }),
        });
        const data = await res.json();
        if (res.ok && data.token) {
          localStorage.setItem("p2p_visited", "1");
          setToken(data.token);
          setLoggedIn(true);
          fetchData(data.token);
        } else {
          setLoginError(data.error || "Invalid credentials");
        }
      } catch {
        setLoginError("Could not connect. Please try again.");
      }
    };

    // Theme tokens — light by default, dark when toggled
    const pageBg    = isDark ? "bg-[#0A0A0A]"      : "bg-gray-50";
    const cardBg    = isDark ? "bg-[#111111]"       : "bg-white";
    const cardBorder= isDark ? "border-white/[0.08]": "border-gray-200";
    const tabBarBg  = isDark ? "bg-[#111111]"       : "bg-gray-100";
    const tabInact  = isDark ? "text-white/40 hover:text-white/60" : "text-gray-400 hover:text-gray-700";
    const subTabInact = isDark ? "text-white/30 hover:text-white/50" : "text-gray-400 hover:text-gray-600";
    const labelCls  = isDark ? "text-white/40"      : "text-gray-400";
    const inputBg   = isDark ? "bg-[#1a1a1a] border-white/[0.08] text-white placeholder:text-white/20 hover:border-white/[0.15] focus:border-[#FF6B00]/50 focus:ring-2 focus:ring-[#FF6B00]/[0.12]"
                             : "bg-white border-gray-200 text-gray-900 placeholder:text-gray-400 hover:border-gray-300 focus:border-[#FF6B00] focus:ring-2 focus:ring-[#FF6B00]/[0.12]";
    const eyeCls    = isDark ? "text-white/30 hover:text-white/60" : "text-gray-400 hover:text-gray-600";
    const forgotCls = isDark ? "text-white/30 hover:text-[#FF6B00]" : "text-gray-400 hover:text-[#FF6B00]";
    const footerCls = isDark ? "text-white/20"      : "text-gray-300";
    const subTitleCls = isDark ? "text-white/40"    : "text-gray-400";
    const gridOpacity = isDark ? "0.06"             : "0.08";

    const gridStyleThemed: React.CSSProperties = {
      backgroundImage: `
        linear-gradient(rgba(255,107,0,${gridOpacity}) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255,107,0,${gridOpacity}) 1px, transparent 1px)
      `,
      backgroundSize: "40px 40px",
    };

    return (
      <div className={`min-h-screen ${pageBg} flex flex-col relative overflow-hidden transition-colors`}>
        {/* Grid background */}
        <div className="absolute inset-0 pointer-events-none" style={gridStyleThemed} />
        {/* Ambient orange glow */}
        <div className="absolute top-[-15%] left-[-10%] w-[500px] h-[500px] bg-[#FF6B00] opacity-[0.06] blur-[160px] rounded-full pointer-events-none" />
        <div className="absolute bottom-[-20%] right-[-5%] w-[400px] h-[400px] bg-[#FF6B00] opacity-[0.04] blur-[120px] rounded-full pointer-events-none" />

        <div className="flex-1 flex items-center justify-center px-4 py-16">
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="w-full max-w-sm"
          >
            {/* Logo */}
            <div className="flex flex-col items-center mb-8">
              <div className="relative mb-4">
                <div className="absolute inset-0 rounded-full bg-[#FF6B00] blur-xl opacity-30 scale-110" />
                <img
                  src={logoSrc}
                  alt="P2P FitTech AI"
                  className="relative w-16 h-16 rounded-full object-cover ring-2 ring-[#FF6B00]/50 shadow-lg shadow-[#FF6B00]/20"
                />
              </div>
              <p className="text-[#FF6B00] text-xs font-bold tracking-[0.25em] uppercase">P2P FitTech AI</p>

              {/* Welcome back */}
              <AnimatePresence>
                {isReturning && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="mt-4 px-4 py-2 rounded-full bg-[#FF6B00]/10 border border-[#FF6B00]/25 flex items-center gap-2"
                  >
                    <span className="text-lg">👋</span>
                    <span className="text-[#FF6B00] text-xs font-semibold">Welcome back! Good to see you again.</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Registration form overlay */}
            {ptRegView && (
              <motion.div key="reg" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                <button type="button" onClick={() => { setPtRegView(false); setPtRegSuccess(null); setPtRegError(""); }}
                  className={`flex items-center gap-1.5 text-xs mb-4 ${labelCls} hover:text-[#FF6B00] transition`}>
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to sign in
                </button>

                {ptRegSuccess ? (
                  <div className={`${cardBg} border ${cardBorder} rounded-2xl p-6 shadow-xl text-center space-y-4`}>
                    <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center mx-auto">
                      <CheckCircle className="w-8 h-8 text-green-500" />
                    </div>
                    <h3 className={`font-black text-lg ${isDark ? "text-white" : "text-gray-900"}`}>You're in the system!</h3>
                    <p className={`text-sm ${labelCls}`}>Your account has been created and you're now embedded in P2P FitTech AI as a certified trainer.</p>
                    <div className={`rounded-xl p-4 border ${cardBorder} ${isDark ? "bg-[#1a1a1a]" : "bg-gray-50"} text-left`}>
                      <p className={`text-[10px] font-bold tracking-widest uppercase mb-1 ${labelCls}`}>Your Login Username</p>
                      <p className={`font-black text-[#FF6B00] text-lg`}>{ptRegSuccess.username}</p>
                    </div>
                    <button type="button" onClick={() => { setPtRegView(false); setPtRegSuccess(null); }}
                      className="w-full py-3 rounded-full bg-[#FF6B00] text-white font-black text-xs tracking-widest uppercase hover:bg-[#FF7A10] transition">
                      Sign In Now →
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handlePtRegister}>
                    <div className={`${cardBg} border ${cardBorder} rounded-2xl p-6 shadow-xl space-y-4`}>
                      <div className="flex justify-center mb-2">
                        <span className="px-4 py-1.5 rounded-full border border-[#FF6B00]/40 text-[#FF6B00] text-[10px] font-bold tracking-[0.2em] uppercase flex items-center gap-1.5">
                          <UserPlus className="w-3 h-3" /> Join as Personal Trainer
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className={`text-[10px] font-bold tracking-widest uppercase mb-1.5 ${labelCls}`}>First Name *</p>
                          <input required value={regFirstName} onChange={e => setRegFirstName(e.target.value)}
                            placeholder="First name" className={`w-full h-[58px] border rounded-xl px-3 text-[15px] font-medium outline-none transition-all duration-200 ${inputBg}`} />
                        </div>
                        <div>
                          <p className={`text-[10px] font-bold tracking-widest uppercase mb-1.5 ${labelCls}`}>Last Name *</p>
                          <input required value={regLastName} onChange={e => setRegLastName(e.target.value)}
                            placeholder="Last name" className={`w-full h-[58px] border rounded-xl px-3 text-[15px] font-medium outline-none transition-all duration-200 ${inputBg}`} />
                        </div>
                      </div>
                      <div>
                        <p className={`text-[10px] font-bold tracking-widest uppercase mb-1.5 ${labelCls}`}>Email *</p>
                        <div className="relative">
                          <Mail className={`absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 ${labelCls}`} />
                          <input required type="email" value={regEmail} onChange={e => setRegEmail(e.target.value)}
                            placeholder="redacted-0a64bde19a89@example.invalid" className={`w-full h-[58px] border rounded-xl pl-9 pr-4 text-[15px] font-medium outline-none transition-all duration-200 ${inputBg}`} />
                        </div>
                      </div>
                      <div>
                        <p className={`text-[10px] font-bold tracking-widest uppercase mb-1.5 ${labelCls}`}>Phone</p>
                        <div className="relative">
                          <Phone className={`absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 ${labelCls}`} />
                          <input value={regPhone} onChange={e => setRegPhone(e.target.value)}
                            placeholder="000-375-4534" className={`w-full h-[58px] border rounded-xl pl-9 pr-4 text-[15px] font-medium outline-none transition-all duration-200 ${inputBg}`} />
                        </div>
                      </div>
                      <div>
                        <p className={`text-[10px] font-bold tracking-widest uppercase mb-1.5 ${labelCls}`}>Mobile Platform</p>
                        <select value={regMobilePlatform} onChange={e => setRegMobilePlatform(e.target.value)}
                          className={`w-full h-[58px] border rounded-xl px-4 text-[15px] font-medium outline-none transition-all duration-200 ${inputBg}`}>
                          <option value="">Select platform…</option>
                          <option value="iOS">iOS</option>
                          <option value="Android">Android</option>
                          <option value="Both">Both iOS & Android</option>
                        </select>
                      </div>
                      <div>
                        <p className={`text-[10px] font-bold tracking-widest uppercase mb-1.5 ${labelCls}`}>Mobile App Info</p>
                        <div className="relative">
                          <Smartphone className={`absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 ${labelCls}`} />
                          <input value={regMobileAppInfo} onChange={e => setRegMobileAppInfo(e.target.value)}
                            placeholder="Device model, OS version…" className={`w-full h-[58px] border rounded-xl pl-9 pr-4 text-[15px] font-medium outline-none transition-all duration-200 ${inputBg}`} />
                        </div>
                      </div>
                      <div>
                        <p className={`text-[10px] font-bold tracking-widest uppercase mb-1.5 ${labelCls}`}>Password *</p>
                        <div className="relative">
                          <Lock className={`absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 ${labelCls}`} />
                          <input required type={showPassword ? "text" : "password"} value={regPassword} onChange={e => setRegPassword(e.target.value)}
                            placeholder="Min. 8 characters" className={`w-full h-[58px] border rounded-xl pl-9 pr-10 text-[15px] font-medium outline-none transition-all duration-200 ${inputBg}`} />
                          <button type="button" onClick={() => setShowPassword(!showPassword)} className={`absolute right-3 top-1/2 -translate-y-1/2 transition ${eyeCls}`}><Eye className="w-4 h-4" /></button>
                        </div>
                      </div>
                      <div>
                        <p className={`text-[10px] font-bold tracking-widest uppercase mb-1.5 ${labelCls}`}>Confirm Password *</p>
                        <div className="relative">
                          <Lock className={`absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 ${labelCls}`} />
                          <input required type="password" value={regConfirmPassword} onChange={e => setRegConfirmPassword(e.target.value)}
                            placeholder="Re-enter password" className={`w-full h-[58px] border rounded-xl pl-9 pr-4 text-[15px] font-medium outline-none transition-all duration-200 ${inputBg}`} />
                        </div>
                      </div>
                      {ptRegError && (
                        <p className="text-red-500 text-xs flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5" /> {ptRegError}</p>
                      )}
                      <button type="submit" disabled={ptRegLoading}
                        className="w-full py-4 rounded-full bg-[#FF6B00] hover:bg-[#FF7A10] disabled:opacity-60 text-white font-black text-xs tracking-[0.2em] uppercase transition-all shadow-lg shadow-[#FF6B00]/25 flex items-center justify-center gap-2">
                        {ptRegLoading ? "Creating account…" : <><UserPlus className="w-4 h-4" /> Create My Trainer Account</>}
                      </button>
                    </div>
                  </form>
                )}
              </motion.div>
            )}

            {/* 2×2 Role tab grid */}
            {!ptRegView && (
              <div className={`grid grid-cols-2 rounded-xl overflow-hidden border ${cardBorder} mb-5 ${tabBarBg}`}>
                {([
                  { role: "trainer",    label: "TRAINER",    icon: "💪" },
                  { role: "admin",      label: "ADMIN",      icon: "🔒" },
                  { role: "enterprise", label: "ENTERPRISE", icon: "🏢" },
                  { role: "gymowner",   label: "GYM OWNER",  icon: "🏋️" },
                ] as const).map(({ role, label, icon }, i) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => { setLoginRole(role as any); setLoginError(""); }}
                    className={`py-3 text-[10px] font-black tracking-widest uppercase flex items-center justify-center gap-1.5 transition-all
                      ${i === 0 ? "" : i === 1 ? "border-l border-inherit" : i === 2 ? "border-t border-inherit" : "border-t border-l border-inherit"}
                      ${loginRole === role ? "bg-[#FF6B00] text-white shadow-inner" : tabInact}`}
                  >
                    {icon} {label}
                  </button>
                ))}
              </div>
            )}

            {/* Unified login form */}
            {!ptRegView && (() => {
              const roleMap: Record<string, { subtitle: string; placeholder: string; btnText: string; link?: boolean }> = {
                trainer:    { subtitle: "Personal Trainer Login",  placeholder: "Trainer username",    btnText: "Sign In to My Dashboard", link: true },
                admin:      { subtitle: "Founder / Admin Login",   placeholder: "Admin username",       btnText: "Access Admin Dashboard" },
                enterprise: { subtitle: "Enterprise Portal Login", placeholder: "Enterprise username",  btnText: "Open Enterprise Dashboard" },
                gymowner:   { subtitle: "Gym Owner Login",         placeholder: "Gym owner username",   btnText: "Enter Gym Owner Portal" },
              };
              const rm = roleMap[loginRole] ?? roleMap.trainer;
              return (
                <motion.form
                  key={loginRole}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  onSubmit={handleSubmit}
                  className={`${cardBg} border ${cardBorder} rounded-2xl p-6 shadow-xl shadow-black/5`}
                >
                  <div className="flex justify-center mb-5">
                    <span className="px-4 py-1.5 rounded-full border border-[#FF6B00]/40 text-[#FF6B00] text-[10px] font-bold tracking-[0.2em] uppercase">
                      {rm.subtitle}
                    </span>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <p className={`${labelCls} text-[10px] font-bold tracking-widest uppercase mb-2`}>Username</p>
                      <div className="relative">
                        <User className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${labelCls}`} />
                        <input type="text" placeholder={rm.placeholder} value={username} autoComplete="username"
                          onChange={e => setUsername(e.target.value)} required
                          className={`w-full h-[58px] border rounded-xl pl-10 pr-4 text-[15px] font-medium outline-none transition-all duration-200 ${inputBg}`} />
                      </div>
                    </div>
                    <div>
                      <p className={`${labelCls} text-[10px] font-bold tracking-widest uppercase mb-2`}>Password</p>
                      <div className="relative">
                        <Lock className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${labelCls}`} />
                        <input type={showPassword ? "text" : "password"} placeholder="Enter password"
                          value={password} autoComplete="current-password"
                          onChange={e => setPassword(e.target.value)} required
                          className={`w-full h-[58px] border rounded-xl pl-10 pr-10 text-[15px] font-medium outline-none transition-all duration-200 ${inputBg}`} />
                        <button type="button" onClick={() => setShowPassword(!showPassword)}
                          className={`absolute right-3 top-1/2 -translate-y-1/2 transition ${eyeCls}`}>
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                      {loginRole === "trainer" && (
                        <p className={`text-right mt-2 text-xs cursor-pointer transition ${forgotCls}`}>Forgot password?</p>
                      )}
                    </div>
                    <AnimatePresence>
                      {loginError && (
                        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-500 text-xs flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5" /> {loginError}
                        </motion.p>
                      )}
                    </AnimatePresence>
                    <button type="submit"
                      className="w-full py-4 rounded-full bg-[#FF6B00] hover:bg-[#FF7A10] text-white font-black text-xs tracking-[0.2em] uppercase transition-all shadow-lg shadow-[#FF6B00]/25 mt-2 flex items-center justify-center gap-2 active:scale-[0.98]">
                      {rm.btnText} <ArrowRight className="w-4 h-4" />
                    </button>
                    {rm.link && (
                      <p className={`text-center text-xs mt-2 ${labelCls}`}>
                        Not a trainer? <span className="text-[#FF6B00] cursor-pointer hover:underline" onClick={() => { setPtRegView(true); setPtRegError(""); setPtRegSuccess(null); }}>Apply to join →</span>
                      </p>
                    )}
                  </div>
                </motion.form>
              );
            })()}

            <p className={`text-center text-[10px] tracking-widest uppercase mt-6 ${footerCls}`}>
              Restricted access · Authorized personnel only
            </p>
          </motion.div>
        </div>
      </div>
    );
  }

  // ── PERSONAL TRAINER DASHBOARD ─────────────────────────────────────────────
  if (ptLoggedIn) {
    const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

    const clients = [
      { name: "Marcus D.",   plan: "Hypertrophy",  lastSession: "Today",      progress: 78, status: "active",   sessions: 24, goal: "Build muscle mass",      pay: "paying",  rate: 280, overdueWeeks: 0 },
      { name: "Elena R.",    plan: "Endurance",    lastSession: "Today",      progress: 91, status: "active",   sessions: 31, goal: "Marathon prep",           pay: "paying",  rate: 320, overdueWeeks: 0 },
      { name: "Sarah K.",    plan: "Weight Loss",  lastSession: "Yesterday",  progress: 62, status: "active",   sessions: 18, goal: "Lose 20 lbs",             pay: "overdue", rate: 240, overdueWeeks: 3 },
      { name: "James B.",    plan: "Knee Rehab",   lastSession: "2 days ago", progress: 45, status: "active",   sessions: 12, goal: "Post ACL recovery",       pay: "paying",  rate: 180, overdueWeeks: 0 },
      { name: "Yolanda C.",  plan: "Elderly Fit",  lastSession: "Yesterday",  progress: 70, status: "active",   sessions: 20, goal: "Strength & balance",      pay: "paying",  rate: 200, overdueWeeks: 0 },
      { name: "Derek M.",    plan: "Powerlifting", lastSession: "3 days ago", progress: 33, status: "check-in", sessions: 9,  goal: "Compete at 220 lbs",      pay: "overdue", rate: 260, overdueWeeks: 5 },
      { name: "Priya S.",    plan: "HIIT Circuit", lastSession: "Today",      progress: 55, status: "active",   sessions: 15, goal: "Cardiovascular fitness",  pay: "paying",  rate: 240, overdueWeeks: 0 },
      { name: "Leon T.",     plan: "Strength",     lastSession: "4 days ago", progress: 20, status: "new",      sessions: 3,  goal: "General fitness",          pay: "paying",  rate: 160, overdueWeeks: 0 },
    ];

    const totalMonthlyRate = clients.reduce((s, c) => s + (c.pay === "paying" ? c.rate : 0), 0);
    const overdueAmount = clients.filter(c => c.pay === "overdue").reduce((s, c) => s + c.rate, 0);
    const totalEarned = 14200; // cumulative

    const schedule = [
      { time: "7:00 AM",  client: "Marcus D.",  type: "Upper Body Strength", status: "done" },
      { time: "9:00 AM",  client: "Elena R.",   type: "Cardio & Core",       status: "done" },
      { time: "11:00 AM", client: "Sarah K.",   type: "HIIT Circuit",        status: "upcoming" },
      { time: "1:00 PM",  client: "Priya S.",   type: "Functional Training", status: "upcoming" },
      { time: "3:00 PM",  client: "James B.",   type: "Knee Rehab Protocol", status: "upcoming" },
      { time: "5:00 PM",  client: "—",          type: "Open Slot",           status: "open" },
      { time: "6:30 PM",  client: "Derek M.",   type: "Powerlifting Session",status: "upcoming" },
    ];

    const weekWorkouts = [
      { day: "Mon", done: 6 }, { day: "Tue", done: 5 }, { day: "Wed", done: 7 },
      { day: "Thu", done: 4 }, { day: "Fri", done: 6 }, { day: "Sat", done: 3 }, { day: "Sun", done: 0 },
    ];

    const statCards = [
      { label: "Active Clients", value: "8", icon: "👥", sub: "+2 this month", color: "#FF6B00" },
      { label: "Sessions Today", value: "6", icon: "📅", sub: "2 completed · 4 ahead", color: "#3B82F6" },
      { label: "Avg Rating", value: "4.9★", icon: "⭐", sub: "Based on 134 sessions", color: "#F59E0B" },
      { label: "This Week", value: "31", icon: "🏋️", sub: "Workouts logged", color: "#10B981" },
    ];

    return (
      <div className="min-h-screen bg-gray-50">
        {/* Top nav */}
        <div className="bg-white border-b border-gray-100 px-6 py-3 flex items-center justify-between sticky top-0 z-40 shadow-sm">
          <div className="flex items-center gap-3">
            <img src="/p2p-website/images/p2p-logo.jpeg" alt="" className="w-9 h-9 rounded-full object-cover ring-2 ring-[#FF6B00]/40" />
            <div>
              <p className="font-black text-gray-900 text-sm leading-none">P2P FitTech AI</p>
              <p className="text-[11px] text-[#FF6B00] font-semibold">Personal Trainer Dashboard</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-gray-900">Maxime Castel</p>
              <p className="text-[11px] text-gray-400">Head Trainer · P2P FitTech™</p>
            </div>
            <div className="w-9 h-9 rounded-full bg-[#FF6B00] flex items-center justify-center text-white font-black text-sm">M</div>
            <button
              onClick={() => { setPtLoggedIn(false); setUsername(""); setPassword(""); }}
              className="p-2 rounded-xl text-gray-400 hover:text-red-500 hover:bg-red-50 transition"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="page-container py-6 space-y-6">
          {/* Welcome bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-black text-gray-900">Good morning, Maxime 👋</h1>
              <p className="text-sm text-gray-400 mt-0.5">{today} · 4 sessions ahead today</p>
            </div>
            <div className="flex gap-2">
              <button className="px-4 py-2 rounded-xl bg-[#FF6B00] text-white text-xs font-bold hover:bg-[#FF7A10] transition shadow-sm">
                + Add Client
              </button>
              <button className="px-4 py-2 rounded-xl bg-white border border-gray-200 text-gray-600 text-xs font-bold hover:bg-gray-50 transition shadow-sm">
                Log Session
              </button>
            </div>
          </div>

          {/* Stat cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {statCards.map((s) => (
              <div key={s.label} className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-2xl">{s.icon}</span>
                  <span className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: s.color + "15" }}>
                    <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                  </span>
                </div>
                <p className="text-2xl font-black text-gray-900">{s.value}</p>
                <p className="text-[11px] font-semibold text-gray-400 mt-0.5 uppercase tracking-wide">{s.label}</p>
                <p className="text-[10px] text-gray-300 mt-1">{s.sub}</p>
              </div>
            ))}
          </div>

          {/* ══ BALANCE MODULE ════════════════════════════════════════════════ */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-50 flex items-center justify-between">
              <div>
                <h2 className="font-black text-gray-900 text-sm flex items-center gap-2"><Wallet className="w-4 h-4 text-[#FF6B00]" /> Balance & Payments</h2>
                <p className="text-[11px] text-gray-400 mt-0.5">Track earnings and outstanding client payments</p>
              </div>
            </div>
            <div className="p-6">
              {/* Balance stat row */}
              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-[#FF6B00]/5 rounded-2xl p-4 border border-[#FF6B00]/10">
                  <p className="text-[10px] text-[#FF6B00] font-bold tracking-widest uppercase mb-1">Total Earned</p>
                  <p className="text-2xl font-black text-gray-900">${totalEarned.toLocaleString()}</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">All time</p>
                </div>
                <div className="bg-green-50 rounded-2xl p-4 border border-green-100">
                  <p className="text-[10px] text-green-600 font-bold tracking-widest uppercase mb-1">Active / Month</p>
                  <p className="text-2xl font-black text-gray-900">${totalMonthlyRate.toLocaleString()}</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">{clients.filter(c => c.pay === "paying").length} paying clients</p>
                </div>
                <div className={`rounded-2xl p-4 border ${overdueAmount > 0 ? "bg-red-50 border-red-100" : "bg-gray-50 border-gray-100"}`}>
                  <p className={`text-[10px] font-bold tracking-widest uppercase mb-1 ${overdueAmount > 0 ? "text-red-500" : "text-gray-400"}`}>Outstanding</p>
                  <p className={`text-2xl font-black ${overdueAmount > 0 ? "text-red-600" : "text-gray-900"}`}>${overdueAmount.toLocaleString()}</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">{clients.filter(c => c.pay === "overdue").length} overdue client{clients.filter(c => c.pay === "overdue").length !== 1 ? "s" : ""}</p>
                </div>
              </div>

              {/* Overdue / Stop-session alerts */}
              {clients.filter(c => c.pay === "overdue").length > 0 && (
                <div className="space-y-2">
                  <p className="text-[10px] font-bold tracking-widest uppercase text-red-400 flex items-center gap-1.5 mb-3">
                    <XCircle className="w-3.5 h-3.5" /> Action required — stop sessions for overdue clients
                  </p>
                  {clients.filter(c => c.pay === "overdue").map(c => (
                    <div key={c.name} className="flex items-center justify-between bg-red-50 border border-red-100 rounded-xl px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-500 font-black text-sm">{c.name[0]}</div>
                        <div>
                          <p className="font-bold text-gray-900 text-sm">{c.name}</p>
                          <p className="text-[11px] text-gray-400">{c.plan} · <span className="text-red-500 font-semibold">{c.overdueWeeks} week{c.overdueWeeks !== 1 ? "s" : ""} overdue</span></p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-black text-red-600">${c.rate}/mo</p>
                        <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-red-100 text-red-600 uppercase tracking-wider">Stop Sessions</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Client Roster */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-50 flex items-center justify-between">
                <div>
                  <h2 className="font-black text-gray-900 text-sm">Client Roster</h2>
                  <p className="text-[11px] text-gray-400">8 active clients</p>
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-300" />
                  <input placeholder="Search clients…" className="pl-8 pr-3 py-2 text-xs border border-gray-100 rounded-xl bg-gray-50 outline-none focus:border-[#FF6B00]/40 w-36" />
                </div>
              </div>
              <div className="divide-y divide-gray-50">
                {clients.map((c) => (
                  <div key={c.name} className={`px-5 py-3.5 flex items-center gap-4 transition cursor-pointer ${c.pay === "overdue" ? "bg-red-50/50 hover:bg-red-50" : "hover:bg-gray-50/60"}`}>
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center text-white font-black text-sm flex-shrink-0 ${c.pay === "overdue" ? "bg-red-400" : "bg-gradient-to-br from-[#FF6B00] to-[#FF9A00]"}`}>
                      {c.name[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-bold text-gray-900 text-sm truncate">{c.name}</p>
                        <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider flex-shrink-0 ${
                          c.status === "active" ? "bg-green-50 text-green-600" :
                          c.status === "check-in" ? "bg-amber-50 text-amber-600" :
                          "bg-blue-50 text-blue-600"
                        }`}>{c.status === "check-in" ? "Needs Check-in" : c.status}</span>
                        {c.pay === "overdue" ? (
                          <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-red-100 text-red-600 uppercase tracking-wider flex-shrink-0">⛔ Overdue {c.overdueWeeks}wk</span>
                        ) : (
                          <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-green-100 text-green-600 uppercase tracking-wider flex-shrink-0">✓ Paid</span>
                        )}
                      </div>
                      <p className="text-[11px] text-gray-400 truncate">{c.plan} · {c.goal}</p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all ${c.pay === "overdue" ? "bg-red-400" : "bg-[#FF6B00]"}`} style={{ width: `${c.progress}%` }} />
                        </div>
                        <span className="text-[10px] text-gray-400 font-semibold flex-shrink-0">{c.progress}%</span>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0 hidden sm:block">
                      <p className={`text-sm font-bold ${c.pay === "overdue" ? "text-red-500" : "text-gray-700"}`}>${c.rate}/mo</p>
                      <p className="text-[10px] text-gray-400">{c.lastSession}</p>
                      <p className="text-[10px] text-gray-300">{c.sessions} sessions</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Today's Schedule */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-50">
                <h2 className="font-black text-gray-900 text-sm">Today's Schedule</h2>
                <p className="text-[11px] text-gray-400">7 slots · 2 completed</p>
              </div>
              <div className="px-5 py-3 space-y-2.5">
                {schedule.map((s) => (
                  <div key={s.time} className={`flex items-start gap-3 p-3 rounded-xl transition ${
                    s.status === "done" ? "bg-green-50/60" :
                    s.status === "open" ? "bg-gray-50" : "bg-[#FF6B00]/5"
                  }`}>
                    <div className="flex-shrink-0 mt-0.5">
                      {s.status === "done" ? (
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      ) : s.status === "open" ? (
                        <Clock className="w-4 h-4 text-gray-300" />
                      ) : (
                        <Clock className="w-4 h-4 text-[#FF6B00]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">{s.time}</p>
                      <p className={`text-xs font-bold truncate ${s.status === "open" ? "text-gray-300" : "text-gray-800"}`}>
                        {s.client}
                      </p>
                      <p className={`text-[10px] truncate ${s.status === "done" ? "text-green-500" : s.status === "open" ? "text-gray-300" : "text-gray-400"}`}>
                        {s.type}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Weekly workout chart + Employee roster */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Weekly sessions chart */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <h2 className="font-black text-gray-900 text-sm mb-1">Weekly Sessions</h2>
              <p className="text-[11px] text-gray-400 mb-4">Sessions logged per day this week</p>
              <ResponsiveContainer width="100%" height={140}>
                <BarChart data={weekWorkouts} barSize={28}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: "#fff", border: "1px solid #f0f0f0", borderRadius: 10, fontSize: 11 }}
                    cursor={{ fill: "#FF6B0010" }}
                  />
                  <Bar dataKey="done" fill="#FF6B00" radius={[6, 6, 0, 0]} name="Sessions" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Team / Employee roster */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-50 flex items-center justify-between">
                <div>
                  <h2 className="font-black text-gray-900 text-sm">Team Roster</h2>
                  <p className="text-[11px] text-gray-400">Staff & contractors</p>
                </div>
                <button className="text-[10px] font-bold text-[#FF6B00] hover:underline">+ Add staff</button>
              </div>
              <div className="divide-y divide-gray-50">
                {[
                  { name: "Maxime Castel",   role: "Head Trainer · Founder", status: "online",   type: "W2",   specialty: "Strength & Rehab" },
                  { name: "Jordan Reeves",   role: "Senior Trainer",          status: "online",   type: "1099", specialty: "HIIT & Endurance" },
                  { name: "Aisha Okafor",    role: "Rehab Specialist",        status: "away",     type: "1099", specialty: "Physical Therapy" },
                  { name: "Tyler Nguyen",    role: "Nutrition Coach",         status: "offline",  type: "1099", specialty: "Sports Nutrition" },
                  { name: "Camille Dubois",  role: "Yoga & Mobility",         status: "online",   type: "1099", specialty: "Mobility & Mindset" },
                ].map((emp) => (
                  <div key={emp.name} className="px-5 py-3 flex items-center gap-3">
                    <div className="relative flex-shrink-0">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-gray-200 to-gray-300 flex items-center justify-center font-black text-gray-600 text-sm">
                        {emp.name[0]}
                      </div>
                      <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
                        emp.status === "online" ? "bg-green-400" :
                        emp.status === "away" ? "bg-amber-400" : "bg-gray-300"
                      }`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-gray-900 truncate">{emp.name}</p>
                      <p className="text-[10px] text-gray-400 truncate">{emp.role}</p>
                      <p className="text-[10px] text-gray-300 truncate">{emp.specialty}</p>
                    </div>
                    <span className={`text-[9px] font-black px-2 py-1 rounded-full uppercase ${
                      emp.type === "W2" ? "bg-[#FF6B00]/10 text-[#FF6B00]" : "bg-gray-100 text-gray-400"
                    }`}>{emp.type}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <p className="text-center text-[10px] text-gray-300 uppercase tracking-widest pb-4">
            P2P FitTech™ · Trainer Portal · All sessions encrypted
          </p>
        </div>
      </div>
    );
  }

  // ── COMPUTED METRICS ───────────────────────────────────────────────────────
  const totalRevCents = cloverRevenue?.total_revenue_cents ?? 0;
  const cloverNetCents = cloverRevenue?.clover.net_cents ?? 0;
  const cloverGrossCents = cloverRevenue?.clover.gross_cents ?? 0;
  const historicalRevenueCents = cloverRevenue?.historical_pre_clover.gross_cents ?? 0;
  const revenueReady = Boolean(cloverRevenue);
  const oneMonthRevCents = waitlistStats?.one_month_revenue_cents ?? 0;
  const earlyRevCents = waitlistStats?.early_access_revenue_cents ?? 0;
  const twoYrRevCents = waitlistStats?.two_year_revenue_cents ?? 0;
  const paidOneMonth = waitlistStats?.paid_one_month ?? 0;
  const paidEarly = waitlistStats?.paid_early_access ?? 0;
  const paidTwoYr = waitlistStats?.paid_two_year ?? 0;
  const currentCustomerCount = cloverRevenue?.current_customer_count ?? p2pSubscribers.length;
  const liveRevenueChartData = (() => {
    if (!cloverRevenue) return [];

    const liveCharges = cloverRevenue.clover.recent_charges
      .filter((charge) => charge.status === "paid" || charge.status === "partially_refunded" || charge.status === "refunded")
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
    const visibleNetCents = liveCharges.reduce((total, charge) => total + charge.net_cents, 0);
    const chartData: { month: string; revenue: number }[] = [{
      month: "Starting total",
      revenue: Math.max(0, totalRevCents - visibleNetCents) / 100,
    }];
    let runningTotalCents = chartData[0].revenue * 100;

    for (const charge of liveCharges) {
      runningTotalCents += charge.net_cents;
      chartData.push({
        month: new Date(charge.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        revenue: runningTotalCents / 100,
      });
    }

    if (chartData.at(-1)?.revenue !== totalRevCents / 100) {
      chartData.push({ month: "Current", revenue: totalRevCents / 100 });
    } else if (chartData.length === 1) {
      chartData.push({ month: "Current", revenue: totalRevCents / 100 });
    }
    return chartData;
  })();
  const filteredEntries = waitlistEntries.filter(
    (e) =>
      !waitlistSearch ||
      e.email.toLowerCase().includes(waitlistSearch.toLowerCase()) ||
      e.tier.toLowerCase().includes(waitlistSearch.toLowerCase())
  );

  const filteredSubscribers = p2pSubscribers.filter(
    (s) =>
      !subscriberSearch ||
      s.email.toLowerCase().includes(subscriberSearch.toLowerCase()) ||
      `${s.first_name} ${s.last_name || ""}`.toLowerCase().includes(subscriberSearch.toLowerCase())
  );

  const chargeAmountCents = Math.round(parseFloat(chargeAmountStr || "0") * 100);

  const handleChargeAll = async () => {
    if (!token || chargingAll) return;
    setChargingAll(true);
    setChargeResult(null);
    try {
      const res = await fetch(`${API_BASE}/p2p/charge`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ amount_cents: chargeAmountCents }),
      });
      const data = await res.json();
      setChargeResult({ charged: data.charged ?? 0, failed: data.failed ?? 0, skipped_no_method: data.skipped_no_method ?? 0 });
      if (token) fetchData(token, true);
    } catch {
      setChargeResult({ charged: 0, failed: -1, skipped_no_method: 0 });
    } finally {
      setChargingAll(false);
    }
  };

  const handleChargeOne = async (sub: P2PSubscriber) => {
    if (!token || chargingId !== null) return;
    setChargingId(sub.id);
    try {
      const res = await fetch(`${API_BASE}/p2p/charge`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ amount_cents: chargeAmountCents, email: sub.email }),
      });
      const data = await res.json();
      setChargeResult({ charged: data.charged ?? 0, failed: data.failed ?? 0, skipped_no_method: data.skipped_no_method ?? 0 });
      if (token) fetchData(token, true);
    } catch {
      /* ignore */
    } finally {
      setChargingId(null);
    }
  };

  const C = adminDark ? {
    bg: "bg-[#03050a]",
    card: "bg-[#0a0f18]/90 border-white/[0.06]",
    cardHover: "hover:border-[#FF6B00]/30",
    stat: "bg-gradient-to-b from-[#0f1520] to-[#080d14] border-white/[0.08]",
    heading: "text-white",
    sub: "text-gray-400",
    muted: "text-gray-600",
    border: "border-white/[0.07]",
    tableBorder: "border-white/[0.04]",
    tableRow: "hover:bg-[#FF6B00]/[0.03]",
    tableText: "text-gray-200",
    chartBg: "#080d14",
    gridColor: "rgba(255,255,255,0.03)",
    axisColor: "#4b5563",
    modal: "bg-[#0a0f18]",
    modalBorder: "border-white/[0.08]",
    modalHeaderBorder: "border-white/[0.06]",
    modalFooter: "bg-[#060910] border-white/[0.05]",
    stickyBg: "bg-[#0a0f18]",
    divider: "text-white/15",
    btnBorder: "border-white/[0.08]",
    btnText: "text-gray-500",
    btnHover: "hover:text-white hover:border-white/20",
    inputSearch: "bg-white/[0.03] border border-white/[0.07] text-white placeholder-gray-700 focus:border-[#FF6B00]/40",
    theadText: "text-gray-700",
    badgePaid: "bg-green-500/10 text-green-400 border border-green-500/20",
    badgeGoodwill: "bg-blue-500/10 text-blue-400 border border-blue-500/20",
    tabInactive: "text-gray-600 hover:text-white hover:bg-white/[0.04]",
    consoleTitle: "text-white",
  } : {
    bg: "bg-gray-50",
    card: "bg-white border-gray-200",
    cardHover: "hover:border-[#FF6B00]/30",
    stat: "bg-gray-50 border-gray-200",
    heading: "text-gray-900",
    sub: "text-gray-500",
    muted: "text-gray-400",
    border: "border-gray-200",
    tableBorder: "border-gray-100",
    tableRow: "hover:bg-orange-50/60",
    tableText: "text-gray-700",
    chartBg: "#ffffff",
    gridColor: "rgba(0,0,0,0.05)",
    axisColor: "#9ca3af",
    modal: "bg-white",
    modalBorder: "border-gray-200",
    modalHeaderBorder: "border-gray-100",
    modalFooter: "bg-gray-50 border-gray-100",
    stickyBg: "bg-white",
    divider: "text-gray-300",
    btnBorder: "border-gray-200",
    btnText: "text-gray-500",
    btnHover: "hover:text-gray-900 hover:border-gray-400",
    inputSearch: "bg-white border border-gray-200 text-gray-900 placeholder-gray-400 focus:border-[#FF6B00]/40",
    theadText: "text-gray-500",
    badgePaid: "bg-green-50 text-green-700 border border-green-200",
    badgeGoodwill: "bg-blue-50 text-blue-600 border border-blue-200",
    tabInactive: "text-gray-500 hover:text-gray-900 hover:bg-gray-100",
    consoleTitle: "text-gray-900",
  };

  const chartGradient = (id: string) => (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="5%" stopColor="#FF6B00" stopOpacity={0.3} />
        <stop offset="95%" stopColor="#FF6B00" stopOpacity={0} />
      </linearGradient>
    </defs>
  );

  // ── DASHBOARD ──────────────────────────────────────────────────────────────
  return (
    <div className={`min-h-screen w-full overflow-x-hidden ${C.bg} ${C.heading} font-sans`}>
      <Navbar />

      {/* ══ PURCHASE HISTORY MODAL ════════════════════════════════════════ */}
      <AnimatePresence>
        {showPurchaseModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-4"
            style={{ backdropFilter: "blur(10px)", backgroundColor: "rgba(0,0,0,0.85)" }}
            onClick={(e) => { if (e.target === e.currentTarget) setShowPurchaseModal(false); }}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              className={`w-full max-w-3xl ${C.modal} border ${C.modalBorder} rounded-2xl overflow-hidden shadow-2xl`}
              style={{ maxHeight: "80vh", display: "flex", flexDirection: "column" }}
            >
              {/* Modal Header */}
              <div className={`px-6 py-4 border-b ${C.modalHeaderBorder} flex items-center justify-between flex-shrink-0`}>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-blue-500/10 rounded-lg flex items-center justify-center">
                    <CreditCard className="w-4 h-4 text-blue-400" />
                  </div>
                  <div>
                    <h2 className={`text-sm font-bold ${C.heading}`}>Purchase History</h2>
                    <p className="text-xs text-gray-500">Live Clover charges · failed payments excluded from revenue</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {cloverRevenue && (
                    <div className="text-right hidden sm:block">
                      <p className={`text-[10px] ${C.muted} uppercase tracking-widest`}>Lifetime Revenue</p>
                      <p className="text-sm font-black text-green-500">{fmtMoney(cloverRevenue.total_revenue_cents)}</p>
                    </div>
                  )}
                  <button
                    onClick={() => setShowPurchaseModal(false)}
                    className={`w-8 h-8 rounded-lg ${adminDark ? "bg-white/5 hover:bg-white/10" : "bg-gray-100 hover:bg-gray-200"} flex items-center justify-center transition-colors`}
                  >
                    <span className={`${C.sub} text-sm font-bold`}>✕</span>
                  </button>
                </div>
              </div>

              {/* Charges Table */}
              <div className="overflow-y-auto flex-1">
                {cloverRevenue?.clover.recent_charges?.length ? (
                  <table className="w-full">
                    <thead className={`sticky top-0 ${C.stickyBg}`}>
                      <tr className={`border-b ${C.tableBorder} text-[10px] font-bold uppercase tracking-widest ${C.theadText}`}>
                        <th className="px-6 py-3 text-left">Description</th>
                        <th className="px-6 py-3 text-left">Amount</th>
                        <th className="px-6 py-3 text-left">Status</th>
                        <th className="px-6 py-3 text-left hidden md:table-cell">Clover Ref</th>
                        <th className="px-6 py-3 text-left hidden lg:table-cell">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cloverRevenue.clover.recent_charges.map((charge) => {
                        const paid = charge.status === "paid" || charge.status === "partially_refunded";
                        return (
                          <tr key={charge.id} className={`border-b ${C.tableBorder} last:border-0 ${C.tableRow} transition-colors`}>
                            <td className="px-6 py-3.5">
                              <p className={`text-sm ${C.heading} font-medium`}>{charge.description || "Clover checkout"}</p>
                            </td>
                            <td className="px-6 py-3.5">
                              <span className="text-sm font-black text-[#FF6B00]">{fmtMoney(paid ? charge.net_cents : charge.amount_cents)}</span>
                              <span className={`text-xs ${C.muted} ml-1`}>{charge.currency}</span>
                            </td>
                            <td className="px-6 py-3.5">
                              <span className={`flex items-center gap-1.5 text-xs font-bold ${paid ? "text-green-500" : charge.status === "refunded" ? "text-yellow-500" : "text-red-500"}`}>
                                {paid ? <><CheckCircle className="w-3 h-3" /> {charge.status === "partially_refunded" ? "Partially refunded" : "Paid"}</> : charge.status === "refunded" ? <><RefreshCw className="w-3 h-3" /> Refunded</> : <><AlertCircle className="w-3 h-3" /> Failed</>}
                              </span>
                            </td>
                            <td className="px-6 py-3.5 hidden md:table-cell">
                              <span className={`text-[10px] font-mono ${C.muted}`}>{charge.id.slice(0, 18)}…</span>
                            </td>
                            <td className="px-6 py-3.5 hidden lg:table-cell">
                              <span className={`text-xs ${C.sub}`}>
                                {new Date(charge.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  <div className={`flex items-center justify-center h-40 ${C.muted} text-sm`}>
                    No Clover charges found on this account yet
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              {cloverRevenue && (
                <div className={`px-6 py-3 border-t ${C.modalFooter} flex items-center justify-between flex-shrink-0`}>
                  <p className={`text-xs ${C.muted}`}>{cloverRevenue.clover.recent_charges.length} Clover charges shown</p>
                  <div className="flex items-center gap-4 text-xs">
                    <span className={C.sub}>Clover net: <span className="text-green-500 font-bold">{fmtMoney(cloverRevenue.clover.net_cents)}</span></span>
                    <span className={C.sub}>Refunded: <span className="text-yellow-500 font-bold">{fmtMoney(cloverRevenue.clover.refunded_cents)}</span></span>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="w-full pt-20 pb-24 max-w-[1400px] mx-auto px-3 sm:px-6">

        {/* ══ LIVE CONSOLE HEADER ══════════════════════════════════════════ */}
        <div className={`${C.card} border rounded-2xl px-3 sm:px-5 py-3 sm:py-4 mb-4 sm:mb-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4`}>
          <div className="flex items-center gap-3 min-w-0 w-full sm:w-auto">
            <img src={logoSrc} alt="" className="w-9 h-9 rounded-full object-cover ring-2 ring-[#FF6B00]/30" />
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <PulsingDot hex="#4ade80" />
              <span className="text-xs font-bold text-green-500 tracking-widest uppercase">Live</span>
              <span className={`${C.divider} hidden xs:inline`}>|</span>
              <span className={`text-xs sm:text-sm font-bold ${C.consoleTitle} truncate`}>P2P FitTech AI — Operations Console</span>
              <span className={`${C.divider} hidden sm:inline`}>|</span>
              <span className={`text-xs ${C.sub} hidden sm:inline`}>@{ADMIN_USER}</span>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-6 w-full sm:w-auto">
            <div className="grid grid-cols-4 gap-2 sm:flex sm:items-center sm:gap-5 text-center sm:text-right w-full sm:w-auto">
              <div>
                <p className={`text-[10px] ${C.muted} uppercase tracking-widest`}>Views</p>
                <p className="text-sm font-black text-blue-400">{webAnalytics?.total_page_views?.toLocaleString() ?? "—"}</p>
              </div>
              <div>
                <p className={`text-[10px] ${C.muted} uppercase tracking-widest`}>Current Customers</p>
                <p className={`text-sm font-black ${C.heading}`}>{currentCustomerCount.toLocaleString()}</p>
              </div>
              <div>
                <p className={`text-[10px] ${C.muted} uppercase tracking-widest`}>Clover Sales</p>
                <p className="text-sm font-black text-[#FF6B00]">{cloverRevenue?.clover.successful_charge_count ?? "—"}</p>
              </div>
              <div>
                <p className={`text-[10px] ${C.muted} uppercase tracking-widest`}>Revenue</p>
                <p className="text-sm font-black text-green-500">{revenueReady ? fmtMoney(totalRevCents) : "—"}</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 w-full sm:w-auto">
              {lastUpdated && (
                <span className={`text-[10px] ${C.muted} hidden md:block`}>
                  {lastUpdated.toLocaleTimeString()}
                </span>
              )}
              <button
                onClick={() => setAdminDark((d) => !d)}
                title={adminDark ? "Switch to light mode" : "Switch to dark mode"}
                className={`p-2 rounded-lg border ${C.btnBorder} ${C.btnText} ${C.btnHover} transition`}
              >
                {adminDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => token && fetchData(token, true)}
                className={`p-2 rounded-lg border ${C.btnBorder} ${C.btnText} ${C.btnHover} transition`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
              </button>
              <button
                onClick={() => {
                  localStorage.removeItem("p2p_admin_token");
                  setLoggedIn(false);
                  setToken(null);
                }}
                className={`p-2 rounded-lg border ${C.btnBorder} ${C.btnText} hover:text-red-500 hover:border-red-400/40 transition`}
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* ══ SIDEBAR + CONTENT LAYOUT ════════════════════════════════════════ */}
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-5 mt-4 sm:mt-5 items-stretch sm:items-start">

          {/* LEFT SIDEBAR NAV */}
          <div className={`flex-shrink-0 w-full sm:w-52 ${C.card} border rounded-2xl p-1.5 sm:py-4 sm:px-0 flex flex-row sm:flex-col gap-1 sticky top-2 sm:top-24 overflow-x-auto`}>
            <p className={`hidden sm:block px-4 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] ${C.muted}`}>Navigation</p>
            {([
              { id: "analytics", label: "Analytics",         icon: <Activity className="w-4 h-4" /> },
              { id: "main",      label: "Dashboard",         icon: <BarChart2 className="w-4 h-4" /> },
              { id: "enterprise",label: "Enterprise",        icon: <Zap className="w-4 h-4" />, badge: (entLeadsHigh.length + entLeadsLow.length) || null },
              { id: "messages",  label: "Support Messages",  icon: <MessageSquare className="w-4 h-4" />, badge: p2botConvos.length || null },
              { id: "agent",     label: "Agent BlackOps",    icon: <img src={`${import.meta.env.BASE_URL}algo-army-logo-transparent.png`} className="w-4 h-4 object-contain" alt="" /> },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setAdminSection(tab.id)}
                className={`flex flex-1 sm:flex-none min-w-[52px] sm:min-w-0 items-center justify-center sm:justify-start gap-3 mx-0 sm:mx-2 px-2 sm:px-3 py-2.5 rounded-xl text-sm font-semibold transition-all text-left ${
                  adminSection === tab.id
                    ? "bg-[#FF6B00] text-white shadow-md shadow-[#FF6B00]/25"
                    : `${C.tabInactive} hover:opacity-80`
                }`}
              >
                <span className="flex-shrink-0">{tab.icon}</span>
                <span className="hidden sm:block flex-1 leading-none">{tab.label}</span>
                {"badge" in tab && tab.badge ? (
                  <span className={`hidden sm:inline-block ml-auto px-1.5 py-0.5 rounded-full text-[9px] font-black ${adminSection === tab.id ? "bg-white/25 text-white" : "bg-[#FF6B00] text-white"}`}>{tab.badge}</span>
                ) : null}
              </button>
            ))}
          </div>

          {/* CONTENT AREA */}
          <div className="flex-1 min-w-0 w-full">

        {/* ══ MESSAGES SECTION ════════════════════════════════════════════════ */}
        {adminSection === "messages" && (
          <div className="p-6 space-y-4">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className={`text-lg font-black ${C.heading} flex items-center gap-2`}>
                  <Bot className="w-5 h-5 text-[#FF6B00]" /> P2Bot Support Messages
                </h2>
                <p className={`text-xs ${C.sub} mt-0.5`}>{p2botConvos.length} conversations logged · real-time</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className={`absolute left-3 top-2.5 w-3.5 h-3.5 ${C.sub}`} />
                  <input
                    type="text"
                    placeholder="Search messages…"
                    value={convosSearch}
                    onChange={(e) => { setConvosSearch(e.target.value); fetchConvos(e.target.value); }}
                    className={`${C.inputSearch} text-xs rounded-xl pl-9 pr-4 py-2 w-52 outline-none transition`}
                  />
                </div>
                <button
                  onClick={() => fetchConvos(convosSearch)}
                  className={`p-2 rounded-lg border ${C.btnBorder} ${C.btnText} ${C.btnHover} transition`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${convosLoading ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>

            {convosLoading && p2botConvos.length === 0 ? (
              <div className="flex items-center justify-center h-40">
                <div className="w-7 h-7 border-2 border-[#FF6B00] border-t-transparent rounded-full animate-spin" />
              </div>
            ) : p2botConvos.length === 0 ? (
              <div className={`${C.card} border rounded-2xl p-12 text-center`}>
                <MessageSquare className={`w-10 h-10 mx-auto mb-3 ${C.sub} opacity-30`} />
                <p className={`${C.sub} text-sm`}>No messages yet. P2Bot conversations will appear here.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {p2botConvos.map((c) => {
                  const PROBLEM_WORDS = ["not working", "broken", "error", "issue", "problem", "can't", "cannot", "help", "wrong", "fail", "bug"];
                  const isFlag = PROBLEM_WORDS.some(w => c.user_message.toLowerCase().includes(w));
                  const time = new Date(c.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
                  return (
                    <div key={c.id} className={`${C.card} border rounded-2xl p-4 ${isFlag ? "border-l-4 border-l-amber-400" : ""}`}>
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="flex items-center gap-2">
                          {isFlag && <AlertTriangle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />}
                          <span className={`text-[10px] font-bold tracking-widest uppercase ${isFlag ? "text-amber-400" : C.sub}`}>
                            {isFlag ? "Needs Attention" : "Conversation"}
                          </span>
                          <span className={`text-[10px] font-mono ${C.muted} opacity-50`}>#{c.session_id.slice(0, 8)}</span>
                        </div>
                        <span className={`text-[10px] ${C.muted} flex-shrink-0`}>{time}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <p className={`text-[9px] font-bold tracking-widest uppercase mb-1.5 ${C.sub} opacity-60`}>User Said</p>
                          <div className={`rounded-xl px-3 py-2.5 text-xs leading-relaxed ${adminDark ? "bg-white/[0.04] text-gray-300" : "bg-gray-50 text-gray-700"}`}>
                            {c.user_message}
                          </div>
                        </div>
                        <div>
                          <p className={`text-[9px] font-bold tracking-widest uppercase mb-1.5 text-[#FF6B00] opacity-80`}>P2Bot Responded</p>
                          <div className={`rounded-xl px-3 py-2.5 text-xs leading-relaxed ${adminDark ? "bg-[#FF6B00]/[0.06] text-gray-300" : "bg-[#FF6B00]/5 text-gray-700"}`}>
                            {c.bot_response.length > 200 ? c.bot_response.slice(0, 200) + "…" : c.bot_response}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ══ UNIFIED ANALYTICS SECTION ═══════════════════════════════════════ */}
        {adminSection === "analytics" && (
          <div className="px-8 pt-10 pb-10 space-y-8">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className={`text-3xl font-black ${C.heading} flex items-center gap-3 leading-none`}>
                  <Activity className="w-7 h-7 text-[#FF6B00]" /> Analytics
                </h2>
                <p className={`text-sm ${C.sub} mt-2.5 tracking-wide`}>Website · App Store · iOS Events · Real-Time</p>
              </div>
              <button onClick={() => { fetchAnalytics(); token && fetchData(token, true); }} className={`p-2.5 rounded-xl border ${C.btnBorder} ${C.btnText} ${C.btnHover} transition self-start`}>
                <RefreshCw className={`w-4 h-4 ${analyticsLoading || refreshing ? "animate-spin" : ""}`} />
              </button>
            </div>

            {/* ── ROW 1: Summary tiles ─────────────────────────────────────────── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                { label: "Page Views", value: webAnalytics?.total_page_views?.toLocaleString() ?? "—", sub: `${webAnalytics?.today_views ?? 0} today`, color: "text-blue-400" },
                { label: "App Events", value: analyticsData?.summary?.total_app_events ?? "—", sub: `${analyticsData?.summary?.app_events_today ?? 0} today`, color: "text-[#FF6B00]" },
                { label: "Workouts Logged", value: analyticsData?.summary?.total_workouts ?? "—", sub: `${analyticsData?.summary?.avg_workout_duration_mins ?? 0}m avg`, color: "text-green-400" },
                { label: "Conversion Rate", value: `${webAnalytics?.conversion_rate ?? "0.0"}%`, sub: `${webAnalytics?.today_conversion_rate ?? "0.0"}% today`, color: "text-yellow-400" },
              ].map((t) => (
                <div key={t.label} className={`${C.card} border rounded-2xl p-7`}>
                  <p className={`text-[11px] font-bold tracking-[0.15em] uppercase ${C.sub} opacity-70 mb-3`}>{t.label}</p>
                  <p className={`text-5xl font-black ${t.color} leading-none mb-2`}>{t.value}</p>
                  <p className={`text-sm ${C.muted}`}>{t.sub}</p>
                </div>
              ))}
            </div>

            {/* ── ROW 2: App Store + Google Play ───────────────────────────────── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* App Store */}
              <div className={`${C.card} border rounded-2xl p-6 flex items-center gap-5`}>
                <div className="w-14 h-14 rounded-2xl bg-black flex items-center justify-center flex-shrink-0 shadow-md">
                  <svg viewBox="0 0 24 24" className="w-8 h-8 text-white" fill="currentColor">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-[11px] font-bold tracking-[0.15em] uppercase ${C.sub} opacity-60 mb-2`}>Apple App Store</p>
                  <p className={`text-xl font-black text-[#FF6B00] mb-1`}>P2P Fit Tech AI</p>
                  <a href="https://apps.apple.com/us/app/p2p-fit-tech-ai/id6757503524" target="_blank" rel="noopener noreferrer" className={`text-xs text-blue-400 underline underline-offset-2 truncate block`}>
                    apps.apple.com/us/app/p2p-fit-tech-ai/id6757503524
                  </a>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="w-2.5 h-2.5 rounded-full bg-green-400 animate-pulse mx-auto mb-1.5" />
                  <span className="text-xs text-green-400 font-bold">LIVE</span>
                </div>
              </div>

              {/* Google Play */}
              <div className={`${C.card} border rounded-2xl p-6 flex items-center gap-5`}>
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-md" style={{ background: "linear-gradient(135deg,#4285F4,#34A853,#FBBC05,#EA4335)" }}>
                  <svg viewBox="0 0 24 24" className="w-8 h-8 text-white" fill="currentColor">
                    <path d="M3.18 23.76c.3.17.64.24.99.19l12.2-12.2-2.88-2.88L3.18 23.76zm16.4-11.5L16.8 10.6l-2.6 2.6 2.6 2.6 2.8-1.66c.8-.47.8-1.21-.02-1.68zM3.04.43C2.7.71 2.5 1.15 2.5 1.71v20.58c0 .56.2 1 .54 1.28l.07.06L14.42 12.2v-.29L3.11.37l-.07.06zm9.68 9.58l2.85-2.85L4.16.5c-.31-.19-.67-.25-1-.17l9.56 9.68z"/>
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-[11px] font-bold tracking-[0.15em] uppercase ${C.sub} opacity-60 mb-2`}>Google Play Store</p>
                  <p className={`text-xl font-black ${C.heading} mb-1`}>Get it on</p>
                  <p className={`text-xs ${C.muted}`}>Available for Android</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="w-2.5 h-2.5 rounded-full bg-green-400 mx-auto mb-1.5" />
                  <span className="text-xs text-green-400 font-bold">LIVE</span>
                </div>
              </div>
            </div>

            {/* ── ROW 3: Website Performance (full width) ───────────────────────── */}
            <div className={`${C.card} border rounded-2xl p-7`}>
              <h3 className={`text-base font-black ${C.heading} mb-6 flex items-center gap-2.5 leading-none`}>
                <Globe className="w-5 h-5 text-blue-400" /> Website Performance
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 mb-6">
                {[
                  { label: "Daily Views", value: webAnalytics?.today_views?.toLocaleString() ?? "0", sub: `${webAnalytics?.total_page_views?.toLocaleString() ?? "0"} total`, color: "text-blue-400" },
                  { label: "Daily Signups", value: webAnalytics?.today_signups?.toLocaleString() ?? "0", sub: "today", color: "text-green-400" },
                  { label: "Daily Purchases", value: webAnalytics?.today_purchases?.toLocaleString() ?? "0", sub: "today", color: "text-[#FF6B00]" },
                  { label: "Conversion Rate", value: `${webAnalytics?.today_conversion_rate ?? "0.0"}%`, sub: `${webAnalytics?.conversion_rate ?? "0.0"}% all-time`, color: "text-yellow-400" },
                ].map((row) => (
                  <div key={row.label} className={`rounded-xl p-4 ${adminDark ? "bg-white/[0.04]" : "bg-gray-50"}`}>
                    <p className={`text-[10px] uppercase tracking-[0.15em] ${C.muted} mb-2`}>{row.label}</p>
                    <p className={`text-2xl font-black ${row.color} mb-1`}>{row.value}</p>
                    <p className={`text-[11px] ${C.muted}`}>{row.sub}</p>
                  </div>
                ))}
              </div>
              {webAnalytics?.by_page?.length ? (
                <div className={`pt-5 border-t ${C.tableBorder}`}>
                  <p className={`text-[11px] font-bold ${C.muted} uppercase tracking-[0.15em] mb-4`}>Top Pages</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-10">
                    {webAnalytics.by_page.slice(0, 8).map((p: any) => (
                      <div key={p.page} className={`flex items-center justify-between text-xs py-2.5 border-b ${C.tableBorder} last:border-0`}>
                        <span className={`${C.sub} truncate`}>{p.page || "/"}</span>
                        <span className={`${C.heading} font-bold ml-4`}>{p.views}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

          </div>
        )}

        {/* ══ ENTERPRISE LEADS TAB ════════════════════════════════════════════ */}
        {adminSection === "enterprise" && (
          <div className="p-6 space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className={`text-lg font-black ${C.heading} flex items-center gap-2`}>
                  <Zap className="w-5 h-5 text-[#FF6B00]" fill="currentColor" />
                  Enterprise Lead Engine
                </h2>
                <p className={`text-xs ${C.muted} mt-0.5`}>
                  {(entHighTotal + entLowTotal).toLocaleString()} total leads across both segments
                </p>
              </div>
              <button
                onClick={fetchEnterpriseLeads}
                disabled={entLoading}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border ${C.btnBorder} ${C.btnText} transition hover:opacity-70`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${entLoading ? "animate-spin" : ""}`} />
                {entLoading ? "Loading…" : "Refresh"}
              </button>
            </div>

            {/* SIDE BY SIDE: HIGH + LOW CONVERSION */}
            <div className="grid grid-cols-2 gap-3">

              {/* HIGH CONVERSION */}
              <div className={`${C.card} border rounded-2xl overflow-hidden flex flex-col`}>
                <button
                  onClick={() => setEntHighOpen(v => !v)}
                  className={`w-full flex flex-col gap-3 px-4 py-4 text-left ${adminDark ? "hover:bg-white/[0.02]" : "hover:bg-gray-50"} transition-colors`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse flex-shrink-0" />
                      <span className={`text-sm font-black ${C.heading} leading-tight`}>High Conversion</span>
                    </div>
                    {entHighOpen ? <ChevronUp className={`w-4 h-4 ${C.muted} flex-shrink-0`} /> : <ChevronDown className={`w-4 h-4 ${C.muted} flex-shrink-0`} />}
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-xl font-black text-green-500">{entHighTotal.toLocaleString()}</span>
                    <span className={`text-[10px] font-bold ${C.muted} uppercase tracking-wide`}>enterprise_high</span>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleBlast("enterprise_high"); }}
                    disabled={blastingHigh || entHighTotal === 0}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 bg-[#FF6B00] hover:bg-[#e55f00] disabled:opacity-50 text-white text-xs font-black rounded-xl transition"
                  >
                    {blastingHigh
                      ? <><span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Blasting…</>
                      : <><Zap className="w-3.5 h-3.5" fill="currentColor" /> BLAST</>}
                  </button>
                </button>
                {blastResultHigh && (
                  <div className={`px-4 py-2 border-t ${C.tableBorder} flex items-center gap-2 ${blastResultHigh.startsWith("Error") ? "bg-red-500/5 text-red-400" : "bg-green-500/5 text-green-400"} text-xs font-bold`}>
                    <span className="flex-1 leading-tight">{blastResultHigh}</span>
                    <button onClick={() => setBlastResultHigh(null)} className={`${C.muted} text-[10px] flex-shrink-0`}>✕</button>
                  </div>
                )}
                <AnimatePresence>
                  {entHighOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <div className={`border-t ${C.tableBorder} overflow-x-auto`}>
                        <table className="w-full">
                          <thead>
                            <tr className={`border-b ${C.tableBorder} text-[10px] font-bold uppercase tracking-widest ${C.theadText}`}>
                              <th className="px-4 py-3.5 text-left">Name</th>
                              <th className="px-4 py-3.5 text-left hidden sm:table-cell">Email</th>
                              <th className="px-4 py-3.5 text-left">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {entLeadsHigh.length ? entLeadsHigh.map((lead) => (
                              <tr key={lead.id} className={`border-b ${C.tableBorder} last:border-0 ${C.tableRow} transition-colors`}>
                                <td className="px-4 py-4">
                                  <div className={`text-sm font-bold ${C.heading} truncate max-w-[180px]`}>{lead.name || "—"}</div>
                                  <div className={`text-xs ${C.muted} truncate max-w-[180px] mt-0.5`}>{lead.company || "—"}</div>
                                </td>
                                <td className="px-4 py-4 hidden sm:table-cell">
                                  <div className={`text-xs ${C.sub} truncate max-w-[180px]`}>{lead.email || "—"}</div>
                                </td>
                                <td className="px-4 py-4">
                                  <span className={`inline-flex items-center text-xs px-2.5 py-1 rounded-md border font-semibold ${
                                    lead.status === "interested" ? "bg-green-500/10 text-green-500 border-green-500/30" :
                                    lead.status === "contacted" ? "bg-blue-500/10 text-blue-400 border-blue-500/30" :
                                    lead.status === "sent" ? "bg-[#FF6B00]/10 text-[#FF6B00] border-[#FF6B00]/30" :
                                    lead.status === "new" ? "bg-[#FF6B00]/10 text-[#FF6B00] border-[#FF6B00]/30" :
                                    `${adminDark ? "bg-white/5 text-gray-400 border-white/10" : "bg-gray-100 text-gray-500 border-gray-300"}`
                                  }`}>
                                    {lead.status || "new"}
                                  </span>
                                </td>
                              </tr>
                            )) : (
                              <tr>
                                <td colSpan={3} className={`px-4 py-10 text-center ${C.muted} text-sm`}>
                                  {entLoading ? "Loading…" : "No leads yet"}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* LOW CONVERSION */}
              <div className={`${C.card} border rounded-2xl overflow-hidden flex flex-col`}>
                <button
                  onClick={() => setEntLowOpen(v => !v)}
                  className={`w-full flex flex-col gap-3 px-4 py-4 text-left ${adminDark ? "hover:bg-white/[0.02]" : "hover:bg-gray-50"} transition-colors`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-yellow-500 flex-shrink-0" />
                      <span className={`text-sm font-black ${C.heading} leading-tight`}>Low Conversion</span>
                    </div>
                    {entLowOpen ? <ChevronUp className={`w-4 h-4 ${C.muted} flex-shrink-0`} /> : <ChevronDown className={`w-4 h-4 ${C.muted} flex-shrink-0`} />}
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-xl font-black text-yellow-500">{entLowTotal.toLocaleString()}</span>
                    <span className={`text-[10px] font-bold ${C.muted} uppercase tracking-wide`}>enterprise_low</span>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleBlast("enterprise_low"); }}
                    disabled={blastingLow || entLowTotal === 0}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 bg-[#FF6B00] hover:bg-[#e55f00] disabled:opacity-50 text-white text-xs font-black rounded-xl transition"
                  >
                    {blastingLow
                      ? <><span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Blasting…</>
                      : <><Zap className="w-3.5 h-3.5" fill="currentColor" /> BLAST</>}
                  </button>
                </button>
                {blastResultLow && (
                  <div className={`px-4 py-2 border-t ${C.tableBorder} flex items-center gap-2 ${blastResultLow.startsWith("Error") ? "bg-red-500/5 text-red-400" : "bg-green-500/5 text-green-400"} text-xs font-bold`}>
                    <span className="flex-1 leading-tight">{blastResultLow}</span>
                    <button onClick={() => setBlastResultLow(null)} className={`${C.muted} text-[10px] flex-shrink-0`}>✕</button>
                  </div>
                )}
                <AnimatePresence>
                  {entLowOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <div className={`border-t ${C.tableBorder} overflow-x-auto`}>
                        <table className="w-full">
                          <thead>
                            <tr className={`border-b ${C.tableBorder} text-[10px] font-bold uppercase tracking-widest ${C.theadText}`}>
                              <th className="px-4 py-3.5 text-left">Name</th>
                              <th className="px-4 py-3.5 text-left hidden sm:table-cell">Email</th>
                              <th className="px-4 py-3.5 text-left">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {entLeadsLow.length ? entLeadsLow.map((lead) => (
                              <tr key={lead.id} className={`border-b ${C.tableBorder} last:border-0 ${C.tableRow} transition-colors`}>
                                <td className="px-4 py-4">
                                  <div className={`text-sm font-bold ${C.heading} truncate max-w-[180px]`}>{lead.name || "—"}</div>
                                  <div className={`text-xs ${C.muted} truncate max-w-[180px] mt-0.5`}>{lead.company || "—"}</div>
                                </td>
                                <td className="px-4 py-4 hidden sm:table-cell">
                                  <div className={`text-xs ${C.sub} truncate max-w-[180px]`}>{lead.email || "—"}</div>
                                </td>
                                <td className="px-4 py-4">
                                  <span className={`inline-flex items-center text-xs px-2.5 py-1 rounded-md border font-semibold ${
                                    lead.status === "interested" ? "bg-green-500/10 text-green-500 border-green-500/30" :
                                    lead.status === "contacted" ? "bg-blue-500/10 text-blue-400 border-blue-500/30" :
                                    lead.status === "sent" ? "bg-[#FF6B00]/10 text-[#FF6B00] border-[#FF6B00]/30" :
                                    lead.status === "new" ? "bg-[#FF6B00]/10 text-[#FF6B00] border-[#FF6B00]/30" :
                                    `${adminDark ? "bg-white/5 text-gray-400 border-white/10" : "bg-gray-100 text-gray-500 border-gray-300"}`
                                  }`}>
                                    {lead.status || "new"}
                                  </span>
                                </td>
                              </tr>
                            )) : (
                              <tr>
                                <td colSpan={3} className={`px-4 py-10 text-center ${C.muted} text-sm`}>
                                  {entLoading ? "Loading…" : "No leads yet"}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

            </div>{/* end side-by-side grid */}

            {/* ── SENT FOLDER ── */}
            <div className={`${C.card} border border-[#FF6B00]/20 rounded-2xl overflow-hidden`}>
              <div className={`px-6 py-4 border-b ${C.tableBorder} flex items-center justify-between`}>
                <div className="flex items-center gap-3">
                  <Send className="w-4 h-4 text-[#FF6B00]" />
                  <span className={`text-sm font-black ${C.heading}`}>Sent Campaigns</span>
                  {entCampaigns.some(c => c.status === "sending") && (
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#FF6B00] animate-pulse" />
                      <span className="text-[11px] text-[#FF6B00] font-black">LIVE</span>
                    </span>
                  )}
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#FF6B00]/10 text-[#FF6B00] font-bold border border-[#FF6B00]/20">{entCampaigns.length} total</span>
                </div>
                <button onClick={fetchEntCampaigns} className={`flex items-center gap-1.5 px-3 py-1.5 border ${C.tableBorder} rounded-lg text-[11px] font-bold ${C.sub} hover:opacity-80 transition`}>
                  <RefreshCw className="w-2.5 h-2.5" /> Refresh
                </button>
              </div>
              {entCampaignsLoading && entCampaigns.length === 0 ? (
                <div className={`px-6 py-10 text-center ${C.muted} text-sm`}>Loading campaigns…</div>
              ) : entCampaigns.length === 0 ? (
                <div className={`px-6 py-10 text-center ${C.muted} text-sm`}>No campaigns sent yet — use the blast buttons above to fire your first one.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className={`border-b ${C.tableBorder} text-[10px] font-bold uppercase tracking-widest ${C.theadText}`}>
                        {["Status", "Segment", "Template", "Sent / Total", "Launched", "Action"].map(h => (
                          <th key={h} className="px-5 py-4 text-left">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {entCampaigns.map((c: any) => {
                        const pct = c.recipient_count > 0 ? Math.round((c.sent_count / c.recipient_count) * 100) : 0;
                        const isLive = c.status === "sending";
                        return (
                          <tr key={c.id} className={`border-b ${C.tableBorder} last:border-0 ${C.tableRow} transition-colors`}>
                            <td className="px-5 py-4">
                              <span className="flex items-center gap-2">
                                {isLive && <span className="w-2 h-2 rounded-full bg-[#FF6B00] animate-pulse shrink-0" />}
                                <span className={`text-xs px-2.5 py-1 rounded-md border font-semibold ${isLive ? "bg-[#FF6B00]/10 text-[#FF6B00] border-[#FF6B00]/30" : c.status === "completed" ? "bg-green-500/10 text-green-500 border-green-500/30" : "bg-gray-500/10 text-gray-500 border-gray-500/20"}`}>
                                  {isLive ? "Sending" : c.status}
                                </span>
                              </span>
                            </td>
                            <td className="px-5 py-4">
                              <span className={`text-sm font-bold ${c.segment === "enterprise_high" ? "text-green-500" : c.segment === "enterprise_low" ? "text-yellow-500" : "text-blue-400"}`}>{c.segment}</span>
                            </td>
                            <td className="px-5 py-4">
                              <span className={`text-sm font-semibold ${C.heading}`}>{c.template_name}</span>
                            </td>
                            <td className="px-5 py-4">
                              <div className="flex flex-col gap-1.5">
                                <span className={`text-base font-bold ${isLive ? "text-[#FF6B00]" : C.heading}`}>{c.sent_count?.toLocaleString()} <span className={`text-sm font-normal ${C.muted}`}>/ {c.recipient_count?.toLocaleString()}</span></span>
                                <div className={`h-1.5 rounded-full w-28 ${adminDark ? "bg-white/10" : "bg-gray-200"}`}>
                                  <div className={`h-1.5 rounded-full transition-all duration-500 ${isLive ? "bg-[#FF6B00]" : "bg-green-500"}`} style={{ width: `${pct}%` }} />
                                </div>
                                <span className={`text-xs ${C.muted}`}>{pct}% delivered</span>
                              </div>
                            </td>
                            <td className={`px-5 py-4 text-xs ${C.muted}`}>{new Date(c.created_at).toLocaleString()}</td>
                            <td className="px-5 py-4">
                              <button onClick={() => handleResendEnt(c)} disabled={isLive} className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border transition ${isLive ? `${C.tableBorder} ${C.muted} cursor-not-allowed opacity-50` : "bg-[#FF6B00]/10 text-[#FF6B00] border-[#FF6B00]/30 hover:bg-[#FF6B00]/20"}`}>
                                <Send className="w-3 h-3" /> {isLive ? "Sending…" : "Resend"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {adminSection === "main" && loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-2 border-[#FF6B00] border-t-transparent rounded-full animate-spin" />
              <p className="text-gray-500 text-sm">Loading console data…</p>
            </div>
          </div>
        ) : adminSection === "main" && (
          <>
            {/* ══ KPI ROW ════════════════════════════════════════════════════ */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4 sm:mb-5">
              {[
                {
                  icon: <DollarSign className="w-5 h-5" />,
                  label: "Lifetime Revenue",
                  value: revenueReady ? fmtMoney(totalRevCents) : "—",
                  sub: "Verified pre-Clover total + live Clover sales",
                  color: "text-green-400",
                  accent: "border-green-500/20",
                  glow: "shadow-green-500/5",
                },
                {
                  icon: <CreditCard className="w-5 h-5" />,
                  label: "Clover Revenue",
                  value: revenueReady ? fmtMoney(cloverNetCents) : "—",
                  sub: `${cloverRevenue?.clover.successful_charge_count ?? 0} successful live payment${(cloverRevenue?.clover.successful_charge_count ?? 0) === 1 ? "" : "s"}`,
                  color: "text-blue-400",
                  accent: "border-blue-500/20",
                  glow: "shadow-blue-500/5",
                },
                {
                  icon: <Award className="w-5 h-5" />,
                  label: "Pre-Clover Revenue",
                  value: revenueReady ? fmtMoney(historicalRevenueCents) : "—",
                  sub: cloverRevenue?.historical_pre_clover.label ?? "Verified historical revenue before Clover",
                  color: "text-[#FF6B00]",
                  accent: "border-[#FF6B00]/20",
                  glow: "shadow-[#FF6B00]/5",
                },
                {
                  icon: <RefreshCw className="w-5 h-5" />,
                  label: "Clover Refunds",
                  value: revenueReady ? fmtMoney(cloverRevenue?.clover.refunded_cents ?? 0) : "—",
                  sub: `${cloverRevenue?.clover.failed_charge_count ?? 0} failed attempt${(cloverRevenue?.clover.failed_charge_count ?? 0) === 1 ? "" : "s"} excluded`,
                  color: "text-orange-300",
                  accent: "border-orange-400/20",
                  glow: "shadow-orange-400/5",
                },
                {
                  icon: <CreditCard className="w-5 h-5" />,
                  label: "Clover Feed",
                  value: cloverRevenue?.live ? "Live" : "—",
                  sub: cloverRevenue ? `Updated ${new Date(cloverRevenue.refreshed_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Checking Clover…",
                  color: "text-blue-400",
                  accent: "border-blue-500/20",
                  glow: "shadow-blue-500/5",
                  clickable: true,
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  onClick={(kpi as any).clickable ? () => setShowPurchaseModal(true) : undefined}
                  className={`relative overflow-hidden ${C.stat} border ${kpi.accent} rounded-2xl p-4 sm:p-5 shadow-xl ${kpi.glow} transition-all duration-200 ${(kpi as any).clickable ? "cursor-pointer hover:border-blue-400/40 hover:shadow-blue-500/10" : "hover:border-white/[0.12]"}`}
                >
                  {/* Accent top bar */}
                  <div className={`absolute top-0 left-0 right-0 h-[2px] ${kpi.color.replace("text-", "bg-")} opacity-60`} />
                  {/* Subtle glow orb */}
                  <div className={`absolute -top-8 -right-8 w-20 h-20 ${kpi.color.replace("text-", "bg-")} opacity-[0.07] blur-2xl rounded-full pointer-events-none`} />
                  <div className="relative">
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-gray-600">{kpi.label}</p>
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${kpi.color.replace("text-", "bg-")}/10 ${kpi.color}`}>{kpi.icon}</div>
                    </div>
                    <p className={`text-3xl sm:text-4xl font-black ${kpi.color} mb-1.5 tracking-tight break-words`}>{kpi.value}</p>
                    <p className="text-xs text-gray-600 font-medium">{kpi.sub}</p>
                    {(kpi as any).clickable && <p className="text-[10px] text-blue-400/60 mt-2 flex items-center gap-1"><ExternalLink className="w-2.5 h-2.5" /> View purchase history</p>}
                  </div>
                </div>
              ))}
            </div>

            {/* ══ MAIN GRID: REVENUE CHART + ACTIVITY FEED ═══════════════════ */}
            <div className="grid lg:grid-cols-3 gap-5 mb-5">
              {/* Revenue chart */}
              <div className={`lg:col-span-2 min-w-0 ${C.card} border rounded-2xl p-4 sm:p-6`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
                  <div>
                    <h2 className={`text-base font-bold ${C.heading}`}>Live Lifetime Revenue</h2>
                    <p className={`text-xs ${C.muted} mt-0.5`}>Verified pre-Clover total + live Clover sales</p>
                  </div>
                  <span className="flex flex-wrap items-center gap-1.5 text-xs text-gray-600">
                    <span className="w-2 h-2 rounded-full bg-[#FF6B00]" /> Lifetime revenue
                    <span className="ml-2 text-green-500 font-semibold">{revenueReady ? fmtMoney(totalRevCents) : "Checking…"}</span>
                  </span>
                </div>
                {liveRevenueChartData.length ? (
                  <div className="revenue-chart">
                    <ResponsiveContainer width="100%" height={240}>
                      <AreaChart data={liveRevenueChartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                        {chartGradient("revGrad")}
                        <CartesianGrid strokeDasharray="3 3" stroke={C.gridColor} />
                        <XAxis dataKey="month" tick={{ fill: C.axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: C.axisColor, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
                        <Tooltip
                          contentStyle={{ backgroundColor: C.chartBg, border: `1px solid rgba(255,107,0,0.2)`, borderRadius: 10, color: adminDark ? "#f9fafb" : "#111827" }}
                          formatter={(v: number, n: string) => [n === "revenue" ? `$${v.toFixed(2)}` : v, n === "revenue" ? "Revenue" : "Subscriptions"]}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#FF6B00"
                          strokeWidth={2.5}
                          fill="url(#revGrad)"
                          dot={(props: any) => {
                            const isLast = props.index === liveRevenueChartData.length - 1;
                            if (!isLast) return <g key={props.index} />;
                            return (
                              <g key={props.index}>
                                <circle
                                  cx={props.cx} cy={props.cy} r={10}
                                  fill="#FF6B00" opacity={0.25}
                                  style={{ animation: "chart-dot-ping 1.8s ease-out infinite" }}
                                />
                                <circle
                                  cx={props.cx} cy={props.cy} r={10}
                                  fill="#FF6B00" opacity={0.12}
                                  style={{ animation: "chart-dot-ping 1.8s ease-out infinite 0.4s" }}
                                />
                                <circle cx={props.cx} cy={props.cy} r={4} fill="#FF6B00" />
                                <circle cx={props.cx} cy={props.cy} r={2} fill="#fff" />
                              </g>
                            );
                          }}
                          activeDot={{ r: 6, fill: "#FF6B00", stroke: "rgba(255,107,0,0.3)", strokeWidth: 4 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-60 text-gray-600 text-sm">
                    No revenue data yet — first purchase will populate this chart
                  </div>
                )}
              </div>

              {/* Live Activity Feed */}
              <div className={`${C.card} border rounded-2xl flex flex-col`}>
                <div className={`px-5 py-4 border-b ${C.tableBorder} flex items-center justify-between`}>
                  <div className="flex items-center gap-2">
                    <PulsingDot hex="#4ade80" />
                    <h2 className={`text-sm font-bold ${C.heading}`}>Live Activity</h2>
                  </div>
                  <span className="text-[10px] text-gray-600">Auto-updates every 10s</span>
                </div>
                <div className="flex-1 overflow-y-auto px-5 py-2" style={{ maxHeight: 280 }}>
                  {activityFeed.length ? (
                    activityFeed.map((ev, i) => <ActivityRow key={i} ev={ev} />)
                  ) : (
                    <div className="flex items-center justify-center h-32 text-gray-600 text-xs text-center">
                      Activity will appear here as visitors arrive and purchases come in
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ══ PLAN BREAKDOWN DONUT + TRAINER LEADERBOARD ════════════════════ */}
            <div className="grid lg:grid-cols-2 gap-5 mb-5">
              {/* Plan Breakdown Donut */}
              <div className={`${C.card} border rounded-2xl p-6`}>
                <div className="flex items-center gap-2 mb-5">
                  <Activity className="w-4 h-4 text-[#FF6B00]" />
                  <h2 className={`text-sm font-bold ${C.heading}`}>Member Breakdown</h2>
                  <span className={`ml-auto text-[10px] ${C.muted}`}>{waitlistStats?.total ?? 0} total members</span>
                </div>
                {waitlistStats ? (
                  <div className="flex items-center gap-6">
                    <div className="flex-shrink-0 relative">
                      <ResponsiveContainer width={140} height={140}>
                        <PieChart>
                          <Pie
                            data={[
                              { name: "1 Month", value: Math.max(waitlistStats.paid_one_month, 0), color: "#60a5fa" },
                              { name: "Early Access", value: Math.max(waitlistStats.paid_early_access, 0), color: "#FF6B00" },
                              { name: "2-Year Access", value: Math.max(waitlistStats.paid_two_year, 0), color: "#FFB347" },
                              { name: "Pending", value: Math.max(waitlistStats.total - waitlistStats.paid_total, 0), color: "#1e2533" },
                            ].filter((d) => d.value > 0)}
                            cx="50%"
                            cy="50%"
                            innerRadius={42}
                            outerRadius={62}
                            dataKey="value"
                            startAngle={90}
                            endAngle={-270}
                            strokeWidth={0}
                          >
                            {[
                              { name: "1 Month", value: Math.max(waitlistStats.paid_one_month, 0), color: "#60a5fa" },
                              { name: "Early Access", value: Math.max(waitlistStats.paid_early_access, 0), color: "#FF6B00" },
                              { name: "2-Year Access", value: Math.max(waitlistStats.paid_two_year, 0), color: "#FFB347" },
                              { name: "Pending", value: Math.max(waitlistStats.total - waitlistStats.paid_total, 0), color: "#1e2533" },
                            ].filter((d) => d.value > 0).map((entry, i) => (
                              <Cell key={i} fill={entry.color} stroke="none" />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      {/* Center label */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <p className="text-xl font-black text-white">{waitlistStats.paid_total}</p>
                        <p className="text-[10px] text-gray-600">paid</p>
                      </div>
                    </div>
                    <div className="space-y-3 flex-1">
                      {[
                        { label: "Early Access", value: waitlistStats.paid_early_access, color: "#FF6B00", rev: fmtMoney(waitlistStats.early_access_revenue_cents) },
                        { label: "2-Year Access", value: waitlistStats.paid_two_year, color: "#FFB347", rev: fmtMoney(waitlistStats.two_year_revenue_cents) },
                        { label: "Pending / Free", value: waitlistStats.total - waitlistStats.paid_total, color: "#374151", rev: "—" },
                      ].map((item) => (
                        <div key={item.label} className="flex items-center gap-3">
                          <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-gray-300 truncate">{item.label}</p>
                            <p className="text-[10px] text-gray-600">{item.rev}</p>
                          </div>
                          <span className="text-sm font-black text-white">{item.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-36 text-gray-600 text-sm">Loading…</div>
                )}
              </div>

              {/* Top Trainers Leaderboard */}
              <div className={`${C.card} border rounded-2xl p-6`}>
                <div className="flex items-center gap-2 mb-5">
                  <Award className="w-4 h-4 text-[#FF6B00]" />
                  <h2 className={`text-sm font-bold ${C.heading}`}>AI Trainer Leaderboard</h2>
                  <span className={`ml-auto text-[10px] ${C.muted}`}>App activity</span>
                </div>
                {appData?.trainer_leaderboard?.length ? (
                  <div className="space-y-3">
                    {appData.trainer_leaderboard.slice(0, 5).map((t, i) => {
                      const maxWorkouts = appData.trainer_leaderboard[0]?.workouts ?? 1;
                      const pct = Math.round((t.workouts / maxWorkouts) * 100);
                      return (
                        <div key={t.name}>
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                              <span className={`text-xs font-black w-4 ${i === 0 ? "text-[#FF6B00]" : "text-gray-600"}`}>#{i + 1}</span>
                              <span className="text-sm text-gray-300">{t.name}</span>
                            </div>
                            <div className="flex items-center gap-3 text-xs">
                              <span className="text-[#FF6B00] font-bold">{t.workouts} workouts</span>
                              <span className="text-gray-600 hidden sm:inline">{t.avg_duration_minutes}m avg</span>
                            </div>
                          </div>
                          <div className="h-1 rounded-full bg-white/5">
                            <div
                              className="h-full rounded-full transition-all duration-700"
                              style={{ width: `${pct}%`, backgroundColor: i === 0 ? "#FF6B00" : i === 1 ? "#FFB347" : "#374151" }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-36 text-center gap-3">
                    <Dumbbell className="w-8 h-8 text-gray-700" />
                    <p className="text-gray-600 text-xs max-w-[200px]">Trainer data appears once the mobile app is live and sending events</p>
                  </div>
                )}
              </div>
            </div>

            {/* ══ CUSTOMER PURCHASE TABLE ═════════════════════════════════════ */}
            <div className={`${C.card} border rounded-2xl overflow-hidden mb-5`}>
              <div className={`px-6 py-4 border-b ${C.tableBorder} flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3`}>
                <div>
                    <h2 className={`text-base font-bold ${C.heading}`}>Historical Customer Ledger</h2>
                    <p className={`text-xs ${C.sub} mt-0.5`}>{waitlistEntries.length} legacy records · shown separately from Clover revenue</p>
                </div>
                <div className="relative">
                  <Search className={`absolute left-3 top-2.5 w-3.5 h-3.5 ${C.sub}`} />
                  <input
                    type="text"
                    placeholder="Filter by email or plan…"
                    value={waitlistSearch}
                    onChange={(e) => setWaitlistSearch(e.target.value)}
                    className={`${C.inputSearch} text-xs rounded-xl pl-9 pr-4 py-2.5 w-64 outline-none transition`}
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className={`border-b ${C.tableBorder} text-[10px] font-bold uppercase tracking-widest ${C.theadText}`}>
                      <th className="px-6 py-3 text-left">Email</th>
                      <th className="px-6 py-3 text-left hidden sm:table-cell">Phone</th>
                      <th className="px-6 py-3 text-left">Plan</th>
                      <th className="px-6 py-3 text-left">Amount</th>
                      <th className="px-6 py-3 text-left">Status</th>
                      <th className="px-6 py-3 text-left hidden lg:table-cell">Historical Ref</th>
                      <th className="px-6 py-3 text-left hidden md:table-cell">Date Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEntries.length ? filteredEntries.map((entry) => (
                      <tr key={entry.id} className={`border-b ${C.tableBorder} last:border-0 ${C.tableRow} transition-colors`}>
                        <td className="px-6 py-3.5">
                          <span className={`text-sm font-medium ${C.heading}`}>{entry.email}</span>
                        </td>
                        <td className="px-6 py-3.5 hidden sm:table-cell">
                          <span className="text-sm text-gray-500 font-mono">{entry.phone || <span className="text-gray-700 text-xs">—</span>}</span>
                        </td>
                        <td className="px-6 py-3.5">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            entry.tier === "two_year"
                              ? (adminDark ? "bg-orange-500/10 text-orange-300 border border-orange-500/20" : "bg-orange-100 text-orange-600 border border-orange-200")
                              : (adminDark ? "bg-[#FF6B00]/10 text-[#FF6B00] border border-[#FF6B00]/20" : "bg-orange-50 text-[#FF6B00] border border-[#FF6B00]/25")
                          }`}>
                            {formatPlan(entry.tier)}
                          </span>
                        </td>
                        <td className="px-6 py-3.5">
                          <span className="text-sm font-black text-[#FF6B00]">
                            {entry.tier === "one_month" ? "$1.99" : entry.tier === "early_access" ? "$4.99" : entry.tier === "two_year" ? "$44.99" : "—"}
                          </span>
                        </td>
                        <td className="px-6 py-3.5">
                          <div className="flex flex-col gap-1">
                            <span className={`flex items-center gap-1.5 text-xs font-bold ${
                              entry.payment_status === "paid" ? "text-green-500" : "text-yellow-500"
                            }`}>
                              {entry.payment_status === "paid"
                                ? <><CheckCircle className="w-3 h-3" /> Paid</>
                                : <><Clock className="w-3 h-3" /> Pending</>}
                            </span>
                            {entry.clover_session_id === "manual_early_access" && (
                              <span className={`text-[9px] ${C.badgeGoodwill} px-1.5 py-0.5 rounded-full w-fit`}>
                                goodwill
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-3.5 hidden lg:table-cell">
                          {entry.clover_session_id ? (
                            <span className={`text-[10px] font-mono ${C.muted} truncate max-w-[120px] block`}>
                              {entry.clover_session_id.slice(0, 20)}…
                            </span>
                          ) : (
                            <span className={`${C.muted} text-xs`}>—</span>
                          )}
                        </td>
                        <td className="px-6 py-3.5 hidden md:table-cell">
                          <span className="text-xs text-gray-500">
                            {new Date(entry.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                            <span className="text-gray-700 ml-1.5">
                              {new Date(entry.created_at).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </span>
                        </td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-gray-600 text-sm">
                          {waitlistSearch ? "No results match your filter" : "No waitlist entries yet — your first signups will appear here"}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ══ MONTHLY SUBSCRIBERS & PAYMENTS ══════════════════════════════ */}
            <div className={`${C.card} border rounded-2xl overflow-hidden mb-5`}>
              {/* Header */}
              <div className={`px-6 py-4 border-b ${C.tableBorder} flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4`}>
                <div>
                  <h2 className={`text-base font-bold ${C.heading} flex items-center gap-2`}>
                    <CreditCard className="w-4 h-4 text-[#FF6B00]" />
                    Memberships
                  </h2>
                  <p className={`text-xs ${C.sub} mt-0.5`}>
                    {p2pSubscribers.length} total · {p2pSubscribers.filter(s => s.clover_payment_method_id).length} with saved payment method
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search className={`absolute left-3 top-2.5 w-3.5 h-3.5 ${C.sub}`} />
                    <input
                      type="text"
                      placeholder="Filter subscribers…"
                      value={subscriberSearch}
                      onChange={(e) => setSubscriberSearch(e.target.value)}
                      className={`${C.inputSearch} text-xs rounded-xl pl-9 pr-4 py-2.5 w-48 outline-none transition`}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs ${C.sub} whitespace-nowrap`}>Amount $</span>
                    <input
                      type="number"
                      min="0.50"
                      step="0.01"
                      value={chargeAmountStr}
                      onChange={(e) => setChargeAmountStr(e.target.value)}
                      className={`${C.inputSearch} text-xs rounded-xl px-3 py-2.5 w-20 outline-none transition`}
                    />
                  </div>
                  <button
                    onClick={handleChargeAll}
                    disabled={chargingAll || p2pSubscribers.filter(s => s.clover_payment_method_id).length === 0}
                    className="flex items-center gap-2 px-4 py-2.5 bg-[#FF6B00] hover:bg-[#FF7A10] disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-[#FF6B00]/20 whitespace-nowrap"
                  >
                    {chargingAll ? (
                      <><span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Charging…</>
                    ) : (
                      <><Zap className="w-3.5 h-3.5" /> Charge All</>
                    )}
                  </button>
                </div>
              </div>

              {/* Charge result banner */}
              {chargeResult && (
                <div className={`px-6 py-3 border-b ${C.tableBorder} flex items-center gap-4 ${chargeResult.failed === -1 ? "bg-red-500/10" : "bg-green-500/10"}`}>
                  {chargeResult.failed === -1 ? (
                    <span className="text-red-400 text-xs font-bold flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5" /> Charge request failed — check API logs</span>
                  ) : (
                    <>
                      <span className="text-green-400 text-xs font-bold flex items-center gap-1.5"><CheckCircle className="w-3.5 h-3.5" /> {chargeResult.charged} charged</span>
                      {chargeResult.failed > 0 && <span className="text-red-400 text-xs font-bold">{chargeResult.failed} failed</span>}
                      {chargeResult.skipped_no_method > 0 && <span className={`text-xs ${C.muted}`}>{chargeResult.skipped_no_method} skipped (no card)</span>}
                    </>
                  )}
                  <button onClick={() => setChargeResult(null)} className={`ml-auto text-xs ${C.muted} hover:opacity-70`}>Dismiss</button>
                </div>
              )}

              {/* Subscriber table */}
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className={`border-b ${C.tableBorder} text-[10px] font-bold uppercase tracking-widest ${C.theadText}`}>
                      <th className="px-6 py-3 text-left">Name</th>
                      <th className="px-6 py-3 text-left">Email</th>
                      <th className="px-6 py-3 text-left hidden md:table-cell">Goal</th>
                      <th className="px-6 py-3 text-left">Card</th>
                      <th className="px-6 py-3 text-left hidden sm:table-cell">Joined</th>
                      <th className="px-6 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSubscribers.length ? filteredSubscribers.map((sub) => (
                      <tr key={sub.id} className={`border-b ${C.tableBorder} last:border-0 ${C.tableRow} transition-colors`}>
                        <td className="px-6 py-3.5">
                          <span className={`text-sm font-semibold ${C.heading}`}>
                            {`${sub.first_name} ${sub.last_name || ""}`.trim()}
                          </span>
                        </td>
                        <td className="px-6 py-3.5">
                          <span className={`text-xs ${C.sub}`}>{sub.email}</span>
                        </td>
                        <td className="px-6 py-3.5 hidden md:table-cell">
                          {sub.goal ? (
                            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${adminDark ? "bg-[#FF6B00]/10 text-[#FF6B00]" : "bg-orange-50 text-[#FF6B00]"}`}>
                              {sub.goal}
                            </span>
                          ) : <span className={`text-xs ${C.muted}`}>—</span>}
                        </td>
                        <td className="px-6 py-3.5">
                          {sub.card_last_four ? (
                            <span className={`text-xs font-mono font-bold ${C.heading} flex items-center gap-1.5`}>
                              <CreditCard className={`w-3.5 h-3.5 ${adminDark ? "text-gray-500" : "text-gray-400"}`} />
                              ••••&nbsp;{sub.card_last_four}
                              {sub.card_expiry_month && (
                                <span className={`text-[10px] font-normal ${C.muted} ml-1`}>{sub.card_expiry_month}/{String(sub.card_expiry_year).slice(-2)}</span>
                              )}
                            </span>
                          ) : (
                            <span className={`text-xs ${C.muted}`}>No card saved</span>
                          )}
                        </td>
                        <td className="px-6 py-3.5 hidden sm:table-cell">
                          <span className={`text-xs ${C.muted}`}>
                            {new Date(sub.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          {sub.clover_payment_method_id ? (
                            <button
                              onClick={() => handleChargeOne(sub)}
                              disabled={chargingId === sub.id || chargingAll}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-[11px] font-bold rounded-lg transition-colors ml-auto"
                            >
                              {chargingId === sub.id ? (
                                <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                              ) : (
                                <CreditCard className="w-3 h-3" />
                              )}
                              Charge
                            </button>
                          ) : (
                            <span className={`text-[10px] ${C.muted}`}>No method</span>
                          )}
                        </td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan={6} className={`px-6 py-12 text-center ${C.muted} text-sm`}>
                          {subscriberSearch ? "No subscribers match your filter" : "No subscribers yet — signups from the waitlist flow will appear here"}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ══ CHARGE LOG ═══════════════════════════════════════════════════ */}
            {chargeLog.length > 0 && (
              <div className={`${C.card} border rounded-2xl overflow-hidden mb-5`}>
                <div className={`px-6 py-4 border-b ${C.tableBorder}`}>
                  <h2 className={`text-base font-bold ${C.heading} flex items-center gap-2`}>
                    <DollarSign className="w-4 h-4 text-green-500" />
                    Payment Log
                  </h2>
                  <p className={`text-xs ${C.sub} mt-0.5`}>{chargeLog.length} charge events recorded</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className={`border-b ${C.tableBorder} text-[10px] font-bold uppercase tracking-widest ${C.theadText}`}>
                        <th className="px-6 py-3 text-left">Subscriber</th>
                        <th className="px-6 py-3 text-left">Amount</th>
                        <th className="px-6 py-3 text-left">Status</th>
                        <th className="px-6 py-3 text-left hidden lg:table-cell">Payment Ref</th>
                        <th className="px-6 py-3 text-left hidden sm:table-cell">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {chargeLog.map((log) => (
                        <tr key={log.id} className={`border-b ${C.tableBorder} last:border-0 ${C.tableRow} transition-colors`}>
                          <td className="px-6 py-3.5">
                            <div className={`text-sm font-medium ${C.heading}`}>{log.name || log.email}</div>
                            {log.name && <div className={`text-xs ${C.muted}`}>{log.email}</div>}
                          </td>
                          <td className="px-6 py-3.5">
                            <span className="text-sm font-black text-[#FF6B00]">${(log.amount_cents / 100).toFixed(2)}</span>
                          </td>
                          <td className="px-6 py-3.5">
                            {log.status === "charged" ? (
                              <span className={`flex items-center gap-1.5 text-xs font-bold text-green-500`}>
                                <CheckCircle className="w-3 h-3" /> Charged
                              </span>
                            ) : (
                              <div>
                                <span className={`flex items-center gap-1.5 text-xs font-bold text-red-400`}>
                                  <AlertCircle className="w-3 h-3" /> Failed
                                </span>
                                {log.error_message && <span className={`text-[10px] ${C.muted} block max-w-[200px] truncate`} title={log.error_message}>{log.error_message}</span>}
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-3.5 hidden lg:table-cell">
                            {log.payment_intent_id ? (
                              <span className={`text-[10px] font-mono ${C.muted}`}>{log.payment_intent_id.slice(0, 22)}…</span>
                            ) : <span className={`text-xs ${C.muted}`}>—</span>}
                          </td>
                          <td className="px-6 py-3.5 hidden sm:table-cell">
                            <span className={`text-xs ${C.muted}`}>
                              {new Date(log.charged_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                              <span className={`${C.muted} ml-1.5`}>{new Date(log.charged_at).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}</span>
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ══ BOTTOM ROW: ANALYTICS + WAITLIST + CLOVER ═══════════════════ */}
            <div className="grid lg:grid-cols-3 gap-5 mb-5">
              {/* Website Analytics */}
              <div className={`${C.card} border rounded-2xl p-6`}>
                <div className="flex items-center gap-2 mb-4">
                  <Globe className="w-4 h-4 text-blue-400" />
                  <h2 className={`text-sm font-bold ${C.heading}`}>Website Analytics</h2>
                </div>
                <div className="space-y-3">
                  {[
                    { label: "Daily Views", value: webAnalytics?.today_views?.toLocaleString() ?? "0", sub: `${webAnalytics?.total_page_views?.toLocaleString() ?? "0"} total`, icon: <Eye className="w-3.5 h-3.5" />, color: "text-blue-400" },
                    { label: "Daily Signups", value: webAnalytics?.today_signups?.toLocaleString() ?? "0", sub: null, icon: <Activity className="w-3.5 h-3.5" />, color: "text-green-400" },
                    { label: "Daily Purchases", value: webAnalytics?.today_purchases?.toLocaleString() ?? "0", sub: null, icon: <MousePointerClick className="w-3.5 h-3.5" />, color: "text-[#FF6B00]" },
                    { label: "Daily Conversion", value: `${webAnalytics?.today_conversion_rate ?? "0.0"}%`, sub: `${webAnalytics?.conversion_rate ?? "0.0"}% all-time`, icon: <TrendingUp className="w-3.5 h-3.5" />, color: "text-yellow-500" },
                  ].map((row) => (
                    <div key={row.label} className={`flex items-center justify-between py-2 border-b ${C.tableBorder} last:border-0`}>
                      <div className={`flex items-center gap-2 text-xs ${C.sub}`}>
                        <span className={row.color}>{row.icon}</span>
                        <div>
                          <div>{row.label}</div>
                          {row.sub && <div className={`text-[10px] ${C.muted}`}>{row.sub}</div>}
                        </div>
                      </div>
                      <span className={`text-sm font-black ${row.color}`}>{row.value}</span>
                    </div>
                  ))}
                </div>
                {webAnalytics?.by_page?.length ? (
                  <div className={`mt-4 pt-4 border-t ${C.tableBorder}`}>
                    <p className={`text-[10px] ${C.muted} uppercase tracking-widest mb-2`}>Top Pages</p>
                    {webAnalytics.by_page.map((p) => (
                      <div key={p.page} className="flex items-center justify-between text-xs py-1">
                        <span className={`${C.sub} truncate`}>{p.page || "/"}</span>
                        <span className={`${C.heading} font-bold`}>{p.views}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Waitlist Panel */}
              <div className={`${C.card} border rounded-2xl p-7`}>
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-8 h-8 rounded-lg bg-[#FF6B00]/10 flex items-center justify-center">
                    <Users className="w-4 h-4 text-[#FF6B00]" />
                  </div>
                  <div>
                    <h2 className={`text-base font-bold ${C.heading}`}>Waitlist</h2>
                    <p className={`text-xs ${C.muted} mt-0.5`}>Live member counts</p>
                  </div>
                  <span className="ml-auto flex items-center gap-1.5 text-xs text-[#FF6B00] bg-[#FF6B00]/10 border border-[#FF6B00]/20 px-2.5 py-1 rounded-full font-semibold">
                    <PulsingDot hex="#FF6B00" />
                    Live
                  </span>
                </div>
                <div className="space-y-1 mb-7">
                  {[
                    { label: "Total Members", value: waitlistStats?.total ?? 0, color: C.heading },
                    { label: "1 Month",        value: waitlistStats?.one_month ?? 0, color: "text-blue-500" },
                    { label: "Early Access",   value: waitlistStats?.early_access ?? 0, color: "text-[#FF6B00]" },
                    { label: "2-Year Access",  value: waitlistStats?.two_year ?? 0, color: "text-orange-500" },
                    { label: "Paid",           value: waitlistStats?.paid_total ?? 0, color: "text-green-500" },
                  ].map((row) => (
                    <div key={row.label} className={`flex items-center justify-between py-3.5 border-b ${C.tableBorder} last:border-0`}>
                      <span className={`text-sm font-medium ${C.sub}`}>{row.label}</span>
                      <span className={`text-2xl font-black ${row.color}`}>{row.value}</span>
                    </div>
                  ))}
                </div>
                <div>
                  <p className={`text-xs font-bold ${C.muted} uppercase tracking-widest mb-3`}>Latest Signups</p>
                  <div className="space-y-1">
                    {waitlistEntries.slice(0, 4).map((e) => (
                      <div key={e.id} className={`flex items-center justify-between py-3 border-b ${C.tableBorder} last:border-0`}>
                        <span className={`text-sm ${C.sub} truncate max-w-[240px]`}>{e.email}</span>
                        <div className="flex items-center gap-2.5 flex-shrink-0">
                          {e.payment_status === "paid" && <span className={`text-[10px] font-bold ${C.badgePaid} px-2 py-0.5 rounded-full`}>paid</span>}
                          <span className={`text-xs ${C.muted}`}>{timeAgo(e.created_at)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Clover Revenue */}
              <div className={`${C.card} border rounded-2xl p-7`}>
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4 text-green-500" />
                  </div>
                  <div>
                    <h2 className={`text-base font-bold ${C.heading}`}>Clover Revenue</h2>
                    <p className={`text-xs ${C.muted} mt-0.5`}>Live source for every new checkout</p>
                  </div>
                  {cloverRevenue?.live ? (
                    <span className="ml-auto flex items-center gap-1.5 text-xs text-green-400 bg-green-500/10 border border-green-500/20 px-2.5 py-1 rounded-full font-semibold">
                      <CheckCircle className="w-3 h-3" /> Connected
                    </span>
                  ) : (
                    <span className="ml-auto flex items-center gap-1.5 text-xs text-yellow-400 bg-yellow-500/10 border border-yellow-500/20 px-2.5 py-1 rounded-full font-semibold">
                      <AlertCircle className="w-3 h-3" /> Checking…
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  <button
                    onClick={() => setShowPurchaseModal(true)}
                    className={`w-full text-left rounded-xl p-4 ${C.stat} border border-green-500/15 hover:border-green-500/30 transition-all group`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <p className={`text-[10px] ${C.sub} uppercase tracking-widest`}>Live Clover Sales</p>
                      <ExternalLink className={`w-3 h-3 ${C.muted} group-hover:text-green-500 transition-colors`} />
                    </div>
                    <p className="text-3xl font-black text-green-500">{fmtMoney(cloverNetCents)}</p>
                    <p className={`text-xs ${C.muted} mt-1`}>Only successful, non-refunded payments count · view purchase history</p>
                  </button>

                  <div className={`rounded-xl p-4 ${C.stat} border border-[#FF6B00]/15`}>
                    <p className={`text-xs font-semibold ${C.sub} uppercase tracking-widest mb-2`}>Historical Starting Balance</p>
                    <p className="text-3xl font-black text-[#FF6B00]">{fmtMoney(historicalRevenueCents)}</p>
                    <p className={`text-xs ${C.muted} mt-1`}>Verified revenue collected before Clover became active</p>
                  </div>

                  <div className={`rounded-xl p-4 ${C.stat} border border-blue-500/15`}>
                    <p className={`text-xs font-semibold ${C.sub} uppercase tracking-widest mb-2`}>Lifetime Revenue</p>
                    <p className="text-3xl font-black text-blue-400">{fmtMoney(totalRevCents)}</p>
                    <p className={`text-xs ${C.muted} mt-1`}>
                      New successful Clover charges are added automatically when the Console refreshes.
                    </p>
                  </div>

                  <div className={`rounded-xl p-4 ${C.stat} border ${cloverRevenue?.clover.failed_charge_count ? "border-yellow-500/20" : "border-green-500/20"}`}>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className={`text-[10px] ${C.sub} uppercase tracking-widest mb-0.5`}>Clover Reconciliation</p>
                        <p className={`text-sm font-bold ${cloverRevenue?.clover.failed_charge_count ? "text-yellow-400" : "text-green-400"}`}>
                          {cloverRevenue?.clover.failed_charge_count
                            ? `${cloverRevenue.clover.failed_charge_count} failed attempt${cloverRevenue.clover.failed_charge_count === 1 ? "" : "s"} excluded`
                            : "All listed Clover attempts are reconciled"}
                        </p>
                      </div>
                      <RefreshCw className={`w-4 h-4 ${C.muted}`} />
                    </div>
                    <p className={`text-[10px] ${C.muted} mt-2`}>
                      Refunds reduce the live Clover contribution. Payment account and routing details are never displayed.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* ══ ADVANCED ANALYTICS TOGGLE ════════════════════════════════════ */}
            <div className={`${C.card} border rounded-2xl overflow-hidden`}>
              <button
                onClick={() => setShowAdvanced((v) => !v)}
                className={`w-full flex items-center justify-between px-6 py-4 ${adminDark ? "hover:bg-white/[0.02]" : "hover:bg-gray-50"} transition-colors`}
              >
                <div className="flex items-center gap-3">
                  <BarChart2 className={`w-4 h-4 ${C.muted}`} />
                  <span className={`text-sm font-bold ${C.heading}`}>Advanced Analytics</span>
                  <span className={`text-xs ${C.muted}`}>Web Intelligence · App Analytics · API Keys</span>
                </div>
                {showAdvanced ? <ChevronUp className={`w-4 h-4 ${C.muted}`} /> : <ChevronDown className={`w-4 h-4 ${C.muted}`} />}
              </button>

              <AnimatePresence>
                {showAdvanced && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className={`border-t ${C.tableBorder}`}>
                      {/* Sub-tabs */}
                      <div className={`flex gap-1 p-4 border-b ${C.tableBorder}`}>
                        {(["saas", "app", "keys"] as const).map((tab) => (
                          <button
                            key={tab}
                            onClick={() => setAdvancedTab(tab)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
                              advancedTab === tab
                                ? "bg-[#FF6B00] text-white"
                                : C.tabInactive
                            }`}
                          >
                            {tab === "saas" ? "Web Intelligence" : tab === "app" ? "App Analytics" : "API Keys"}
                          </button>
                        ))}
                      </div>

                      <div className="p-6">
                        {/* SaaS Layer */}
                        {advancedTab === "saas" && (
                          <div className="space-y-6">
                            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                              {[
                                {
                                  label: "Lifetime Revenue",
                                  value: revenueReady ? fmtMoney(totalRevCents) : "—",
                                  sub: "Verified pre-Clover revenue + live Clover sales",
                                  icon: <DollarSign className="w-4 h-4" />,
                                  color: "text-green-400",
                                },
                                {
                                  label: "Clover Purchases",
                                  value: cloverRevenue?.clover.successful_charge_count?.toString() ?? "—",
                                  sub: "Successful live Clover payments",
                                  icon: <Users className="w-4 h-4" />,
                                  color: "text-[#FF6B00]",
                                },
                                {
                                  label: "Live Clover Revenue",
                                  value: revenueReady ? fmtMoney(cloverGrossCents) : "—",
                                  sub: "Before refunds",
                                  icon: <Award className="w-4 h-4" />,
                                  color: C.heading,
                                },
                              ].map((s) => (
                                <div key={s.label} className={`${C.stat} border rounded-xl p-4`}>
                                  <div className="flex items-center justify-between mb-2">
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-gray-600">{s.label}</p>
                                    <div className="text-[#FF6B00]">{s.icon}</div>
                                  </div>
                                  <p className={`text-2xl font-black ${s.color}`}>{s.value}</p>
                                  {s.sub && <p className={`text-[10px] ${C.muted} mt-1`}>{s.sub}</p>}
                                </div>
                              ))}
                            </div>
                            {saasData?.revenue_by_plan?.length ? (
                              <div>
                                <h3 className={`text-sm font-bold ${C.heading} mb-3`}>Legacy Purchase Records</h3>
                                <div className="space-y-3">
                                  {saasData.revenue_by_plan.map((row) => {
                                    const max = Math.max(...saasData.revenue_by_plan.map((r) => parseFloat(r.revenue)));
                                    const pct = max > 0 ? Math.round((parseFloat(row.revenue) / max) * 100) : 0;
                                    const perUnit = (parseFloat(row.revenue) / row.count).toFixed(2);
                                    return (
                                      <div key={row.plan}>
                                        <div className="flex justify-between text-xs mb-1">
                                          <span className={C.sub}>{row.plan}</span>
                                          <span className="text-[#FF6B00] font-bold">
                                            {row.count > 1
                                              ? `${row.count} × $${perUnit} = $${parseFloat(row.revenue).toFixed(2)}`
                                              : `$${parseFloat(row.revenue).toFixed(2)}`}
                                          </span>
                                        </div>
                                        <div className={`h-1.5 rounded-full ${adminDark ? "bg-white/5" : "bg-gray-200"}`}>
                                          <div className="h-full rounded-full bg-[#FF6B00] shadow-[0_0_8px_rgba(255,107,0,0.4)] transition-all duration-700" style={{ width: `${pct}%` }} />
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            ) : null}
                          </div>
                        )}

                        {/* App Layer */}
                        {advancedTab === "app" && (
                          <div className="space-y-4">
                            {/* Header */}
                            <div className="flex items-center gap-2">
                              <Smartphone className="w-3.5 h-3.5 text-blue-400" />
                              <h3 className={`text-xs font-bold uppercase tracking-widest ${C.heading}`}>App Store Intelligence</h3>
                              <span className="ml-auto text-[10px] text-blue-400/60 border border-blue-500/20 px-2 py-0.5 rounded-full">Integration Ready</span>
                            </div>

                            {/* Top row: Downloads + Installs */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {[
                                { label: "Total Downloads", sub: "App Store + Google Play", icon: <TrendingUp className="w-4 h-4" />, color: "text-blue-400" },
                                { label: "Total Installs",   sub: "Active installations",   icon: <Smartphone className="w-4 h-4" />,  color: "text-blue-400" },
                              ].map((s) => (
                                <div key={s.label} className={`relative overflow-hidden ${C.stat} border rounded-xl p-5`}>
                                  <div className="absolute top-0 left-0 right-0 h-[1px] bg-blue-500/20" />
                                  <div className="flex items-center justify-between mb-3">
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500">{s.label}</p>
                                    <div className={s.color}>{s.icon}</div>
                                  </div>
                                  <p className={`text-3xl font-black ${C.heading} mb-1`}>—</p>
                                  <p className={`text-[10px] ${C.muted}`}>{s.sub}</p>
                                  <div className="mt-3 inline-flex items-center gap-1 text-[9px] text-blue-400/50 bg-blue-500/5 border border-blue-500/10 px-2 py-0.5 rounded-full">
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-400/40" />
                                    Awaiting app launch
                                  </div>
                                </div>
                              ))}
                            </div>

                            {/* Bottom row: Revenue (half-width) */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className={`relative overflow-hidden ${C.stat} border rounded-xl p-5`}>
                                <div className="absolute top-0 left-0 right-0 h-[1px] bg-green-500/20" />
                                <div className="flex items-center justify-between mb-3">
                                  <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500">App Store Revenue</p>
                                  <DollarSign className="w-4 h-4 text-green-400" />
                                </div>
                                <p className={`text-3xl font-black ${C.heading} mb-1`}>—</p>
                                <p className={`text-[10px] ${C.muted}`}>In-app purchases</p>
                                <div className="mt-3 inline-flex items-center gap-1 text-[9px] text-blue-400/50 bg-blue-500/5 border border-blue-500/10 px-2 py-0.5 rounded-full">
                                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400/40" />
                                  Awaiting app launch
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* API Keys */}
                        {advancedTab === "keys" && (
                          <div>
                            <div className="flex items-center gap-2 mb-4">
                              <Key className={`w-4 h-4 ${C.muted}`} />
                              <h3 className={`text-sm font-bold ${C.heading}`}>Developer API Keys</h3>
                            </div>
                            {apiKeys.length ? (
                              <div className="space-y-2">
                                {apiKeys.map((k) => (
                                  <div key={k.key_hash} className={`${C.stat} border rounded-xl p-4 flex items-center justify-between gap-4`}>
                                    <div>
                                      <p className={`text-sm font-bold ${C.heading}`}>{k.label}</p>
                                      <p className={`text-xs font-mono ${C.muted} mt-0.5`}>{k.key_hash}</p>
                                    </div>
                                    <div className="text-right flex-shrink-0">
                                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${k.scope === "admin" ? "bg-red-500/10 text-red-400" : "bg-blue-500/10 text-blue-400"}`}>
                                        {k.scope}
                                      </span>
                                      <p className={`text-[10px] ${C.muted} mt-1`}>
                                        {k.last_used_at ? `Used ${timeAgo(k.last_used_at)}` : "Never used"}
                                      </p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className={`${C.muted} text-sm text-center py-8`}>No API keys configured</p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </>
        )}
        {/* ══ AGENT BLACKOPS SECTION ════════════════════════════════════════ */}
        {adminSection === "agent" && (
          <div className="p-4 sm:p-6 space-y-5">
            <div className="flex items-center gap-3 mb-2">
              <img
                src={`${import.meta.env.BASE_URL}algo-army-logo-transparent.png`}
                alt="Algorithm Army"
                className="w-9 h-9 object-contain rounded-xl bg-white p-0.5 border border-gray-100"
              />
              <div>
                <h2 className={`text-base font-black ${C.heading}`}>Super Agent BlackOps</h2>
                <p className={`text-xs ${C.sub}`}>Observe · Learn · Fingerprint · 10X · Automate</p>
              </div>
            </div>
            <AgentBlackOps />
          </div>
        )}

          </div>{/* end content area */}
        </div>{/* end sidebar+content flex */}
      </div>
    </div>
  );
}
