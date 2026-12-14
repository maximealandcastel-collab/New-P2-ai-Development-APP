import { useState, useEffect, useCallback, useRef } from "react";
import TrainersModule from "@/components/TrainersModule";
import AgentBlackOps from "@/components/AgentBlackOps";
import TrainerContentWall from "@/components/TrainerContentWall";
import { requireApiAuth } from "@/lib/apiAuth";
import { P2P_API_BASE } from "@/lib/p2pApi";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import {
  Activity, DollarSign, Users, TrendingUp, RefreshCw, Star,
  Zap, Globe, Key, ChevronRight, ArrowUpRight, CreditCard,
  Mail, Phone, BarChart2, Smartphone, Shield, Clock,
  CheckCircle2, AlertCircle, Building2, Dumbbell, Stethoscope,
  Send, Flame, XCircle, UserCheck, Timer, Plus, Trash2,
  ToggleLeft, ToggleRight, Users2, Layers, UserPlus, Banknote, X, Bot, ArrowDownToLine, Film,
  Crown, Search,
} from "lucide-react";

const API = "/api";


// ─── helpers ─────────────────────────────────────────────────────────────────
function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function fmt(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

// ─── Enterprise Sales milestones ─────────────────────────────────────────────
const ENTERPRISE_MILESTONES = [
  { label: "First boutique client (annual)", target: 6_000,       display: "$6K"     },
  { label: "10 boutique gyms (annual)",      target: 60_000,      display: "$60K"    },
  { label: "$250K ARR",                      target: 250_000,     display: "$250K"   },
  { label: "$500K ARR",                      target: 500_000,     display: "$500K"   },
  { label: "$1M ARR",                        target: 1_000_000,   display: "$1.00M"  },
  { label: "$2M ARR goal",                   target: 2_000_000,   display: "$2.00M"  },
];

// ─── Donut Chart ─────────────────────────────────────────────────────────────
const DONUT_COLORS = ["#ff6b1a", "#06b6d4", "#a78bfa", "#22c55e", "#f59e0b", "#ec4899"];

function PlanDonut({ tiers, total }: {
  tiers: Array<{ plan: string; count: number; revenue_cents: number }>;
  total: number;
}) {
  const data = tiers.length > 0
    ? tiers.map((t, i) => ({ name: t.plan, value: t.count, color: DONUT_COLORS[i % DONUT_COLORS.length] }))
    : [{ name: "No data", value: 1, color: "rgba(255,107,26,0.15)" }];

  return (
    <div className="relative flex flex-col items-center">
      <div className="relative w-full" style={{ height: 160 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={72}
              paddingAngle={tiers.length > 1 ? 3 : 0}
              dataKey="value"
              strokeWidth={0}
            >
              {data.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Pie>
            {tiers.length > 0 && (
              <Tooltip
                formatter={(v: number, name: string) => [`${v} member${v !== 1 ? "s" : ""}`, name]}
                contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 11 }}
                itemStyle={{ color: "var(--foreground)" }}
              />
            )}
          </PieChart>
        </ResponsiveContainer>
        {/* Center label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <div className="text-2xl font-black text-foreground leading-none">{total}</div>
          <div className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mt-0.5">Members</div>
        </div>
      </div>
      {/* Legend */}
      {tiers.length > 0 && (
        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-1">
          {tiers.map((t, i) => (
            <div key={i} className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
              <span className="text-[10px] text-muted-foreground truncate max-w-[80px]">{t.plan}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

async function getToken(): Promise<string> {
  const headers = requireApiAuth();
  return headers.Authorization.replace(/^Bearer\s+/i, "");
}

async function adminGet(path: string) {
  const token = await getToken();
  const r = await fetch(`${API}/admin/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok) {
    throw new Error(`Founder dashboard request failed (${r.status})`);
  }
  const data = await r.json();
  if (data?.success === false) {
    throw new Error(data.error || `Founder dashboard request failed (${path})`);
  }
  return data;
}

async function portalGet(path: string) {
  const token = await getToken();
  const r = await fetch(path, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok) throw new Error(`Portal request failed (${r.status})`);
  return r.json();
}

function payloadOf(value: any): any {
  return value?.data && typeof value.data === "object" && !Array.isArray(value.data)
    ? value.data
    : value;
}

function finiteNumber(value: unknown, fallback = 0): number {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function stringValue(value: unknown, fallback = "0.00"): string {
  return value === null || value === undefined || value === "" ? fallback : String(value);
}

function arrayValue<T>(value: unknown): T[] {
  return Array.isArray(value) ? value : [];
}

function normalizeSaas(value: any): SaasData {
  const data = payloadOf(value) ?? {};
  const stats = data.stats ?? {};
  return {
    ...data,
    stats: {
      ...stats,
      total_subscriptions: finiteNumber(stats.total_subscriptions),
      revenue_this_month: stringValue(stats.revenue_this_month),
      total_revenue: stringValue(stats.total_revenue),
      total_revenue_cents: finiteNumber(stats.total_revenue_cents),
      revenue_this_month_cents: finiteNumber(stats.revenue_this_month_cents),
    },
    revenue_by_plan: arrayValue(data.revenue_by_plan),
    revenue_over_time: arrayValue(data.revenue_over_time),
    recent_subscriptions: arrayValue(data.recent_subscriptions),
  };
}

function normalizeClover(value: any): CloverData {
  const data = payloadOf(value) ?? {};
  return {
    ...data,
    available: stringValue(data.available),
    pending: stringValue(data.pending),
    available_cents: finiteNumber(data.available_cents),
    total_charged: stringValue(data.total_charged),
    total_charged_cents: finiteNumber(data.total_charged_cents),
    recent_charges: arrayValue(data.recent_charges),
    payout_schedule: data.payout_schedule && typeof data.payout_schedule === "object"
      ? data.payout_schedule
      : null,
    recent_payouts: arrayValue(data.recent_payouts),
  };
}

function normalizeCloverRevenue(value: any): CloverRevenueData | null {
  if (!value || typeof value !== "object") return null;
  const data = payloadOf(value) ?? {};
  const hasRevenueShape = ["total_revenue_cents", "total_charged_cents", "total_charged", "total_revenue"]
    .some(key => data[key] !== undefined && data[key] !== null);
  if (!hasRevenueShape && !data.clover) return null;
  const total = finiteNumber(
    data.total_revenue_cents,
    finiteNumber(
      data.total_charged_cents,
      Math.round(finiteNumber(data.total_charged ?? data.total_revenue) * 100),
    ),
  );
  return {
    ...data,
    live: Boolean(data.live),
    total_revenue_cents: total,
    current_customer_count: finiteNumber(data.current_customer_count),
    clover: {
      ...(data.clover ?? {}),
      successful_charge_count: finiteNumber(data.clover?.successful_charge_count),
      recent_charges: arrayValue(data.clover?.recent_charges),
    },
  };
}

function normalizeApp(value: any): AppData {
  const data = payloadOf(value) ?? {};
  const stats = data.stats ?? {};
  return {
    ...data,
    stats: {
      ...stats,
      total_workouts: finiteNumber(stats.total_workouts),
      active_sessions_today: finiteNumber(stats.active_sessions_today),
      calories_burned_today: finiteNumber(stats.calories_burned_today),
      avg_workout_minutes: finiteNumber(stats.avg_workout_minutes),
    },
    trainer_leaderboard: arrayValue(data.trainer_leaderboard),
  };
}

function normalizeMobileMetrics(value: any): MobileMetrics {
  const data = payloadOf(value) ?? {};
  const overview = data.overview ?? {};
  return {
    ...data,
    overview: {
      ...overview,
      totalUsers: finiteNumber(overview.totalUsers),
      activeMemberUsers: finiteNumber(overview.activeMemberUsers),
      activeTrainerProfiles: finiteNumber(overview.activeTrainerProfiles),
      liveUserCount: finiteNumber(overview.liveUserCount),
      todaySignups: finiteNumber(overview.todaySignups),
      weekSignups: finiteNumber(overview.weekSignups),
      monthSignups: finiteNumber(overview.monthSignups),
      verifiedUsers: finiteNumber(overview.verifiedUsers),
      unverifiedUsers: finiteNumber(overview.unverifiedUsers),
      activeSubscriptions: finiteNumber(overview.activeSubscriptions),
      adminBypassUsers: finiteNumber(overview.adminBypassUsers),
    },
    subscriptionBreakdown: arrayValue(data.subscriptionBreakdown),
    dailySignups: arrayValue(data.dailySignups),
    recentUsers: arrayValue(data.recentUsers),
  };
}

// ─── types ───────────────────────────────────────────────────────────────────
interface SaasData {
  stats: { total_subscriptions: number; revenue_this_month: string; total_revenue: string; total_revenue_cents: number; revenue_this_month_cents: number };
  revenue_by_plan: Array<{ plan: string; count: number; revenue: string; revenue_cents: number }>;
  revenue_over_time: Array<{ month: string; revenue: number; subscriptions: number }>;
  recent_subscriptions: Array<{ email: string; plan: string; amount_cents: number; created_at: string }>;
}

interface CloverData {
  available: string;
  pending: string;
  available_cents: number;
  total_charged: string;
  total_charged_cents: number;
  recent_charges: Array<{ id: string; amount: string; amount_cents: number; status: string; paid: boolean; email: string | null; description: string | null; created: string; card_last4: string | null; card_brand: string | null }>;
  payout_schedule: { interval: string } | null;
  recent_payouts: Array<{ id: string; amount: string; status: string; arrival_date: string }>;
}

interface CloverRevenueData {
  live: boolean;
  total_revenue_cents: number;
  current_customer_count: number;
  successful_charge_count: number;
  historical_pre_clover: {
    gross_cents: number;
    label: string;
    recorded_at: string;
  };
  clover: {
    successful_charge_count: number;
    recent_charges: Array<{ status: string; net_cents: number }>;
  };
}

interface ActivityEvent {
  type: string;
  label: string;
  meta: string | null;
  amount_cents: number;
  created_at: string;
}

interface WebAnalytics {
  total_page_views: number;
  today_views: number;
  today_signups: number;
  today_purchases: number;
  today_conversion_rate: string;
  by_page: Array<{ page: string; views: number }>;
}

interface LiveTickerStats {
  totalViews: number;
  liveUsers: number;
  trainerProfiles: number;
  updatedAt: string | null;
}

interface AppData {
  stats: { total_workouts: number; active_sessions_today: number; calories_burned_today: number; avg_workout_minutes: number };
  trainer_leaderboard: Array<{ name: string; workouts: number; total_calories: number; avg_duration_minutes: number }>;
}

interface MobileMetrics {
  overview: {
    totalUsers: number;
    activeMemberUsers: number;
    activeTrainerProfiles: number;
    liveUserCount: number;
    todaySignups: number;
    weekSignups: number;
    monthSignups: number;
    verifiedUsers: number;
    unverifiedUsers: number;
    activeSubscriptions: number;
    adminBypassUsers: number;
  };
  subscriptionBreakdown: Array<{ tier: string; count: number }>;
  dailySignups: Array<{ date: string; count: number }>;
  recentUsers: Array<{
    _id: string; email: string; role: string; isVerified: boolean;
    subscriptionTier: string; subscriptionEndDate: string | null; createdAt: string;
  }>;
}

interface ApiKey {
  id: string; label: string; scope: string; created_at: string; last_used_at: string | null; is_active: boolean;
}

interface EnterpriseKpis {
  total: number; boutique: number; franchise: number; medical: number;
  recent: Array<{ gym_name: string; manager_email: string; account_type: string; facility_size: string; created_at: string }>;
}

type AdvTab = "web" | "app" | "keys";

// ─── Tiny bar chart ──────────────────────────────────────────────────────────
function RevenueChart({ data }: { data: Array<{ month: string; revenue: number }> }) {
  const max = Math.max(...data.map(d => d.revenue), 0.01);
  return (
    <div className="flex items-end gap-2 h-24 w-full">
      {data.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1">
          <span className="text-[9px] font-bold text-[#ff6b1a]">
            {d.revenue > 0 ? `$${d.revenue.toFixed(2)}` : ""}
          </span>
          <div className="w-full rounded-t-md bg-[#ff6b1a]/15 relative overflow-hidden" style={{ height: `${Math.max((d.revenue / max) * 70, 4)}px` }}>
            <div className="absolute bottom-0 left-0 right-0 bg-[#ff6b1a] rounded-t-md" style={{ height: "50%" }} />
          </div>
          <span className="text-[9px] text-muted-foreground">{d.month}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function Overview() {
  const [saas, setSaas]       = useState<SaasData | null>(null);
  const [clover, setClover]   = useState<CloverData | null>(null);
  const [cloverRevenue, setCloverRevenue] = useState<CloverRevenueData | null>(null);
  const [activity, setAct]    = useState<ActivityEvent[]>([]);
  const [webA, setWebA]       = useState<WebAnalytics | null>(null);
  const [appA, setAppA]       = useState<AppData | null>(null);
  const [mobileMetrics, setMobileMetrics] = useState<MobileMetrics | null>(null);
  const [liveTicker, setLiveTicker] = useState<LiveTickerStats>({
    totalViews: 0,
    liveUsers: 0,
    trainerProfiles: 0,
    updatedAt: null,
  });
  const [mobileMetricsLoading, setMobileMetricsLoading] = useState(false);
  const [keys, setKeys]       = useState<ApiKey[]>([]);
  const [kpis, setKpis]       = useState<EnterpriseKpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");
  const [partialErrors, setPartialErrors] = useState<string[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoaded = useRef(false);
  const [advTab, setAdvTab]   = useState<AdvTab>("web");
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawMsg, setWithdrawMsg] = useState("");
  const [payoutInterval, setPayoutInterval] = useState<string>("manual");
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Enterprise Sales KPI slider state
  const [smallClients, setSmallClients] = useState(0);
  const [largeClients, setLargeClients] = useState(0);

  // Live demo gym owner stats
  type GymOwnerEntry = { id: number; username: string; gymName: string | null; email: string | null; accessExpiresAt: string | null; approvalStatus: string | null; createdAt: string | null };
  type PendingEntry = { id: number; username: string; gymName: string | null; email: string | null; cloverSessionId: string | null; approvalStatus: string | null; createdAt: string | null };
  const [gymOwnerStats, setGymOwnerStats] = useState<{ total: number; active: number; pending: number; recent: GymOwnerEntry[]; pendingList: PendingEntry[] } | null>(null);
  const [revoking, setRevoking] = useState<number | null>(null);
  const [approving, setApproving] = useState<number | null>(null);

  // ── Gym & Group Tracker state ──
  type FacilityTier = "small" | "large";
  type FacilityMode = "demo" | "active";
  interface Facility { id: number; name: string; tier: FacilityTier; logoUrl?: string; joinedAt: string; mode: FacilityMode }
  interface GroupMembership { id: number; name: string; memberCount: number; joinedAt: string }

  const FACILITY_PRICES: Record<FacilityTier, number> = { small: 7500, large: 60000 };
  const GROUP_PRICE_YR = 30;

  const [gymTrackerMode, setGymTrackerMode] = useState<FacilityMode>("demo");
  const [facilities, setFacilities] = useState<Facility[]>(() => {
    try { return JSON.parse(localStorage.getItem("p2p_facilities") || "[]"); } catch { return []; }
  });
  const [groups, setGroups] = useState<GroupMembership[]>(() => {
    try { return JSON.parse(localStorage.getItem("p2p_groups") || "[]"); } catch { return []; }
  });
  const [addFacForm, setAddFacForm] = useState({ name: "", tier: "small" as FacilityTier, logoUrl: "" });
  const [addGroupForm, setAddGroupForm] = useState({ name: "", memberCount: "1" });
  const [showAddFac, setShowAddFac] = useState(false);
  const [showAddGroup, setShowAddGroup] = useState(false);
  const [gymTrackerTab, setGymTrackerTab] = useState<"facilities" | "groups">("facilities");
  const [activeTab, setActiveTab] = useState<"payroll" | "outreach" | "revenue" | "trainers" | "facilities" | "analytics" | "agent" | "clients" | "content" | "users">("users");

  // ── Trainer roster from mobile backend ──
  interface TrainerRosterItem {
    _id: string; name: string; specialty: string; subscriberCount: number;
    profileImage?: string; introVideoUrl?: string;
    subscriptionPrice?: { paid: number; premium: number };
    isDefault?: boolean; trainingStyleTags?: string[];
  }
  interface TrainerContentItem {
    _id: string; title: string; videoUrl: string; thumbnailUrl?: string;
    durationSeconds?: number; isPublished?: boolean; contentType?: string;
  }
  const [trainerRoster, setTrainerRoster] = useState<TrainerRosterItem[]>([]);
  const [trainerRosterLoading, setTrainerRosterLoading] = useState(false);
  const [trainerVideoModal, setTrainerVideoModal] = useState<TrainerRosterItem | null>(null);
  const [trainerVideos, setTrainerVideos] = useState<TrainerContentItem[]>([]);
  const [trainerVideosLoading, setTrainerVideosLoading] = useState(false);
  const [introVideoEdit, setIntroVideoEdit] = useState<Record<string, string>>({});
  const [introVideoSaving, setIntroVideoSaving] = useState<string | null>(null);
  const [newVideoForm, setNewVideoForm] = useState({ title: "", videoUrl: "", thumbnailUrl: "", durationSeconds: "" });
  const [newVideoSaving, setNewVideoSaving] = useState(false);

  const APP_API = P2P_API_BASE;

  useEffect(() => {
    setTrainerRosterLoading(true);
    fetch(`${APP_API}/trainer?page=1&limit=20`)
      .then(r => r.json())
      .then(j => setTrainerRoster(j.data?.trainers ?? j.trainers ?? j.data ?? []))
      .catch(() => {})
      .finally(() => setTrainerRosterLoading(false));
  }, []);

  // Open video modal for a trainer
  function openVideoModal(t: TrainerRosterItem) {
    setTrainerVideoModal(t);
    setIntroVideoEdit(prev => ({ ...prev, [t._id]: t.introVideoUrl ?? "" }));
    setTrainerVideos([]);
    setNewVideoForm({ title: "", videoUrl: "", thumbnailUrl: "", durationSeconds: "" });
    setTrainerVideosLoading(true);
    fetch(`${APP_API}/content?trainerId=${t._id}&limit=50`)
      .then(r => r.json())
      .then(j => setTrainerVideos(j.data?.content ?? j.content ?? j.data ?? []))
      .catch(() => {})
      .finally(() => setTrainerVideosLoading(false));
  }

  function closeVideoModal() { setTrainerVideoModal(null); setTrainerVideos([]); }

  async function saveIntroVideo(trainerId: string) {
    setIntroVideoSaving(trainerId);
    try {
      const res = await fetch(`${APP_API}/trainer/${trainerId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...requireApiAuth() },
        body: JSON.stringify({ introVideoUrl: introVideoEdit[trainerId] ?? "" }),
      });
      const data = await res.json();
      if (res.ok) {
        setTrainerRoster(prev => prev.map(t =>
          t._id === trainerId ? { ...t, introVideoUrl: introVideoEdit[trainerId] } : t
        ));
        if (trainerVideoModal?._id === trainerId) {
          setTrainerVideoModal(prev => prev ? { ...prev, introVideoUrl: introVideoEdit[trainerId] } : null);
        }
      } else {
        alert(data?.message ?? "Failed to save intro video");
      }
    } catch { alert("Network error saving intro video"); }
    finally { setIntroVideoSaving(null); }
  }

  async function addTrainerVideo() {
    if (!trainerVideoModal || !newVideoForm.title || !newVideoForm.videoUrl) return;
    setNewVideoSaving(true);
    try {
      const res = await fetch(`${APP_API}/content/admin-create`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...requireApiAuth() },
        body: JSON.stringify({
          trainerId: trainerVideoModal._id,
          title: newVideoForm.title,
          videoUrl: newVideoForm.videoUrl,
          thumbnailUrl: newVideoForm.thumbnailUrl || undefined,
          durationSeconds: newVideoForm.durationSeconds ? parseInt(newVideoForm.durationSeconds) : undefined,
          contentType: "video",
          audience: "community",
          isPublished: true,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const created = data.data?.content ?? data.content ?? data.data ?? data;
        setTrainerVideos(prev => [created, ...prev]);
        setNewVideoForm({ title: "", videoUrl: "", thumbnailUrl: "", durationSeconds: "" });
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err?.message ?? "Failed to add video");
      }
    } catch { alert("Network error adding video"); }
    finally { setNewVideoSaving(false); }
  }

  // ── CEO's Clients module ──
  type ConsultClient = {
    id: string; name: string; email: string; phone?: string;
    meetingDate: string; meetingTime: string; notes?: string;
    status: "scheduled" | "completed" | "cancelled";
    createdAt: string;
  };
  type PricingClient = {
    id: string; name: string; email: string; phone?: string;
    tier: "$19.99" | "$99.99" | "$989.99"; joinedAt: string; notes?: string;
  };

  const [consultClients, setConsultClients] = useState<ConsultClient[]>(() => {
    try { return JSON.parse(localStorage.getItem("ceo_consult_clients") || "[]"); } catch { return []; }
  });
  const [pricingClients, setPricingClients] = useState<PricingClient[]>(() => {
    try { return JSON.parse(localStorage.getItem("ceo_pricing_clients") || "[]"); } catch { return []; }
  });

  const [ceoClientsTab, setCeoClientsTab] = useState<"meetings" | "pricing">("meetings");

  // ── Users tab state ──────────────────────────────────────────────────────────
  type UserFilter = "all" | "today" | "week" | "month" | "active_subs" | "verified" | "unverified";
  interface AppUser {
    _id: string; firstName?: string; lastName?: string; email: string;
    role: string; isVerified: boolean; isDeleted?: boolean;
    subscriptionTier?: string; subscriptionEndDate?: string;
    createdAt: string; profilePicture?: string; phoneNumber?: string;
  }
  const [userSide, setUserSide]       = useState<"trainer" | "user">("user");

  // Listen for view-switch events from the AppShell header toggle
  useEffect(() => {
    function onViewSwitch(e: Event) {
      const side = (e as CustomEvent<{ side: "user" | "admin" }>).detail.side;
      setActiveTab("users");
      setUserSide("user");
    }
    window.addEventListener("p2p:viewSwitch", onViewSwitch);
    return () => window.removeEventListener("p2p:viewSwitch", onViewSwitch);
  }, []);

  const [userFilter, setUserFilter]   = useState<UserFilter>("all");
  const [userSearch, setUserSearch]   = useState("");
  const [userPage, setUserPage]       = useState(1);
  const [users, setUsers]             = useState<AppUser[]>([]);
  const [userTotal, setUserTotal]     = useState(0);
  const [userPages, setUserPages]     = useState(1);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersLive, setUsersLive]     = useState(true);
  const [usersLastRefresh, setUsersLastRefresh] = useState<Date | null>(null);
  const [userActionBusy, setUserActionBusy] = useState<string | null>(null);
  const [userMetrics, setUserMetrics] = useState<any>(null);

  // Catalog state (user-side experience preview)
  interface CatalogTrainer {
    _id: string; name: string; specialty: string; bio?: string; gender?: string;
    profileImage?: string; rating?: number; yearsExperience?: number;
    trainingStyleTags?: string[]; subscriberCount?: number;
    subscriptionPrice?: { free?: boolean; paid?: number };
  }
  interface ContentItem {
    _id: string; title: string; videoUrl?: string; thumbnailUrl?: string;
    durationSeconds?: number; contentType?: string; trainerId?: string;
  }
  const [catalogTrainers, setCatalogTrainers]   = useState<CatalogTrainer[]>([]);
  const [catalogTotal, setCatalogTotal]         = useState(0);
  const [catalogPage, setCatalogPage]           = useState(1);
  const [catalogSpecialty, setCatalogSpecialty] = useState("all");
  const [catalogGender, setCatalogGender]       = useState("all");
  const [catalogSearch, setCatalogSearch]       = useState("");
  const [catalogLoading, setCatalogLoading]     = useState(false);
  const [contentFeed, setContentFeed]           = useState<ContentItem[]>([]);
  const [contentLoading, setContentLoading]     = useState(false);

  const fetchCatalog = useCallback(async (specialty: string, gender: string, page: number, search: string) => {
    setCatalogLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "24", catalogOnly: "true" });
      if (specialty !== "all") params.set("specialty", specialty);
      if (gender !== "all")    params.set("gender", gender);
      if (search.trim())       params.set("search", search.trim());
      const res = await fetch(`${APP_API}/trainer?${params}`);
      const j = await res.json();
      const candidate = j.data?.trainers ?? j.trainers ?? j.data;
      const list = arrayValue<CatalogTrainer>(candidate);
      setCatalogTrainers(list);
      setCatalogTotal(j.data?.pagination?.totalData ?? j.data?.total ?? list.length);
    } catch {}
    finally { setCatalogLoading(false); }
  }, []);

  const fetchContentFeed = useCallback(async () => {
    setContentLoading(true);
    try {
      const res = await fetch(`${APP_API}/content/feed?page=1&limit=12`);
      const j = await res.json();
      const data = payloadOf(j);
      const content = Array.isArray(data)
        ? data
        : Array.isArray(data?.content)
          ? data.content
          : [
              ...arrayValue<ContentItem>(data?.community),
              ...arrayValue<ContentItem>(data?.trainer),
            ];
      setContentFeed(content);
    } catch {}
    finally { setContentLoading(false); }
  }, []);

  const fetchUsers = useCallback(async (filter: UserFilter, page: number) => {
    setUsersLoading(true);
    try {
      const res = await fetch(
        `${APP_API}/admin/users?filter=${filter}&page=${page}&limit=50`,
        { headers: requireApiAuth() }
      );
      const j = await res.json();
      setUsers(j.data?.users ?? []);
      setUserTotal(j.data?.total ?? 0);
      setUserPages(j.data?.pages ?? 1);
      setUsersLastRefresh(new Date());
    } catch {}
    finally { setUsersLoading(false); }
  }, []);

  const fetchUserMetrics = useCallback(async () => {
    try {
      const res = await fetch(`${APP_API}/admin/metrics`, { headers: requireApiAuth() });
      const j = await res.json();
      setUserMetrics(j.data ?? j);
    } catch {}
  }, []);

  // Fetch when tab opens or filter/page changes
  useEffect(() => {
    if (activeTab !== "users") return;
    fetchUsers(userFilter, userPage);
    fetchUserMetrics();
  }, [activeTab, userFilter, userPage, fetchUsers, fetchUserMetrics]);

  // Live refresh every 30 s
  useEffect(() => {
    if (activeTab !== "users" || !usersLive) return;
    const id = setInterval(() => {
      fetchUsers(userFilter, userPage);
      fetchUserMetrics();
    }, 30_000);
    return () => clearInterval(id);
  }, [activeTab, usersLive, userFilter, userPage, fetchUsers, fetchUserMetrics]);

  async function userAction(userId: string, endpoint: string, body: object, optimistic: (u: AppUser) => AppUser) {
    setUserActionBusy(userId);
    try {
      const res = await fetch(`${APP_API}/admin/users/${userId}/${endpoint}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...requireApiAuth() },
        body: JSON.stringify(body),
      });
      if (res.ok) setUsers(prev => prev.map(u => u._id === userId ? optimistic(u) : u));
      else { const e = await res.json().catch(()=>({})); alert(e.message ?? "Action failed"); }
    } catch { alert("Network error"); }
    finally { setUserActionBusy(null); }
  }

  // Consult form
  const [showAddConsult, setShowAddConsult] = useState(false);
  const [consultForm, setConsultForm] = useState({ name: "", email: "", phone: "", meetingDate: "", meetingTime: "", notes: "" });

  // Pricing form
  const [showAddPricing, setShowAddPricing] = useState(false);
  const [pricingForm, setPricingForm] = useState({ name: "", email: "", phone: "", tier: "$19.99" as PricingClient["tier"], notes: "" });

  function saveConsultClient() {
    if (!consultForm.name.trim() || !consultForm.email.trim()) return;
    const newClient: ConsultClient = {
      id: Date.now().toString(),
      name: consultForm.name.trim(),
      email: consultForm.email.trim(),
      phone: consultForm.phone.trim(),
      meetingDate: consultForm.meetingDate,
      meetingTime: consultForm.meetingTime,
      notes: consultForm.notes.trim(),
      status: "scheduled",
      createdAt: new Date().toISOString(),
    };
    const updated = [newClient, ...consultClients];
    setConsultClients(updated);
    localStorage.setItem("ceo_consult_clients", JSON.stringify(updated));
    setConsultForm({ name: "", email: "", phone: "", meetingDate: "", meetingTime: "", notes: "" });
    setShowAddConsult(false);
  }

  function updateConsultStatus(id: string, status: ConsultClient["status"]) {
    const updated = consultClients.map(c => c.id === id ? { ...c, status } : c);
    setConsultClients(updated);
    localStorage.setItem("ceo_consult_clients", JSON.stringify(updated));
  }

  function deleteConsultClient(id: string) {
    const updated = consultClients.filter(c => c.id !== id);
    setConsultClients(updated);
    localStorage.setItem("ceo_consult_clients", JSON.stringify(updated));
  }

  function savePricingClient() {
    if (!pricingForm.name.trim() || !pricingForm.email.trim()) return;
    const newClient: PricingClient = {
      id: Date.now().toString(),
      name: pricingForm.name.trim(),
      email: pricingForm.email.trim(),
      phone: pricingForm.phone.trim(),
      tier: pricingForm.tier,
      joinedAt: new Date().toISOString(),
      notes: pricingForm.notes.trim(),
    };
    const updated = [newClient, ...pricingClients];
    setPricingClients(updated);
    localStorage.setItem("ceo_pricing_clients", JSON.stringify(updated));
    setPricingForm({ name: "", email: "", phone: "", tier: "$19.99", notes: "" });
    setShowAddPricing(false);
  }

  function deletePricingClient(id: string) {
    const updated = pricingClients.filter(c => c.id !== id);
    setPricingClients(updated);
    localStorage.setItem("ceo_pricing_clients", JSON.stringify(updated));
  }

  function formatMeetingDateTime(date: string, time: string) {
    if (!date) return "—";
    try {
      const d = new Date(`${date}T${time || "00:00"}`);
      return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })
        + (time ? ` · ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })}` : "");
    } catch { return date; }
  }

  // ── Employee Payroll module ──
  type Employee = {
    id: string;
    name: string;
    role: string;
    initials: string;
    color: string;
    amount: string;
    sent: boolean;
    sentMsg: string;
  };
  const [employees, setEmployees] = useState<Employee[]>([
    { id: "keith_hibbs", name: "Keith Hibbs", role: "Content Partner", initials: "KH", color: "#1a6fff", amount: "2000", sent: false, sentMsg: "" },
  ]);
  const [showAddEmp, setShowAddEmp] = useState(false);
  const [newEmpName, setNewEmpName] = useState("");
  const [newEmpRole, setNewEmpRole] = useState("");
  const [transferringIds, setTransferringIds] = useState<Set<string>>(new Set());

  function updateEmpAmount(id: string, val: string) {
    setEmployees(prev => prev.map(e => e.id === id ? { ...e, amount: val.replace(/[^0-9.]/g, "") } : e));
  }

  async function sendToEmployee(id: string) {
    const emp = employees.find(e => e.id === id);
    if (!emp) return;
    const amt = parseFloat(emp.amount) || 0;

    // Immediately unlock Keith's dashboard (approval signal)
    if (id === "keith_hibbs") {
      localStorage.setItem("keith_approved", "true");
      setKeithPaid(true);
    }

    // Show spinner on the row
    setTransferringIds(prev => new Set(prev).add(id));

    try {
      const sentMsg = `✓ $${amt.toLocaleString()} approved — payment processing is managed through Clover.`;
      if (id === "keith_hibbs") setKeithMsg(sentMsg);
      setEmployees(prev => prev.map(e => e.id !== id ? e : { ...e, sent: true, sentMsg }));
    } catch {
      const sentMsg = `✓ $${amt.toLocaleString()} approved — employee must connect their bank to receive funds.`;
      if (id === "keith_hibbs") setKeithMsg(sentMsg);
      setEmployees(prev => prev.map(e => e.id !== id ? e : { ...e, sent: true, sentMsg }));
    } finally {
      setTransferringIds(prev => { const s = new Set(prev); s.delete(id); return s; });
    }
  }

  function resetEmployee(id: string) {
    setEmployees(prev => prev.map(e => {
      if (e.id !== id) return e;
      if (e.id === "keith_hibbs") {
        localStorage.removeItem("keith_approved");
        setKeithPaid(false);
        setKeithMsg("");
      }
      return { ...e, sent: false, sentMsg: "" };
    }));
  }
  function addEmployee() {
    if (!newEmpName.trim()) return;
    const words = newEmpName.trim().split(" ");
    const initials = words.length >= 2 ? words[0][0] + words[words.length - 1][0] : newEmpName.slice(0, 2);
    const colors = ["#7c3aed", "#059669", "#dc2626", "#d97706", "#0891b2"];
    setEmployees(prev => [...prev, {
      id: `emp_${Date.now()}`,
      name: newEmpName.trim(),
      role: newEmpRole.trim() || "Team Member",
      initials: initials.toUpperCase(),
      color: colors[prev.length % colors.length],
      amount: "",
      sent: false,
      sentMsg: "",
    }]);
    setNewEmpName("");
    setNewEmpRole("");
    setShowAddEmp(false);
  }
  function removeEmployee(id: string) {
    if (id === "keith_hibbs") return;
    setEmployees(prev => prev.filter(e => e.id !== id));
  }

  // ── Keith approval state (used by employee payroll) ──
  const [keithPaid, setKeithPaid] = useState(false);
  const [keithMsg, setKeithMsg] = useState("");
  const [keithDepositsConfirmed, setKeithDepositsConfirmed] = useState(false);
  const [confirmingDeposits, setConfirmingDeposits] = useState(false);
  const [withdrawalRequests, setWithdrawalRequests] = useState<{ key: string; amount: number; note: string; status: string; requestedAt: string }[]>([]);
  const [reviewingKey, setReviewingKey] = useState<string | null>(null);

  useEffect(() => {
    Promise.resolve();
  }, []);

  async function reviewRequest(key: string, status: "approved" | "denied") {
    setReviewingKey(key);
    try {
      await Promise.resolve();
      setWithdrawalRequests(prev => prev.map(r => r.key === key ? { ...r, status } : r));
    } catch {}
    setReviewingKey(null);
  }

  async function confirmKeithDeposits() {
    setConfirmingDeposits(true);
    try {
      await Promise.resolve();
      setKeithDepositsConfirmed(true);
      // Notify Keith by SMS
      await fetch(`${API}/sms/send-keith`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: "+15748509290",
          message: "Hi Keith! 🎉 Great news — your Western Union deposit of $375 has been received and verified by P2P FitTech AI. You are now eligible to request a withdrawal of up to $1,000. Log in to your dashboard to submit your request. — P2P FitTech AI",
        }),
      });
    } catch {}
    setConfirmingDeposits(false);
  }

  const saveFacilities = (next: Facility[]) => { setFacilities(next); localStorage.setItem("p2p_facilities", JSON.stringify(next)); };
  const saveGroups = (next: GroupMembership[]) => { setGroups(next); localStorage.setItem("p2p_groups", JSON.stringify(next)); };

  const addFacility = () => {
    if (!addFacForm.name.trim()) return;
    const next: Facility[] = [...facilities, {
      id: Date.now(), name: addFacForm.name.trim(), tier: addFacForm.tier,
      logoUrl: addFacForm.logoUrl.trim() || undefined, joinedAt: new Date().toISOString(), mode: gymTrackerMode,
    }];
    saveFacilities(next);
    setAddFacForm({ name: "", tier: "small", logoUrl: "" });
    setShowAddFac(false);
  };

  const removeFacility = (id: number) => saveFacilities(facilities.filter(f => f.id !== id));

  const addGroup = () => {
    if (!addGroupForm.name.trim()) return;
    const next: GroupMembership[] = [...groups, {
      id: Date.now(), name: addGroupForm.name.trim(),
      memberCount: Math.max(1, parseInt(addGroupForm.memberCount) || 1),
      joinedAt: new Date().toISOString(),
    }];
    saveGroups(next);
    setAddGroupForm({ name: "", memberCount: "1" });
    setShowAddGroup(false);
  };

  const removeGroup = (id: number) => saveGroups(groups.filter(g => g.id !== id));

  // Email blast state
  const [blastKpi, setBlastKpi] = useState<{ enterprise_high_total: number; enterprise_low_total: number; app_leads_total: number; campaigns_sent: number } | null>(null);
  const [recentCampaigns, setRecentCampaigns] = useState<Array<{ id: number; segment: string; template_name: string; recipient_count: number; sent_count: number; status: string; created_at: string }>>([]);
  const [blasting, setBlasting] = useState<string | null>(null);
  const [blastMsg, setBlastMsg] = useState<string>("");

  // Monthly invoice blast state
  const [invoiceAmount, setInvoiceAmount] = useState("19.99");
  const [invoiceBlasting, setInvoiceBlasting] = useState(false);
  const [invoiceMsg, setInvoiceMsg] = useState("");

  // Website subscriber state
  interface WebSubscriber { id: number; email: string; name: string | null; source: string; is_new: boolean; created_at: string }
  interface SubBlast { id: number; subject: string; message: string; blast_type: string; recipient_count: string; status: string; created_at: string }
  const [subscribers, setSubscribers] = useState<WebSubscriber[]>([]);
  const [subBlasts, setSubBlasts] = useState<SubBlast[]>([]);
  const [subNewCount, setSubNewCount] = useState(0);
  const [subBlastSubject, setSubBlastSubject] = useState("");
  const [subBlastMsg, setSubBlastMsg] = useState("");
  const [subBlastType, setSubBlastType] = useState("announcement");
  const [subBlasting, setSubBlasting] = useState(false);
  const [subBlastFeedback, setSubBlastFeedback] = useState("");
  const [subMarkingRead, setSubMarkingRead] = useState(false);

  const loadAll = useCallback(async () => {
    if (!hasLoaded.current) setLoading(true);
    setRefreshing(true);
    setError("");
    const labels = [
      "subscription analytics", "Clover revenue", "activity", "web analytics",
      "app analytics", "API keys", "enterprise signups", "enterprise KPIs",
      "campaigns", "gym owners", "subscribers", "mobile metrics",
      "public website views", "public live users",
    ];
    try {
      const results = await Promise.allSettled([
        adminGet("saas"),
        adminGet("clover-revenue"),
        adminGet("activity"),
        adminGet("web-analytics"),
        adminGet("app"),
        adminGet("keys"),
        portalGet(`${API}/enterprise/signup-kpis`),
        portalGet(`${API}/enterprise/kpi`),
        portalGet(`${API}/enterprise/campaigns`),
        portalGet(`${API}/gym-owner/stats`),
        (async () => {
          const token = await getToken();
          const r = await fetch(`${API}/subscribers/admin`, { headers: { Authorization: `Bearer ${token}` } });
          if (!r.ok) throw new Error(`Subscribers request failed (${r.status})`);
          return r.json();
        })(),
        // Founder and mobile-backend sessions are intentionally separate.
        // Only request mobile metrics when a real P2P backend session exists.
        (async () => {
          const mobileToken = sessionStorage.getItem("p2p_backend_jwt");
          if (!mobileToken) return null;
          const r = await fetch(`${P2P_API_BASE}/admin/metrics`, {
            headers: { Authorization: `Bearer ${mobileToken}` },
          });
          if (!r.ok) throw new Error(`Mobile metrics request failed (${r.status})`);
          const j = await r.json();
          return j.success ? j.data : null;
        })(),
        (async () => {
          const r = await fetch(`${API}/analytics/saas/public-stats`);
          if (!r.ok) throw new Error(`Public website views request failed (${r.status})`);
          return r.json();
        })(),
        (async () => {
          const r = await fetch(`${P2P_API_BASE}/public/stats`);
          if (!r.ok) throw new Error(`Public live users request failed (${r.status})`);
          return r.json();
        })(),
      ]);
      const valueAt = (index: number) => {
        const result = results[index];
        return result.status === "fulfilled" ? result.value : null;
      };
      const failed = results.flatMap((result, index) => result.status === "rejected" ? [labels[index]] : []);
      setPartialErrors(failed);

      const saasD = valueAt(0);
      const cloverD = valueAt(1);
      const actD = valueAt(2);
      const webD = valueAt(3);
      const appD = valueAt(4);
      const keysD = valueAt(5);
      const kpisD = valueAt(6);
      const blastKpiD = valueAt(7);
      const campaignsD = valueAt(8);
      const gymStatsD = valueAt(9);
      const subD = valueAt(10);
      const mobileD = valueAt(11);
      const publicViewsD = valueAt(12);
      const publicUsersD = valueAt(13);

      // Update each section independently. A stale/good section stays visible
      // when an unrelated endpoint is unavailable during a refresh.
      if (saasD) setSaas(normalizeSaas(saasD));
      if (cloverD) {
        setClover(normalizeClover(cloverD));
        setCloverRevenue(normalizeCloverRevenue(cloverD));
      }
      if (actD) {
        const data = payloadOf(actD);
        setAct(arrayValue<ActivityEvent>(Array.isArray(data) ? data : data?.events));
      }
      if (webD) {
        const data = payloadOf(webD) ?? {};
        setWebA({ ...data, by_page: arrayValue(data.by_page) });
      }
      if (appD) {
        setAppA(normalizeApp(appD));
      }
      if (keysD) {
        const data = payloadOf(keysD);
        setKeys(arrayValue<ApiKey>(Array.isArray(data) ? data : data?.keys));
      }
      if (kpisD) {
        const data = payloadOf(kpisD) ?? {};
        setKpis({ ...data, recent: arrayValue(data.recent) });
      }
      if (mobileD) setMobileMetrics(normalizeMobileMetrics(mobileD));
      if (publicViewsD || publicUsersD) {
        const viewsData = payloadOf(publicViewsD) ?? publicViewsD ?? {};
        const usersData = payloadOf(publicUsersD) ?? publicUsersD ?? {};
        setLiveTicker((previous) => ({
          totalViews: publicViewsD
            ? finiteNumber(viewsData.total_page_views)
            : previous.totalViews,
          liveUsers: publicUsersD
            ? finiteNumber(usersData.liveUserCount)
            : previous.liveUsers,
          trainerProfiles: publicUsersD
            ? finiteNumber(usersData.activeTrainerProfiles)
            : previous.trainerProfiles,
          updatedAt:
            usersData.updatedAt ??
            viewsData.updated_at ??
            previous.updatedAt,
        }));
      }
      if (blastKpiD) setBlastKpi(payloadOf(blastKpiD));
      if (campaignsD) setRecentCampaigns(arrayValue<any>(payloadOf(campaignsD)?.campaigns).slice(0, 5));
      if (gymStatsD) {
        const data = payloadOf(gymStatsD) ?? {};
        setGymOwnerStats({
          ...data,
          recent: arrayValue(data.recent),
          pendingList: arrayValue(data.pendingList),
        });
      }
      if (subD) {
        const data = payloadOf(subD) ?? {};
        setSubscribers(arrayValue(data.subscribers));
        setSubNewCount(finiteNumber(data.new_count));
        setSubBlasts(arrayValue(data.blasts));
      }
      const cloverPayload = payloadOf(cloverD);
      if (cloverPayload?.payout_schedule?.interval) setPayoutInterval(cloverPayload.payout_schedule.interval);

      if (results.some(result => result.status === "fulfilled")) setLastUpdated(new Date());
      if (failed.length === labels.length) {
        setError("Dashboard data is temporarily unavailable. Retry to reconnect.");
      }
    } catch (e: any) {
      // Promise.allSettled should prevent a single request from reaching this
      // path, but retain a visible recovery action for unexpected failures.
      console.error("[P2P portal] dashboard refresh failed", e);
      setError(e?.message || "Failed to load dashboard");
    } finally {
      hasLoaded.current = true;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => {
    const refreshId = window.setInterval(loadAll, 30_000);
    return () => window.clearInterval(refreshId);
  }, [loadAll]);

  // Withdraw
  const handleWithdraw = async () => {
    if (!window.confirm("Initiate a withdrawal of all available Clover balance?")) return;
    setWithdrawing(true);
    setWithdrawMsg("");
    try {
      const token = await getToken();
      const r = await fetch(`${API}/admin/withdraw`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const d = await r.json();
      if (d.success) setWithdrawMsg(`✓ Payout of $${d.amount} initiated (arrives ${new Date(d.arrival_date).toLocaleDateString()})`);
      else setWithdrawMsg(`Error: ${d.error}`);
      loadAll();
    } catch (e: any) { setWithdrawMsg(`Error: ${e.message}`); }
    finally { setWithdrawing(false); }
  };

  // Payout schedule
  const saveSchedule = async (interval: string) => {
    setSavingSchedule(true);
    try {
      const token = await getToken();
      await fetch(`${API}/admin/payout-schedule`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ interval }),
      });
      setPayoutInterval(interval);
    } catch {}
    finally { setSavingSchedule(false); }
  };

  // Monthly invoice blast
  const handleInvoiceBlast = async () => {
    const cents = Math.round(parseFloat(invoiceAmount) * 100);
    if (!cents || isNaN(cents)) { setInvoiceMsg("Invalid amount"); return; }
    if (!window.confirm(`Send Clover invoice for $${invoiceAmount} to all ${clover?.recent_charges.filter(c => c.paid).length ?? 0} paying customers?`)) return;
    setInvoiceBlasting(true);
    setInvoiceMsg("");
    try {
      const token = await getToken();
      const r = await fetch(`${API}/admin/invoice-blast`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ amount_cents: cents, description: `P2P FitTech AI — Monthly AI Trainer Access ($${invoiceAmount})` }),
      });
      const d = await r.json();
      if (d.success) setInvoiceMsg(`✓ ${d.sent} of ${d.total} invoices sent via Clover — customers will receive an email with a payment link`);
      else setInvoiceMsg(`Error: ${d.error}`);
      loadAll();
    } catch (e: any) { setInvoiceMsg(`Error: ${e.message}`); }
    finally { setInvoiceBlasting(false); }
  };

  // Fire a quick email blast
  const handleBlast = async (seg: string) => {
    if (!window.confirm(`Launch email blast to ${seg.replace(/_/g, " ")} leads?`)) return;
    setBlasting(seg);
    setBlastMsg("");
    try {
      const r = await fetch(`${API}/enterprise/campaigns/launch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ segment: seg }),
      });
      const d = await r.json();
      if (r.ok) setBlastMsg(`✓ Blast launched — ${d.sent ?? d.recipient_count ?? "?"} emails queued`);
      else setBlastMsg(`Error: ${d.error || "Failed to launch"}`);
      loadAll();
    } catch (e: any) { setBlastMsg(`Error: ${e.message}`); }
    finally { setBlasting(null); }
  };

  // Waitlist breakdown from saas recent_subscriptions + stats
  const waitlistTotal = (saas?.stats?.total_subscriptions ?? 0) + (kpis?.total ?? 0);
  const tierBreakdown = saas?.revenue_by_plan ?? [];

  // Contact intelligence from clover recent_charges
  const emailsWithClover = clover?.recent_charges
    .filter(c => c.email)
    .map(c => c.email as string) ?? [];
  const uniqueEmails = [...new Set([
    ...emailsWithClover,
    ...(saas?.recent_subscriptions?.map(s => s.email) ?? []),
  ])];
  const phonesCount = subscribers.filter((s: any) => s.phone && s.phone.trim() !== "").length;

  const isAutoPayoutOn = payoutInterval !== "manual";

  if (loading) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex items-center gap-2 text-muted-foreground text-sm mb-6">
          <RefreshCw className="w-4 h-4 animate-spin" />
          Loading founder dashboard…
        </div>
        <div className="space-y-4">
          {[1,2,3,4].map(i => <div key={i} className="h-32 bg-muted/40 animate-pulse rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl p-6 text-center">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-2" />
          <p className="text-red-600 dark:text-red-400 font-semibold text-sm">{error}</p>
          <button onClick={loadAll} className="mt-3 text-xs text-red-500 hover:underline flex items-center gap-1 mx-auto">
            <RefreshCw className="w-3 h-3" /> Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-0">
      {partialErrors.length > 0 && (
        <div className="mx-4 mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200" role="status">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="text-xs font-bold">Some dashboard data could not be refreshed.</p>
                <p className="text-[11px] opacity-80">
                  Good sections remain visible. Affected: {partialErrors.join(", ")}.
                </p>
              </div>
            </div>
            <button onClick={loadAll} className="flex shrink-0 items-center gap-1 text-xs font-bold hover:underline" disabled={refreshing}>
              <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} /> Retry
            </button>
          </div>
        </div>
      )}

      {/* ── Everfit-style hero dashboard header ── */}
      <div className="relative overflow-hidden" style={{ background: "linear-gradient(135deg, #0a0f1a 0%, #111827 50%, #1a0800 100%)" }}>
        {/* Background photo */}
        <div className="absolute inset-0 opacity-20">
          <img src="/p2p-portal/images/hero-trainer.jpeg" alt="" className="w-full h-full object-cover object-top" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-background to-transparent" />

        <div className="relative z-10 px-6 md:px-10 py-6 pb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[3px] text-[#ff6b1a] mb-1">Founder · Platform View</p>
              <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight leading-tight flex items-center gap-2 flex-wrap">
                Platform <span className="text-[#ff6b1a]">Overview</span>
                <span className="flex items-center gap-1 bg-[#ff6b1a]/20 border border-[#ff6b1a]/40 rounded-full px-2 py-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#ff6b1a] animate-pulse inline-block" />
                  <span className="text-[9px] font-black uppercase tracking-widest text-[#ff6b1a]">Live</span>
                </span>
              </h1>
            </div>
            <button
              onClick={loadAll}
               disabled={refreshing}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 border border-white/15 text-sm font-semibold text-white/70 hover:text-white hover:bg-white/15 transition-all backdrop-blur-sm self-start"
            >
               <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
               {refreshing ? "Refreshing…" : "Refresh"}
            </button>
          </div>
           <p className="mb-4 text-[10px] font-semibold text-white/50" aria-live="polite">
             {refreshing ? "Live data is refreshing…" : lastUpdated ? `Live · updated ${lastUpdated.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" })} · refreshes every 30s` : "Live · waiting for data"}
           </p>

          {/* KPI stat strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              {
                label: "All-Time Revenue",
                value: cloverRevenue
                  ? fmt(cloverRevenue.total_revenue_cents)
                   : clover
                     ? fmt(clover.total_charged_cents)
                     : "Unavailable",
                sub: cloverRevenue
                  ? `${fmt(cloverRevenue.historical_pre_clover.gross_cents)} historical + ${cloverRevenue.clover.successful_charge_count} Clover charges`
                  : `${clover?.recent_charges?.filter(c => c.paid).length ?? 0} charges`,
                icon: <DollarSign className="w-5 h-5" />,
                color: "#22c55e",
              },
              {
                label: "Total Paid Out",
                value: `$${(clover?.recent_payouts?.filter(p => p.status === "paid").reduce((s, p) => s + parseFloat(p.amount), 0) ?? 0).toFixed(2)}`,
                sub: `${clover?.recent_payouts?.filter(p => p.status === "paid").length ?? 0} payout${(clover?.recent_payouts?.filter(p => p.status === "paid").length ?? 0) !== 1 ? "s" : ""}`,
                icon: <TrendingUp className="w-5 h-5" />,
                color: "#ff6b1a",
              },
              {
                label: "Paying Customers",
                value: (cloverRevenue?.current_customer_count ?? clover?.recent_charges?.filter(c => c.paid).length ?? 0).toString(),
                sub: cloverRevenue ? "current Clover customers" : "unique card charges",
                icon: <Users className="w-5 h-5" />,
                color: "#06b6d4",
              },
              {
                label: cloverRevenue?.live ? "Payment Provider" : "Clover Balance",
                value: cloverRevenue?.live ? "Clover Live" : `$${clover?.available ?? "0.00"}`,
                sub: cloverRevenue?.live ? "connected and reporting" : `$${clover?.pending ?? "0.00"} pending`,
                icon: <CreditCard className="w-5 h-5" />,
                color: "#a78bfa",
              },
            ].map(stat => (
              <div key={stat.label} className="bg-white/10 border border-white/20 rounded-2xl p-5 backdrop-blur-sm">
                <div className="flex items-center gap-2 mb-2" style={{ color: stat.color }}>
                  {stat.icon}
                  <span className="text-xs font-bold uppercase tracking-wider text-white/60">{stat.label}</span>
                </div>
                <div className="text-3xl font-black text-white leading-none">{stat.value}</div>
                {"sub" in stat && <div className="text-[10px] text-white/40 font-semibold mt-1">{stat.sub}</div>}
              </div>
            ))}
          </div>

          {/* ── Withdraw bar ── */}
          {(() => {
            const availCents  = clover?.available_cents ?? 0;
            const pendingStr  = clover?.pending ?? "0.00";
            const hasPending  = parseFloat(pendingStr) > 0;
            const canWithdraw = availCents > 0;
            const statusColor = canWithdraw ? "#22c55e" : "#ef4444";
            const statusLabel = canWithdraw
              ? `$${clover?.available} ready to withdraw`
              : hasPending
                ? `$${pendingStr} pending — clears in 2–7 business days`
                : "No funds available";

            return (
              <div
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl px-5 py-4"
                style={{
                  background: canWithdraw
                    ? "linear-gradient(135deg,rgba(34,197,94,0.12),rgba(34,197,94,0.06))"
                    : "rgba(255,255,255,0.06)",
                  border: `1px solid ${canWithdraw ? "rgba(34,197,94,0.3)" : "rgba(255,255,255,0.12)"}`,
                }}
              >
                {/* Status indicator */}
                <div className="flex items-center gap-3">
                  <div className="relative flex-shrink-0">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ background: statusColor, boxShadow: `0 0 8px ${statusColor}` }}
                    />
                    {(canWithdraw || hasPending) && (
                      <div
                        className="absolute inset-0 rounded-full animate-ping"
                        style={{ background: statusColor, opacity: 0.4 }}
                      />
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-black text-white leading-tight">Withdraw Funds</div>
                    <div className="text-[11px] font-semibold mt-0.5" style={{ color: statusColor }}>
                      {statusLabel}
                    </div>
                  </div>
                </div>

                {/* Action side */}
                <div className="flex flex-wrap items-center justify-end gap-3">
                  <div
                    aria-label="Live Views and Users ticker"
                    className="flex items-stretch overflow-hidden rounded-xl border border-white/15 bg-black/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-sm"
                    title={liveTicker.updatedAt ? `Updated ${new Date(liveTicker.updatedAt).toLocaleString()}` : "Refreshes every 30 seconds"}
                  >
                    <div className="min-w-[82px] px-3 py-2 text-center">
                      <div className="flex items-center justify-center gap-1 text-[8px] font-black uppercase tracking-[0.18em] text-white/45">
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                        Views
                      </div>
                      <div className="mt-0.5 font-mono text-xl font-black leading-none tabular-nums text-cyan-300">
                        {liveTicker.totalViews.toLocaleString()}
                      </div>
                    </div>
                    <div className="w-px bg-white/10" />
                    <div className="min-w-[82px] px-3 py-2 text-center">
                      <div className="flex items-center justify-center gap-1 text-[8px] font-black uppercase tracking-[0.18em] text-white/45">
                        <span className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse" />
                        Users
                      </div>
                      <div className="mt-0.5 font-mono text-xl font-black leading-none tabular-nums text-green-300">
                        {liveTicker.liveUsers.toLocaleString()}
                      </div>
                    </div>
                  </div>
                  {withdrawMsg && (
                    <span className={`text-xs font-semibold ${withdrawMsg.startsWith("✓") ? "text-green-400" : "text-red-400"}`}>
                      {withdrawMsg}
                    </span>
                  )}
                  <button
                    onClick={handleWithdraw}
                    disabled={!canWithdraw || withdrawing}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black uppercase tracking-wider transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                    style={canWithdraw
                      ? { background: "linear-gradient(135deg,#22c55e,#16a34a)", color: "#fff", boxShadow: "0 4px 16px rgba(34,197,94,0.35)", border: "1px solid rgba(34,197,94,0.5)" }
                      : { background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.3)", border: "1px solid rgba(255,255,255,0.12)" }
                    }
                  >
                    {withdrawing
                      ? <><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin inline-block" /> Processing…</>
                      : <><Banknote className="w-4 h-4" /> {canWithdraw ? `Withdraw $${clover?.available}` : "Withdraw"}</>
                    }
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* ── Tab Navigation Bar ── */}
      <div className="sticky top-0 z-30 border-b border-border" style={{ background: "var(--background)", backdropFilter: "blur(12px)" }}>
        <div className="max-w-7xl mx-auto px-4 md:px-10 flex items-center gap-1 overflow-x-auto py-2.5">
          {([ 
            { id: "payroll"    as const, label: "Payroll",      Icon: Users2    },
            { id: "outreach"   as const, label: "Outreach",     Icon: Send      },
            { id: "revenue"    as const, label: "Revenue",      Icon: DollarSign},
            { id: "facilities" as const, label: "Facilities",   Icon: Building2 },
            { id: "analytics"  as const, label: "Analytics",    Icon: BarChart2 },
            { id: "clients"    as const, label: "CEO's Clients", Icon: UserCheck },
            { id: "users"      as const, label: "Users",         Icon: Users     },
            { id: "agent"      as const, label: "BlackOps",     Icon: Bot       },
          ]).map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all flex-shrink-0"
              style={activeTab === id
                ? { background: "#ff6b1a", color: "#fff", boxShadow: "0 2px 12px rgba(255,107,26,0.35)" }
                : { color: "var(--muted-foreground)" }}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-6 md:p-10 max-w-7xl mx-auto">

      {activeTab === "payroll" && <div className="space-y-10">
      {/* ── Employee Payroll ── */}
      <div className="rounded-3xl overflow-hidden" style={{ background: "#111827", border: "1px solid rgba(255,255,255,0.08)", boxShadow: "0 16px 48px rgba(0,0,0,0.22)" }}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: "rgba(26,111,255,0.15)", border: "1px solid rgba(26,111,255,0.25)" }}>
              <Users2 className="w-4 h-4" style={{ color: "#1a6fff" }} />
            </div>
            <div>
              <div className="text-sm font-black text-white">Employee Payroll</div>
              <div className="text-[10px] font-semibold" style={{ color: "rgba(255,255,255,0.3)" }}>
                {employees.length} {employees.length === 1 ? "employee" : "employees"} · P2P FitTech AI
              </div>
            </div>
          </div>
          <button
            onClick={() => setShowAddEmp(v => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all"
            style={{ background: "rgba(26,111,255,0.15)", border: "1px solid rgba(26,111,255,0.25)", color: "#1a6fff" }}
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add Employee
          </button>
        </div>

        {/* Add employee form */}
        {showAddEmp && (
          <div className="px-6 py-4 flex flex-wrap gap-3 items-end" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.02)" }}>
            <div className="flex-1 min-w-[160px]">
              <div className="text-[10px] font-black uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>Full Name</div>
              <input
                value={newEmpName}
                onChange={e => setNewEmpName(e.target.value)}
                onKeyDown={e => e.key === "Enter" && addEmployee()}
                placeholder="e.g. Jane Smith"
                className="w-full rounded-xl px-3 py-2 text-sm font-semibold text-white outline-none"
                style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)" }}
              />
            </div>
            <div className="flex-1 min-w-[140px]">
              <div className="text-[10px] font-black uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>Role / Title</div>
              <input
                value={newEmpRole}
                onChange={e => setNewEmpRole(e.target.value)}
                onKeyDown={e => e.key === "Enter" && addEmployee()}
                placeholder="e.g. Video Editor"
                className="w-full rounded-xl px-3 py-2 text-sm font-semibold text-white outline-none"
                style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)" }}
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={addEmployee}
                className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider"
                style={{ background: "#1a6fff", color: "#fff" }}
              >
                Add
              </button>
              <button
                onClick={() => { setShowAddEmp(false); setNewEmpName(""); setNewEmpRole(""); }}
                className="px-3 py-2 rounded-xl text-xs font-bold"
                style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)" }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* ── How payroll works — process banner ── */}
        <div className="mx-6 mb-2 mt-5 rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <div className="flex items-center gap-2 px-4 py-2.5" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
            <span className="w-1.5 h-1.5 rounded-full bg-[#ff6b1a] animate-pulse flex-shrink-0" />
            <span className="text-[10px] font-black uppercase tracking-[2px]" style={{ color: "rgba(255,255,255,0.35)" }}>How Payroll Works — Required for Every Employee</span>
          </div>
          <div className="flex flex-wrap gap-0 divide-x" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
            {[
              { step: "1", title: "Set Amount & Send", desc: "Enter a dollar amount and click Send Funds. This approves the payment and attempts a real Clover transfer instantly.", you: true },
              { step: "2", title: "Employee Connects Bank", desc: 'Each employee must click "Connect Bank" in their own dashboard to complete Clover onboarding. This only happens once per person.', you: false },
              { step: "3", title: "Clover Deposits Funds", desc: "Once their bank is linked, the money moves from your Clover balance to their account within 1–2 business days automatically.", you: false },
            ].map(s => (
              <div key={s.step} className="flex-1 min-w-[180px] px-4 py-3">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-5 h-5 rounded-lg flex items-center justify-center text-[9px] font-black flex-shrink-0"
                    style={{ background: s.you ? "rgba(26,111,255,0.25)" : "rgba(255,255,255,0.06)", color: s.you ? "#6aaeff" : "rgba(255,255,255,0.3)" }}>
                    {s.step}
                  </span>
                  <span className="text-[11px] font-black" style={{ color: s.you ? "#6aaeff" : "rgba(255,255,255,0.5)" }}>{s.title}</span>
                  {s.you && <span className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-md" style={{ background: "rgba(26,111,255,0.2)", color: "#6aaeff" }}>You</span>}
                </div>
                <p className="text-[10px] leading-relaxed" style={{ color: "rgba(255,255,255,0.25)" }}>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Employee rows */}
        <div className="divide-y mt-4" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
          {employees.map(emp => (
            <div key={emp.id} className="flex flex-wrap items-center gap-4 px-6 py-5">

              {/* Avatar + info */}
              <div className="flex items-center gap-3 flex-1 min-w-[180px]">
                <div className="w-10 h-10 rounded-2xl flex items-center justify-center text-sm font-black text-white flex-shrink-0"
                  style={{ background: emp.color }}>
                  {emp.initials}
                </div>
                <div>
                  <div className="text-sm font-black text-white">{emp.name}</div>
                  <div className="text-[11px] font-semibold" style={{ color: "rgba(255,255,255,0.35)" }}>{emp.role}</div>
                </div>
              </div>

              {/* Amount input */}
              <div className="flex items-center rounded-xl overflow-hidden flex-shrink-0"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}>
                <span className="px-3 text-sm font-black" style={{ color: "rgba(255,255,255,0.4)" }}>$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={emp.amount}
                  onChange={e => updateEmpAmount(emp.id, e.target.value)}
                  placeholder="0.00"
                  disabled={emp.sent}
                  className="w-28 bg-transparent py-2.5 pr-3 text-sm font-black text-white outline-none disabled:opacity-50"
                />
              </div>

              {/* Send / Reset button */}
              {emp.sent ? (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black"
                    style={{ background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.25)", color: "#4ade80" }}>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {emp.sentMsg}
                  </div>
                  <button
                    onClick={() => resetEmployee(emp.id)}
                    className="px-3 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: "rgba(255,255,255,0.25)", border: "1px solid rgba(255,255,255,0.08)" }}
                  >
                    Reset
                  </button>
                </div>
              ) : transferringIds.has(emp.id) ? (
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black"
                  style={{ background: "rgba(26,111,255,0.12)", border: "1px solid rgba(26,111,255,0.2)", color: "#6aaeff" }}>
                  <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  Sending via Clover…
                </div>
              ) : (
                <button
                  onClick={() => sendToEmployee(emp.id)}
                  disabled={!emp.amount || parseFloat(emp.amount) <= 0}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{ background: "#1a6fff", color: "#fff", boxShadow: "0 4px 16px rgba(26,111,255,0.3)" }}
                >
                  <Banknote className="w-4 h-4" />
                  Send Funds
                </button>
              )}

              {/* Remove button (not for Keith) */}
              {emp.id !== "keith_hibbs" && (
                <button
                  onClick={() => removeEmployee(emp.id)}
                  className="ml-auto p-1.5 rounded-lg transition-colors hover:bg-red-500/10"
                  style={{ color: "rgba(255,255,255,0.2)" }}
                  title="Remove employee"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Footer note */}
        <div className="px-6 py-4 space-y-3" style={{ borderTop: "1px solid rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.01)" }}>
          <p className="text-[10px] font-semibold" style={{ color: "rgba(255,255,255,0.2)" }}>
            Sending funds to Keith Hibbs will unlock his withdrawal panel. All payouts are processed via Clover Connect.
          </p>
          {/* ── Keith Withdrawal Requests ── */}
          <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.02)" }}>
            <div className="flex items-center gap-2 px-4 py-3" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.03)" }}>
              <ArrowDownToLine className="w-3.5 h-3.5 text-[#ff6b1a]" />
              <p className="text-xs font-black text-white">Keith Hibbs — Withdrawal Requests</p>
              {withdrawalRequests.filter(r => r.status === "pending").length > 0 && (
                <span className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-black" style={{ background: "rgba(239,68,68,0.2)", color: "#f87171", border: "1px solid rgba(239,68,68,0.3)" }}>
                  {withdrawalRequests.filter(r => r.status === "pending").length} pending
                </span>
              )}
            </div>
            {withdrawalRequests.length === 0 ? (
              <p className="text-[10px] px-4 py-3" style={{ color: "rgba(255,255,255,0.25)" }}>No withdrawal requests yet.</p>
            ) : (
              <div className="divide-y" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                {withdrawalRequests.map(req => (
                  <div key={req.key} className="flex items-center gap-3 px-4 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-black text-white">${Number(req.amount).toLocaleString()}</p>
                      <p className="text-[10px] truncate" style={{ color: "rgba(255,255,255,0.35)" }}>
                        {new Date(req.requestedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                        {req.note ? ` · ${req.note}` : ""}
                      </p>
                    </div>
                    {req.status === "pending" ? (
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          onClick={() => reviewRequest(req.key, "approved")}
                          disabled={reviewingKey === req.key}
                          className="px-2.5 py-1 rounded-lg text-[10px] font-black disabled:opacity-50"
                          style={{ background: "rgba(34,197,94,0.15)", color: "#4ade80", border: "1px solid rgba(34,197,94,0.25)" }}
                        >
                          {reviewingKey === req.key ? "…" : "Approve"}
                        </button>
                        <button
                          onClick={() => reviewRequest(req.key, "denied")}
                          disabled={reviewingKey === req.key}
                          className="px-2.5 py-1 rounded-lg text-[10px] font-black disabled:opacity-50"
                          style={{ background: "rgba(239,68,68,0.12)", color: "#f87171", border: "1px solid rgba(239,68,68,0.2)" }}
                        >
                          {reviewingKey === req.key ? "…" : "Deny"}
                        </button>
                      </div>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg text-[10px] font-black flex-shrink-0" style={{
                        background: req.status === "approved" ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.12)",
                        color: req.status === "approved" ? "#4ade80" : "#f87171",
                        border: `1px solid ${req.status === "approved" ? "rgba(34,197,94,0.25)" : "rgba(239,68,68,0.2)"}`,
                      }}>
                        {req.status === "approved" ? "✓ Approved" : "✗ Denied"}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── $250 Pending Deposit ── */}
          <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(251,191,36,0.3)", background: "rgba(251,191,36,0.05)" }}>
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "rgba(251,191,36,0.15)" }}>
                <span className="text-sm">⏳</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-black text-white">Pending Deposit — Keith Hibbs</p>
                <p className="text-[10px]" style={{ color: "rgba(251,191,36,0.7)" }}>Transfer in progress · ACH 1–3 business days</p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="text-sm font-black" style={{ color: "#fbbf24" }}>$250.00</p>
                <span className="inline-block text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: "rgba(251,191,36,0.15)", color: "#fbbf24", border: "1px solid rgba(251,191,36,0.25)" }}>Pending</span>
              </div>
            </div>
          </div>

        </div>
      </div>
      </div>}

      {activeTab === "outreach" && <div className="space-y-10">
      {/* ── Email Blast ── */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
          <Send className="w-4 h-4 text-[#ff6b1a]" />
          <h2 className="font-bold text-sm text-foreground">Email Blast</h2>
          <span className="ml-auto text-[10px] bg-[#ff6b1a]/10 text-[#ff6b1a] font-bold px-2 py-0.5 rounded-full border border-[#ff6b1a]/20">
            {blastKpi?.campaigns_sent ?? 0} campaigns sent
          </span>
        </div>
        <div className="p-5 space-y-5">

          {/* Segment blast buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { seg: "enterprise_high", label: "Enterprise High", count: blastKpi?.enterprise_high_total ?? 0, color: "#f97316" },
              { seg: "enterprise_low",  label: "Enterprise Low",  count: blastKpi?.enterprise_low_total  ?? 0, color: "#ff6b1a" },
              { seg: "app",             label: "App Leads",       count: blastKpi?.app_leads_total       ?? 0, color: "#10b981" },
            ].map(({ seg, label, count, color }) => (
              <div key={seg} className="rounded-xl border border-border bg-background p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</div>
                    <div className="text-2xl font-black text-foreground leading-tight mt-0.5">{count.toLocaleString()}</div>
                    <div className="text-[10px] text-muted-foreground">leads in segment</div>
                  </div>
                  <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: `${color}18`, border: `1px solid ${color}33` }}>
                    <Flame className="w-4 h-4" style={{ color }} />
                  </div>
                </div>
                <button
                  onClick={() => handleBlast(seg)}
                  disabled={blasting === seg || count === 0}
                  className="w-full flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-black uppercase tracking-wider text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
                  style={{ background: blasting === seg ? "#666" : color }}
                >
                  {blasting === seg
                    ? <><RefreshCw className="w-3 h-3 animate-spin" /> Sending…</>
                    : <><Send className="w-3 h-3" /> Blast {label}</>
                  }
                </button>
              </div>
            ))}
          </div>

          {blastMsg && (
            <div className={`text-xs font-semibold text-center py-2 px-4 rounded-xl border ${blastMsg.startsWith("✓") ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400" : "bg-red-50 dark:bg-red-900/20 border-red-200 text-red-600"}`}>
              {blastMsg}
            </div>
          )}

          {/* Recent campaigns */}
          {recentCampaigns.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1">
                <Clock className="w-3 h-3" /> Recent Campaigns
              </div>
              <div className="rounded-xl border border-border overflow-hidden divide-y divide-border">
                {recentCampaigns.map((c, i) => {
                  const isLive = c.status === "sending";
                  return (
                    <div key={i} className="flex items-center gap-3 px-4 py-3">
                      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${isLive ? "bg-green-500 animate-pulse" : c.status === "completed" ? "bg-[#ff6b1a]" : "bg-muted-foreground/30"}`} />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-foreground truncate">{c.template_name || "Campaign"}</div>
                        <div className="text-[10px] text-muted-foreground">{c.segment?.replace(/_/g, " ")} · {timeAgo(c.created_at)}</div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <div className="text-xs font-black text-foreground">{(c.sent_count || c.recipient_count || 0).toLocaleString()}</div>
                        <div className="text-[9px] text-muted-foreground">sent</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Website Email Subscribers ── */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
          <Mail className="w-4 h-4 text-[#ff6b1a]" />
          <h2 className="font-bold text-sm text-foreground">Website Subscribers</h2>
          <span className="ml-2 text-[10px] bg-muted text-muted-foreground font-bold px-2 py-0.5 rounded-full border border-border">
            {subscribers.length} total
          </span>
          {subNewCount > 0 && (
            <span className="text-[10px] bg-[#ff6b1a] text-white font-black px-2 py-0.5 rounded-full animate-pulse">
              {subNewCount} NEW
            </span>
          )}
          {subNewCount > 0 && (
            <button
              onClick={async () => {
                setSubMarkingRead(true);
                try {
                  const token = await getToken();
                  await fetch(`${API}/subscribers/admin/seen`, { method: "PATCH", headers: { Authorization: `Bearer ${token}` } });
                  setSubNewCount(0);
                  setSubscribers(prev => prev.map(s => ({ ...s, is_new: false })));
                } catch {} finally { setSubMarkingRead(false); }
              }}
              disabled={subMarkingRead}
              className="ml-auto text-[10px] text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
            >
              {subMarkingRead ? <RefreshCw className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
              Mark all read
            </button>
          )}
        </div>

        <div className="p-5 space-y-5">
          {/* Subscriber list */}
          <div className="rounded-xl border border-border overflow-hidden max-h-52 overflow-y-auto">
            {subscribers.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                No subscribers yet — the website popup will start capturing emails on page load.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {subscribers.map((s, i) => (
                  <div key={i} className={`flex items-center gap-3 px-4 py-2.5 ${s.is_new ? "bg-[#ff6b1a]/5" : ""}`}>
                    <div className="w-7 h-7 rounded-full bg-[#ff6b1a]/10 flex items-center justify-center flex-shrink-0">
                      <Mail className="w-3 h-3 text-[#ff6b1a]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-foreground truncate flex items-center gap-1.5">
                        {s.email}
                        {s.is_new && <span className="text-[9px] bg-[#ff6b1a] text-white font-black px-1.5 py-0.5 rounded-full flex-shrink-0">NEW</span>}
                      </div>
                      <div className="text-[10px] text-muted-foreground">{s.name ? `${s.name} · ` : ""}{s.source.replace(/_/g, " ")} · {timeAgo(s.created_at)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Blast composer */}
          <div className="space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1">
              <Send className="w-3 h-3" /> Compose Blast
            </div>
            <div className="flex gap-2">
              <select
                value={subBlastType}
                onChange={e => setSubBlastType(e.target.value)}
                className="text-xs border border-border rounded-lg px-3 py-2 bg-background text-foreground font-semibold flex-shrink-0"
              >
                <option value="announcement">📣 Announcement</option>
                <option value="feature">✨ New Feature</option>
                <option value="pricing">💰 Pricing</option>
                <option value="deal">🔥 Deal</option>
              </select>
              <input
                type="text"
                placeholder="Subject line…"
                value={subBlastSubject}
                onChange={e => setSubBlastSubject(e.target.value)}
                className="flex-1 text-xs border border-border rounded-lg px-3 py-2 bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#ff6b1a]/40 focus:ring-1 focus:ring-[#ff6b1a]/20"
              />
            </div>
            <textarea
              placeholder="Write your message to subscribers…"
              value={subBlastMsg}
              onChange={e => setSubBlastMsg(e.target.value)}
              rows={3}
              className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-background text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:border-[#ff6b1a]/40 focus:ring-1 focus:ring-[#ff6b1a]/20"
            />
            <button
              onClick={async () => {
                if (!subBlastSubject.trim() || !subBlastMsg.trim()) { setSubBlastFeedback("Subject and message are required."); return; }
                if (!window.confirm(`Send blast to all ${subscribers.length} subscriber${subscribers.length !== 1 ? "s" : ""}?`)) return;
                setSubBlasting(true);
                setSubBlastFeedback("");
                try {
                  const token = await getToken();
                  const r = await fetch(`${API}/subscribers/admin/blast`, {
                    method: "POST",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                    body: JSON.stringify({ subject: subBlastSubject, message: subBlastMsg, blastType: subBlastType }),
                  });
                  const d = await r.json();
                  if (r.ok) {
                    setSubBlastFeedback(`✓ Blast logged — ${d.recipient_count} recipient${d.recipient_count !== 1 ? "s" : ""}`);
                    setSubBlastSubject("");
                    setSubBlastMsg("");
                    loadAll();
                  } else {
                    setSubBlastFeedback(`Error: ${d.error || "Failed"}`);
                  }
                } catch (e: any) { setSubBlastFeedback(`Error: ${e.message}`); }
                finally { setSubBlasting(false); }
              }}
              disabled={subBlasting || !subBlastSubject.trim() || !subBlastMsg.trim() || subscribers.length === 0}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
              style={{ background: "#ff6b1a" }}
            >
              {subBlasting ? <><RefreshCw className="w-3 h-3 animate-spin" /> Sending…</> : <><Send className="w-3 h-3" /> Send to {subscribers.length} subscriber{subscribers.length !== 1 ? "s" : ""}</>}
            </button>
            {subBlastFeedback && (
              <div className={`text-xs font-semibold py-2 px-3 rounded-lg border ${subBlastFeedback.startsWith("✓") ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400" : "bg-red-50 dark:bg-red-900/20 border-red-200 text-red-600"}`}>
                {subBlastFeedback}
              </div>
            )}
          </div>

          {/* Blast history */}
          {subBlasts.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1">
                <Clock className="w-3 h-3" /> Blast History
              </div>
              <div className="rounded-xl border border-border overflow-hidden divide-y divide-border">
                {subBlasts.map((b, i) => (
                  <div key={i} className="flex items-center gap-3 px-4 py-3">
                    <div className="w-2 h-2 rounded-full bg-[#ff6b1a] flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-foreground truncate">{b.subject}</div>
                      <div className="text-[10px] text-muted-foreground">{b.blast_type} · {timeAgo(b.created_at)}</div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className="text-xs font-black text-foreground">{b.recipient_count}</div>
                      <div className="text-[9px] text-muted-foreground">recipients</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Monthly Charge Blast ── */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
          <CreditCard className="w-4 h-4 text-[#ff6b1a]" />
          <h2 className="font-bold text-sm text-foreground">Monthly Charge Blast</h2>
          <span className="ml-auto text-[10px] bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 font-bold px-2 py-0.5 rounded-full">
            {clover?.recent_charges.filter(c => c.paid && c.status === "succeeded").length ?? 0} customers
          </span>
        </div>
        <div className="p-5 space-y-5">

          {/* Customer list with emails + card numbers */}
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1">
              <CreditCard className="w-3 h-3" /> Paying Customers — Saved Card Info
            </div>
            <div className="rounded-xl border border-border overflow-hidden divide-y divide-border">
              {clover?.recent_charges.filter(c => c.paid && c.status === "succeeded").map((c, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="w-7 h-7 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center flex-shrink-0">
                    <CreditCard className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-foreground truncate">{c.email ?? "—"}</div>
                    <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                      {c.card_last4
                        ? <><span className="tracking-widest font-mono">••••</span>&nbsp;{c.card_last4.toUpperCase()}</>
                        : "No card on file"
                      }
                      {c.card_brand && <span className="capitalize text-muted-foreground/60"> · {c.card_brand}</span>}
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="text-xs font-black text-green-600 dark:text-green-400">${c.amount}</div>
                    <div className="text-[9px] text-muted-foreground">{timeAgo(c.created)}</div>
                  </div>
                </div>
              ))}
              {(!clover || clover.recent_charges.filter(c => c.paid).length === 0) && (
                <div className="px-4 py-6 text-center text-xs text-muted-foreground">No paid customers yet</div>
              )}
            </div>
          </div>

          {/* Invoice amount + fire button */}
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 flex-shrink-0">
              <span className="text-sm font-black text-foreground">$</span>
              <input
                type="number"
                min="0.50"
                step="0.01"
                value={invoiceAmount}
                onChange={e => setInvoiceAmount(e.target.value)}
                className="w-20 bg-transparent text-sm font-black text-foreground focus:outline-none"
              />
              <span className="text-[10px] text-muted-foreground font-bold">/invoice</span>
            </div>
            <button
              onClick={handleInvoiceBlast}
              disabled={invoiceBlasting || (clover?.recent_charges.filter(c => c.paid).length ?? 0) === 0}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-black uppercase tracking-wider transition-all disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
              style={{ background: invoiceBlasting ? "#666" : "linear-gradient(135deg,#ff6b1a,#ff4500)", boxShadow: "0 4px 16px rgba(255,107,0,0.35)" }}
            >
              {invoiceBlasting
                ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Sending Invoices…</>
                : <><Send className="w-3.5 h-3.5" /> Blast Invoice to All Customers</>
              }
            </button>
            <div className="text-[10px] text-muted-foreground max-w-xs leading-relaxed hidden sm:block">
              Sends a real Clover invoice via email — customers pay via secure Clover link (7 day due date)
            </div>
          </div>

          {invoiceMsg && (
            <div className={`text-xs font-semibold text-center py-2 px-4 rounded-xl border ${invoiceMsg.startsWith("✓") ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400" : "bg-red-50 dark:bg-red-900/20 border-red-200 text-red-600"}`}>
              {invoiceMsg}
            </div>
          )}
        </div>
      </div>
      </div>}

      {activeTab === "revenue" && <div className="space-y-10">
      {/* ── Live Activity + Website Analytics ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

        {/* Live Activity Feed */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
            <Activity className="w-4 h-4 text-[#ff6b1a]" />
            <h2 className="font-bold text-sm text-foreground">Live Activity</h2>
            <span className="ml-auto text-[10px] bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 font-bold px-2 py-0.5 rounded-full">LIVE</span>
          </div>
          <div className="divide-y divide-border max-h-72 overflow-y-auto">
            {activity.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-muted-foreground">No activity yet</div>
            ) : activity.slice(0, 20).map((ev, i) => {
              const isPurchase = ev.type === "purchase";
              const isPageView = ev.type === "page_view";
              return (
                <div key={i} className="flex items-start gap-3 px-5 py-3">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                    isPurchase ? "bg-green-100 dark:bg-green-900/30" :
                    isPageView ? "bg-blue-100 dark:bg-blue-900/30" :
                    "bg-[#ff6b1a]/10"
                  }`}>
                    {isPurchase
                      ? <DollarSign className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                      : isPageView
                        ? <Globe className="w-3.5 h-3.5 text-blue-500" />
                        : <Zap className="w-3.5 h-3.5 text-[#ff6b1a]" />
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-foreground truncate">
                      {isPurchase
                        ? `${ev.label} purchased ${ev.meta || ""}`
                        : isPageView
                          ? `Page view — ${ev.meta || ev.label}`
                          : `${ev.type.replace(/_/g, " ")} — ${ev.label}`
                      }
                    </div>
                    {isPurchase && ev.amount_cents > 0 && (
                      <div className="text-[10px] text-green-600 dark:text-green-400 font-bold">{fmt(ev.amount_cents)}</div>
                    )}
                    <div className="text-[10px] text-muted-foreground/60 mt-0.5">{timeAgo(ev.created_at)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Website Analytics */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
            <Globe className="w-4 h-4 text-[#ff6b1a]" />
            <h2 className="font-bold text-sm text-foreground">Website Analytics</h2>
            <span className="text-[10px] text-muted-foreground ml-auto">Today</span>
          </div>
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Daily Views", value: webA?.today_views ?? 0, icon: <Globe className="w-3.5 h-3.5" />, color: "text-blue-500" },
                { label: "Daily Signups", value: webA?.today_signups ?? 0, icon: <Users className="w-3.5 h-3.5" />, color: "text-green-500" },
                { label: "Daily Purchases", value: webA?.today_purchases ?? 0, icon: <DollarSign className="w-3.5 h-3.5" />, color: "text-[#ff6b1a]" },
                { label: "Conversion Rate", value: `${webA?.today_conversion_rate ?? "0.0"}%`, icon: <TrendingUp className="w-3.5 h-3.5" />, color: "text-purple-500" },
              ].map(t => (
                <div key={t.label} className="rounded-xl border border-border bg-background p-4">
                  <div className={`flex items-center gap-1 mb-1 ${t.color}`}>
                    {t.icon}
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{t.label}</span>
                  </div>
                  <div className="text-xl font-black text-foreground">{t.value}</div>
                </div>
              ))}
            </div>

            {/* By page */}
            {webA && webA.by_page.length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Top Pages</div>
                <div className="space-y-1.5">
                  {webA.by_page.slice(0, 4).map((p, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <span className="flex-1 truncate text-muted-foreground">{p.page || "/"}</span>
                      <span className="font-bold text-foreground">{p.views}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl bg-muted/40 p-3 border border-border">
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">All-Time Page Views</div>
              <div className="text-2xl font-black text-foreground">{webA?.total_page_views ?? 0}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Clover Status + Waitlist + Enterprise KPIs ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Clover Status */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
            <CreditCard className="w-4 h-4 text-[#ff6b1a]" />
            <h2 className="font-bold text-sm text-foreground">Clover Status</h2>
            <span className="ml-auto">
              <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
            </span>
          </div>
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-3">
                <div className="text-[9px] font-bold uppercase tracking-widest text-green-600 dark:text-green-400 mb-1">Available Balance</div>
                <div className="text-xl font-black text-green-700 dark:text-green-300">${clover?.available ?? "0.00"}</div>
              </div>
              <div className="rounded-xl bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 p-3">
                <div className="text-[9px] font-bold uppercase tracking-widest text-yellow-600 dark:text-yellow-400 mb-1">Pending Payout</div>
                <div className="text-xl font-black text-yellow-700 dark:text-yellow-300">${clover?.pending ?? "0.00"}</div>
              </div>
            </div>

            {/* Auto-Payout toggle */}
            <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-background">
              <div>
                <div className="text-xs font-bold text-foreground">Auto-Payout</div>
                <div className="text-[10px] text-muted-foreground">{isAutoPayoutOn ? payoutInterval : "Manual"}</div>
              </div>
              <button
                disabled={savingSchedule}
                onClick={() => saveSchedule(isAutoPayoutOn ? "manual" : "weekly")}
                className={`relative w-10 h-5 rounded-full transition-colors ${isAutoPayoutOn ? "bg-green-500" : "bg-muted-foreground/30"}`}
              >
                <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${isAutoPayoutOn ? "translate-x-5" : "translate-x-0.5"}`} />
              </button>
            </div>

            {/* Withdraw button */}
            <button
              onClick={handleWithdraw}
              disabled={withdrawing || (clover?.available_cents ?? 0) === 0}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#ff6b1a] text-white text-sm font-bold hover:bg-[#e55a0a] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {withdrawing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ArrowUpRight className="w-4 h-4" />}
              {withdrawing ? "Processing…" : "Withdraw Funds"}
            </button>
            {withdrawMsg && (
              <p className="text-[11px] text-center text-green-600 dark:text-green-400">{withdrawMsg}</p>
            )}

            {/* Total charged */}
            <div className="text-center text-[10px] text-muted-foreground">
              Total charged: <span className="font-bold text-foreground">${clover?.total_charged ?? "0.00"}</span>
            </div>

            {/* Live transactions with card last4 */}
            {clover && clover.recent_charges.filter(c => c.paid && c.status === "succeeded").length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1">
                  <CreditCard className="w-3 h-3" /> Transactions
                </div>
                <div className="rounded-xl border border-border overflow-hidden divide-y divide-border">
                  {clover.recent_charges
                    .filter(c => c.paid && c.status === "succeeded")
                    .slice(0, 5)
                    .map((c, i) => (
                      <div key={i} className="flex items-center gap-2 px-3 py-2.5">
                        <div className="w-6 h-6 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center flex-shrink-0">
                          <CreditCard className="w-3 h-3 text-green-600 dark:text-green-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-[11px] font-semibold text-foreground truncate">
                            {c.email ?? "Customer"}
                          </div>
                          <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                            {c.card_last4
                              ? <><span className="tracking-widest">••••</span> {c.card_last4.toUpperCase()}</>
                              : "Card on file"
                            }
                            {c.card_brand && <span className="capitalize"> · {c.card_brand}</span>}
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <div className="text-xs font-black text-green-600 dark:text-green-400">${c.amount}</div>
                          <div className="text-[9px] text-muted-foreground">{timeAgo(c.created)}</div>
                        </div>
                      </div>
                    ))
                  }
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Waitlist Stats */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
            <Users className="w-4 h-4 text-[#ff6b1a]" />
            <h2 className="font-bold text-sm text-foreground">Members</h2>
            <span className="ml-auto text-[10px] font-bold text-[#ff6b1a]">
              {saas?.stats?.total_subscriptions ?? 0} paid
            </span>
          </div>
          <div className="p-5 space-y-3">
            {/* Donut chart — plan distribution */}
            <PlanDonut
              tiers={tierBreakdown}
              total={saas?.stats?.total_subscriptions ?? 0}
            />
            {/* Tier breakdown rows */}
            {tierBreakdown.length > 0 ? (
              <div className="space-y-1.5 pt-1">
                {tierBreakdown.map((t, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-xl border border-border bg-background">
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-foreground truncate">{t.plan}</div>
                    </div>
                    <span className="text-sm font-black text-foreground">{t.count}</span>
                    <span className="text-[10px] text-muted-foreground">${t.revenue}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-muted-foreground text-center py-1">No paid members yet</div>
            )}
          </div>
        </div>

        {/* Enterprise Sign-Ups */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
            <Star className="w-4 h-4 text-[#ff6b1a]" />
            <h2 className="font-bold text-sm text-foreground">Enterprise Sign-Ups</h2>
            <span className="text-[10px] bg-[#ff6b1a]/10 text-[#ff6b1a] font-bold px-2 py-0.5 rounded-full border border-[#ff6b1a]/20 ml-auto">LIVE</span>
          </div>
          <div className="p-5 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "Total", value: kpis?.total ?? 0, color: "#ff6b1a", icon: <Users className="w-3 h-3" /> },
                { label: "Boutique", value: kpis?.boutique ?? 0, color: "#22c55e", icon: <Dumbbell className="w-3 h-3" /> },
                { label: "Franchise", value: kpis?.franchise ?? 0, color: "#3b82f6", icon: <Building2 className="w-3 h-3" /> },
                { label: "Medical", value: kpis?.medical ?? 0, color: "#8b5cf6", icon: <Stethoscope className="w-3 h-3" /> },
              ].map(t => (
                <div key={t.label} className="rounded-xl border border-border bg-background p-3">
                  <div className="flex items-center gap-1 mb-1" style={{ color: t.color }}>
                    {t.icon}
                    <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{t.label}</span>
                  </div>
                  <div className="text-xl font-black text-foreground">{t.value}</div>
                </div>
              ))}
            </div>
            {kpis && kpis.recent.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" /> Recent</div>
                {kpis.recent.slice(0, 3).map((r, i) => {
                  const isMedical = r.account_type === "MEDICAL_REHAB_MODE";
                  return (
                    <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/40 border border-border">
                      <div className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 ${isMedical ? "bg-purple-100 dark:bg-purple-900/30" : "bg-[#ff6b1a]/10"}`}>
                        {isMedical ? <Stethoscope className="w-3 h-3 text-purple-500" /> : <Dumbbell className="w-3 h-3 text-[#ff6b1a]" />}
                      </div>
                      <div className="flex-1 min-w-0 flex items-center gap-2">
                        <div className="relative flex-shrink-0">
                          <div className="w-2 h-2 rounded-full bg-amber-400" style={{ boxShadow: "0 0 5px #f59e0b" }} />
                          <div className="absolute inset-0 rounded-full bg-amber-400 animate-ping opacity-50" />
                        </div>
                        <div>
                          <div className="text-[10px] font-semibold text-foreground">Facility #{String(i + 1).padStart(3, "0")}</div>
                          <div className="text-[9px] text-muted-foreground">{timeAgo(r.created_at)}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Enterprise Sales KPI Module ── */}
      {(() => {
        const enterpriseRevenue = (smallClients * 500 + largeClients * 2_000) * 12;
        return (
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
              <Building2 className="w-4 h-4 text-[#ff6b1a]" />
              <h2 className="font-bold text-sm text-foreground">Enterprise Sales</h2>
              <span className="text-[10px] bg-[#ff6b1a]/10 text-[#ff6b1a] font-bold px-2 py-0.5 rounded-full border border-[#ff6b1a]/20 ml-auto">LIVE</span>
            </div>

            <div className="p-5 space-y-6">

              {/* ── Tier Pricing Cards ── */}
              <div className="grid grid-cols-2 gap-3">
                {/* Boutique Gym */}
                <div className="rounded-2xl border border-border bg-background p-4">
                  <div className="inline-block text-[10px] font-black uppercase tracking-widest text-amber-600 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-full px-2.5 py-0.5 mb-3">
                    Boutique Gym
                  </div>
                  <div className="text-3xl font-black text-foreground">$500<span className="text-lg">/mo</span></div>
                  <div className="text-[11px] text-muted-foreground mt-1">Up to 5,000 members</div>
                  <div className="text-[11px] text-muted-foreground">or $250/mo · $3,000/yr upfront</div>
                </div>
                {/* Franchise / Large Gym */}
                <div className="rounded-2xl border-2 border-[#ff6b1a] bg-background p-4" style={{ boxShadow: "0 0 0 3px rgba(255,107,26,0.08)" }}>
                  <div className="inline-block text-[10px] font-black uppercase tracking-widest bg-foreground text-background rounded-full px-2.5 py-0.5 mb-3"
                       style={{ background: "#111", color: "#fff" }}>
                    Franchise / Large
                  </div>
                  <div className="text-3xl font-black text-foreground">$2,000<span className="text-lg">/mo</span></div>
                  <div className="text-[11px] text-muted-foreground mt-1">5,000–100,000+ members</div>
                  <div className="text-[11px] text-muted-foreground">or $1,000/mo · $12,000/yr upfront</div>
                </div>
              </div>

              {/* ── Revenue Calculator ── */}
              <div className="space-y-4">
                <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Revenue Calculator</div>

                {/* Small gym slider */}
                <div className="flex items-center gap-4">
                  <span className="text-sm text-foreground w-36 flex-shrink-0">Small gym clients</span>
                  <input
                    type="range" min={0} max={100} value={smallClients}
                    onChange={e => setSmallClients(+e.target.value)}
                    className="flex-1 h-1 rounded-full appearance-none cursor-pointer"
                    style={{ accentColor: "#ff6b1a", background: `linear-gradient(to right, #ff6b1a ${smallClients}%, #e5e7eb ${smallClients}%)` }}
                  />
                  <span className="w-8 text-right text-sm font-black text-foreground">{smallClients}</span>
                </div>

                {/* Large gym slider */}
                <div className="flex items-center gap-4">
                  <span className="text-sm text-foreground w-36 flex-shrink-0">Large gym clients</span>
                  <input
                    type="range" min={0} max={30} value={largeClients}
                    onChange={e => setLargeClients(+e.target.value)}
                    className="flex-1 h-1 rounded-full appearance-none cursor-pointer"
                    style={{ accentColor: "#ff6b1a", background: `linear-gradient(to right, #ff6b1a ${(largeClients / 30) * 100}%, #e5e7eb ${(largeClients / 30) * 100}%)` }}
                  />
                  <span className="w-8 text-right text-sm font-black text-foreground">{largeClients}</span>
                </div>

                {/* Revenue summary boxes */}
                <div className="grid grid-cols-3 gap-3 pt-1">
                  <div className="rounded-xl border border-border bg-background p-3">
                    <div className="text-[10px] text-muted-foreground mb-1.5">Boutique gym / mo</div>
                    <div className="text-lg font-black text-foreground">
                      ${smallClients === 0 ? "0" : (smallClients * 500).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-background p-3">
                    <div className="text-[10px] text-muted-foreground mb-1.5">Franchise / mo</div>
                    <div className="text-lg font-black text-foreground">
                      ${largeClients === 0 ? "0" : (largeClients * 2_000).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#ff6b1a]/30 bg-[#ff6b1a]/5 p-3">
                    <div className="text-[10px] text-muted-foreground mb-1.5">Total</div>
                    <div className="text-lg font-black text-[#ff6b1a]">
                      ${enterpriseRevenue === 0 ? "0" : enterpriseRevenue.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Milestone Targets ── */}
              <div className="space-y-2 pt-1">
                <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground pb-2">Milestone Targets</div>
                {ENTERPRISE_MILESTONES.map((m) => {
                  const achieved = enterpriseRevenue >= m.target;
                  return (
                    <div key={m.label} className="flex items-center gap-3 py-2 border-b border-border last:border-0">
                      <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 transition-colors ${achieved ? "bg-[#ff6b1a]" : "bg-muted-foreground/25"}`} />
                      <span className="flex-1 text-sm text-foreground">{m.label}</span>
                      <span className="text-sm font-black text-foreground tabular-nums">{m.display}</span>
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full transition-colors ${
                        achieved
                          ? "bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20"
                          : "bg-muted text-muted-foreground border border-border"
                      }`}>
                        {achieved ? "Achieved" : "Pending"}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* ── Gym / Group Acceptance ── */}
              <div className="pt-1 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Gym &amp; Group Acceptance</div>
                  <span className="flex items-center gap-1 text-[10px] bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20 font-bold px-2 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse inline-block" />
                    LIVE
                  </span>
                </div>

                {/* Count tiles — 3 across */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-border bg-background p-3 text-center">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <Users className="w-3 h-3 text-muted-foreground" />
                      <span className="text-[9px] text-muted-foreground font-semibold uppercase tracking-wide">Total</span>
                    </div>
                    <div className="text-2xl font-black text-foreground">{gymOwnerStats?.total ?? "—"}</div>
                    <div className="text-[9px] text-muted-foreground mt-0.5">signups</div>
                  </div>
                  <div className={`rounded-xl border p-3 text-center transition-all ${
                    (gymOwnerStats?.pending ?? 0) > 0
                      ? "border-amber-400/50 bg-amber-500/8"
                      : "border-border bg-background"
                  }`}>
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <Clock className={`w-3 h-3 ${(gymOwnerStats?.pending ?? 0) > 0 ? "text-amber-500" : "text-muted-foreground"}`} />
                      <span className={`text-[9px] font-semibold uppercase tracking-wide ${(gymOwnerStats?.pending ?? 0) > 0 ? "text-amber-500" : "text-muted-foreground"}`}>Pending</span>
                    </div>
                    <div className={`text-2xl font-black ${(gymOwnerStats?.pending ?? 0) > 0 ? "text-amber-500" : "text-foreground"}`}>{gymOwnerStats?.pending ?? "—"}</div>
                    <div className="text-[9px] text-muted-foreground mt-0.5">awaiting review</div>
                  </div>
                  <div className="rounded-xl border border-[#ff6b1a]/30 bg-[#ff6b1a]/5 p-3 text-center">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <UserCheck className="w-3 h-3 text-[#ff6b1a]" />
                      <span className="text-[9px] text-[#ff6b1a] font-semibold uppercase tracking-wide">Active</span>
                    </div>
                    <div className="text-2xl font-black text-[#ff6b1a]">{gymOwnerStats?.active ?? "—"}</div>
                    <div className="text-[9px] text-muted-foreground mt-0.5">live access</div>
                  </div>
                </div>

                {/* ── Pending Applications ── */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-amber-500" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400">Pending Applications</span>
                    {(gymOwnerStats?.pending ?? 0) > 0 && (
                      <span className="ml-1 text-[9px] font-black bg-amber-500 text-white px-1.5 py-0.5 rounded-full">
                        {gymOwnerStats!.pending}
                      </span>
                    )}
                  </div>

                  {gymOwnerStats && gymOwnerStats.pendingList.length > 0 ? (
                    gymOwnerStats.pendingList.map((app) => {
                      const isApproving = approving === app.id;
                      return (
                        <div key={app.id} className="bg-amber-500/5 border border-amber-400/30 rounded-xl px-4 py-3 space-y-2">
                          <div className="flex items-start gap-3">
                            <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse mt-1.5 flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <div className="relative flex-shrink-0">
                                  <div className="w-2 h-2 rounded-full bg-amber-400" style={{ boxShadow: "0 0 5px #f59e0b" }} />
                                  <div className="absolute inset-0 rounded-full bg-amber-400 animate-ping opacity-50" />
                                </div>
                                <p className="text-sm font-bold text-foreground">Gym #{String(app.id).padStart(3, "0")}</p>
                              </div>
                              <p className="text-[10px] text-muted-foreground">@{app.username}</p>
                              {app.email && (
                                <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1">
                                  <Mail className="w-2.5 h-2.5" />
                                  {app.email}
                                </p>
                              )}
                              {app.createdAt && (
                                <p className="text-[9px] text-muted-foreground/60 mt-0.5">Applied {timeAgo(app.createdAt)}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex gap-2 pl-5">
                            <button
                              disabled={isApproving}
                              onClick={async () => {
                                if (!confirm(`Approve Gym #${String(app.id).padStart(3,"0")}? They will be able to log in immediately.`)) return;
                                setApproving(app.id);
                                try {
                                  await fetch(`${API}/gym-owner/approve/${app.id}`, { method: "POST" });
                                  setGymOwnerStats(prev => prev ? {
                                    ...prev,
                                    pending: Math.max(0, prev.pending - 1),
                                    active: prev.active + 1,
                                    pendingList: prev.pendingList.filter(p => p.id !== app.id),
                                    recent: [
                                      {
                                        id: app.id,
                                        username: app.username,
                                        gymName: app.gymName,
                                        email: app.email,
                                        accessExpiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
                                        approvalStatus: "approved",
                                        createdAt: app.createdAt,
                                      },
                                      ...prev.recent,
                                    ],
                                  } : prev);
                                } finally {
                                  setApproving(null);
                                }
                              }}
                              className="flex items-center gap-1 text-[10px] font-black px-3 py-1.5 rounded-lg bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-400 border border-green-300 dark:border-green-800 hover:bg-green-100 dark:hover:bg-green-950/60 transition-all disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              {isApproving ? "Approving…" : "Approve"}
                            </button>
                            <button
                              disabled={isApproving}
                              onClick={async () => {
                                if (!confirm(`Reject Gym #${String(app.id).padStart(3,"0")}? They will not be able to access the platform.`)) return;
                                setApproving(app.id);
                                try {
                                  await fetch(`${API}/gym-owner/reject/${app.id}`, { method: "POST" });
                                  setGymOwnerStats(prev => prev ? {
                                    ...prev,
                                    pending: Math.max(0, prev.pending - 1),
                                    pendingList: prev.pendingList.filter(p => p.id !== app.id),
                                  } : prev);
                                } finally {
                                  setApproving(null);
                                }
                              }}
                              className="flex items-center gap-1 text-[10px] font-black px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-950/60 transition-all disabled:opacity-50"
                            >
                              <XCircle className="w-3 h-3" />
                              Reject
                            </button>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="rounded-xl border border-border bg-background px-4 py-4 text-center">
                      <CheckCircle2 className="w-5 h-5 text-green-500/40 mx-auto mb-1.5" />
                      <p className="text-xs text-muted-foreground">No pending applications</p>
                      <p className="text-[9px] text-muted-foreground/60 mt-0.5">New gym owners will appear here after signing up</p>
                    </div>
                  )}
                </div>

                {/* ── Approved Demo Users ── */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="w-3 h-3 text-[#ff6b1a]" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Approved Demo Users</span>
                  </div>

                  {gymOwnerStats && gymOwnerStats.recent.length > 0 ? (
                    gymOwnerStats.recent.map((entry) => {
                      const msLeft = entry.accessExpiresAt ? new Date(entry.accessExpiresAt).getTime() - Date.now() : 0;
                      const isActive = msLeft > 0;
                      const daysLeft = isActive ? Math.floor(msLeft / (1000 * 60 * 60 * 24)) : 0;
                      const hoursLeft = isActive ? Math.floor((msLeft % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)) : 0;
                      const isRevoking = revoking === entry.id;
                      return (
                        <div key={entry.id} className="flex items-center gap-3 bg-background border border-border rounded-xl px-4 py-3">
                          <div className="relative flex-shrink-0">
                            <div className="w-2.5 h-2.5 rounded-full" style={{ background: isActive ? "#22c55e" : "#6b7280", boxShadow: isActive ? "0 0 6px #22c55e" : "none" }} />
                            {isActive && <div className="absolute inset-0 rounded-full bg-green-500 animate-ping opacity-50" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-bold text-foreground">Gym #{String(entry.id).padStart(3, "0")}</p>
                              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={isActive ? { background: "rgba(34,197,94,0.15)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.3)" } : { background: "rgba(107,114,128,0.15)", color: "#6b7280", border: "1px solid rgba(107,114,128,0.2)" }}>
                                {isActive ? "LIVE" : "PREP"}
                              </span>
                            </div>
                            <p className="text-[10px] text-muted-foreground">@{entry.username}</p>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] flex-shrink-0">
                            <Timer className="w-3 h-3 text-muted-foreground" />
                            {isActive ? (
                              <span className="font-black text-foreground">{daysLeft}d {hoursLeft}h left</span>
                            ) : (
                              <span className="font-bold text-muted-foreground">Expired</span>
                            )}
                          </div>
                          <button
                            disabled={isRevoking || !isActive}
                            onClick={async () => {
                              if (!confirm(`Revoke demo access for Gym #${String(entry.id).padStart(3,"0")}? They will be locked out immediately.`)) return;
                              setRevoking(entry.id);
                              try {
                                await fetch(`${API}/gym-owner/revoke/${entry.id}`, { method: "POST" });
                                setGymOwnerStats(prev => prev ? {
                                  ...prev,
                                  active: Math.max(0, prev.active - 1),
                                  recent: prev.recent.map(r => r.id === entry.id
                                    ? { ...r, accessExpiresAt: new Date(Date.now() - 1000).toISOString() }
                                    : r
                                  ),
                                } : prev);
                              } finally {
                                setRevoking(null);
                              }
                            }}
                            className={`flex items-center gap-1 text-[10px] font-black px-2.5 py-1.5 rounded-lg transition-all flex-shrink-0 ${
                              isActive
                                ? "bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-950/60"
                                : "bg-muted text-muted-foreground border border-border cursor-not-allowed opacity-50"
                            }`}
                          >
                            <XCircle className="w-3 h-3" />
                            {isRevoking ? "…" : isActive ? "Revoke" : "Revoked"}
                          </button>
                        </div>
                      );
                    })
                  ) : (
                    <div className="rounded-xl border border-border bg-background px-4 py-5 text-center">
                      <Timer className="w-6 h-6 text-muted-foreground/30 mx-auto mb-2" />
                      <p className="text-xs text-muted-foreground">No approved demo users yet</p>
                      <p className="text-[10px] text-muted-foreground/60 mt-0.5">Approve applications above to grant demo access</p>
                    </div>
                  )}
                </div>
              </div>

            </div>
          </div>
        );
      })()}
      </div>}

      {activeTab === "facilities" && <div className="space-y-10">
      {/* ── Gym & Group Tracker ── */}
      {(() => {
        const visibleFacilities = facilities.filter(f => f.mode === gymTrackerMode);
        const activeFacilities  = facilities.filter(f => f.mode === "active");
        const demoFacilities    = facilities.filter(f => f.mode === "demo");
        const facilityRevenue   = activeFacilities.reduce((s, f) => s + FACILITY_PRICES[f.tier], 0);
        const groupRevenue      = groups.reduce((s, g) => s + g.memberCount * GROUP_PRICE_YR, 0);
        const totalTrackedRev   = facilityRevenue + groupRevenue;

        return (
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            {/* Header */}
            <div className="flex flex-wrap items-center gap-3 px-5 py-4 border-b border-border">
              <Layers className="w-4 h-4 text-[#ff6b1a] flex-shrink-0" />
              <h2 className="font-bold text-sm text-foreground">Gym &amp; Group Tracker</h2>

              {/* Demo ↔ Active toggle */}
              <div className="inline-flex items-center bg-muted rounded-xl p-0.5 border border-border gap-0.5 ml-1">
                {(["demo", "active"] as FacilityMode[]).map(m => (
                  <button
                    key={m}
                    onClick={() => setGymTrackerMode(m)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                      gymTrackerMode === m
                        ? "bg-white dark:bg-[#1a1a18] text-foreground shadow-sm border border-border"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {m === "demo" ? `Demo (${demoFacilities.length})` : `Active (${activeFacilities.length})`}
                  </button>
                ))}
              </div>

              {/* Revenue pill */}
              <span className="ml-auto text-[10px] font-black text-green-700 dark:text-green-400 bg-green-500/10 border border-green-500/20 px-2.5 py-1 rounded-full">
                ${totalTrackedRev.toLocaleString()} tracked revenue
              </span>
            </div>

            <div className="p-5 space-y-5">

              {/* Revenue summary row */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-border bg-background p-4">
                  <div className="flex items-center gap-1 mb-1">
                    <Building2 className="w-3 h-3 text-[#ff6b1a]" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Gym Revenue</span>
                  </div>
                  <div className="text-xl font-black text-foreground">${facilityRevenue.toLocaleString()}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">{activeFacilities.length} active facilit{activeFacilities.length !== 1 ? "ies" : "y"}</div>
                </div>
                <div className="rounded-xl border border-border bg-background p-4">
                  <div className="flex items-center gap-1 mb-1">
                    <Users2 className="w-3 h-3 text-blue-500" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Group Revenue</span>
                  </div>
                  <div className="text-xl font-black text-foreground">${groupRevenue.toLocaleString()}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">{groups.reduce((s,g)=>s+g.memberCount,0)} members · ${GROUP_PRICE_YR}/yr</div>
                </div>
                <div className="rounded-xl border border-[#ff6b1a]/30 bg-[#ff6b1a]/5 p-4">
                  <div className="flex items-center gap-1 mb-1">
                    <DollarSign className="w-3 h-3 text-[#ff6b1a]" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Total Tracked</span>
                  </div>
                  <div className="text-xl font-black text-[#ff6b1a]">${totalTrackedRev.toLocaleString()}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">{activeFacilities.length + groups.length} total clients</div>
                </div>
              </div>

              {/* Sub-tabs: Facilities | Groups */}
              <div className="flex items-center gap-1 border-b border-border pb-0">
                {([
                  { id: "facilities" as const, label: "Facilities", icon: <Building2 className="w-3 h-3" /> },
                  { id: "groups" as const, label: "Groups", icon: <Users2 className="w-3 h-3" /> },
                ]).map(t => (
                  <button
                    key={t.id}
                    onClick={() => setGymTrackerTab(t.id)}
                    className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-all -mb-px ${
                      gymTrackerTab === t.id
                        ? "border-[#ff6b1a] text-[#ff6b1a]"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t.icon}{t.label}
                  </button>
                ))}
              </div>

              {/* ── Facilities tab ── */}
              {gymTrackerTab === "facilities" && (
                <div className="space-y-3">
                  {/* Tier price reference */}
                  <div className="grid grid-cols-2 gap-2">
                    {(["small", "large"] as FacilityTier[]).map(tier => (
                      <div key={tier} className={`rounded-xl border p-3 flex items-center gap-3 ${tier === "large" ? "border-[#ff6b1a]/30 bg-[#ff6b1a]/5" : "border-border bg-background"}`}>
                        <Building2 className={`w-4 h-4 flex-shrink-0 ${tier === "large" ? "text-[#ff6b1a]" : "text-muted-foreground"}`} />
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{tier === "small" ? "Small Gym" : "Large Gym / Franchise"}</div>
                          <div className="text-base font-black text-foreground">${FACILITY_PRICES[tier].toLocaleString()}</div>
                          <div className="text-[10px] text-muted-foreground">{tier === "small" ? "500–5,000 members" : "5,000–100,000 members"}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Add facility form */}
                  {showAddFac ? (
                    <div className="rounded-xl border border-[#ff6b1a]/30 bg-[#ff6b1a]/5 p-4 space-y-3">
                      <p className="text-xs font-bold text-foreground">Add {gymTrackerMode === "demo" ? "Demo" : "Active"} Facility</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          className="col-span-1 sm:col-span-1 rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#ff6b1a]/50 focus:ring-2 focus:ring-[#ff6b1a]/10"
                          placeholder="Facility name *"
                          value={addFacForm.name}
                          onChange={e => setAddFacForm(p => ({ ...p, name: e.target.value }))}
                        />
                        <select
                          className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:outline-none"
                          value={addFacForm.tier}
                          onChange={e => setAddFacForm(p => ({ ...p, tier: e.target.value as FacilityTier }))}
                        >
                          <option value="small">Boutique Gym — $500/mo</option>
                          <option value="large">Franchise / Large — $2,000/mo</option>
                        </select>
                        <input
                          className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#ff6b1a]/50 focus:ring-2 focus:ring-[#ff6b1a]/10"
                          placeholder="Logo URL (optional)"
                          value={addFacForm.logoUrl}
                          onChange={e => setAddFacForm(p => ({ ...p, logoUrl: e.target.value }))}
                        />
                      </div>
                      <div className="flex gap-2">
                        <button onClick={addFacility} className="px-4 py-2 rounded-xl bg-[#ff6b1a] text-white text-xs font-bold hover:bg-[#e55f00] transition-colors">Add Facility</button>
                        <button onClick={() => setShowAddFac(false)} className="px-4 py-2 rounded-xl bg-muted text-muted-foreground text-xs font-bold hover:text-foreground transition-colors">Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => setShowAddFac(true)}
                      className="flex items-center gap-2 w-full justify-center rounded-xl border border-dashed border-border py-3 text-xs font-semibold text-muted-foreground hover:text-foreground hover:border-[#ff6b1a]/40 transition-all"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add {gymTrackerMode === "demo" ? "Demo" : "Active"} Facility
                    </button>
                  )}

                  {/* Facility list */}
                  {visibleFacilities.length > 0 ? (
                    <div className="space-y-2">
                      {visibleFacilities.map(f => (
                        <div key={f.id} className="flex items-center gap-3 bg-background border border-border rounded-xl px-4 py-3">
                          {f.logoUrl ? (
                            <img src={f.logoUrl} alt="" className="w-9 h-9 rounded-xl object-contain border border-border bg-white flex-shrink-0" />
                          ) : (
                            <div className="w-9 h-9 rounded-xl bg-muted border border-border flex items-center justify-center flex-shrink-0">
                              <Building2 className="w-4 h-4 text-muted-foreground" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <div className="relative flex-shrink-0">
                                <div className="w-2 h-2 rounded-full" style={{ background: f.mode === "active" ? "#22c55e" : "#f59e0b", boxShadow: `0 0 5px ${f.mode === "active" ? "#22c55e" : "#f59e0b"}` }} />
                                <div className="absolute inset-0 rounded-full animate-ping opacity-50" style={{ background: f.mode === "active" ? "#22c55e" : "#f59e0b" }} />
                              </div>
                              <p className="text-sm font-bold text-foreground">
                                Facility #{String(visibleFacilities.indexOf(f) + 1).padStart(3, "0")}
                              </p>
                              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={f.mode === "active" ? { background: "rgba(34,197,94,0.15)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.3)" } : { background: "rgba(245,158,11,0.12)", color: "#f59e0b", border: "1px solid rgba(245,158,11,0.3)" }}>
                                {f.mode === "active" ? "LIVE" : "PREP"}
                              </span>
                            </div>
                            <p className="text-[10px] text-muted-foreground">
                              {f.tier === "small" ? "Boutique Gym" : "Large / Franchise"} · Joined {timeAgo(f.joinedAt)}
                            </p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <div className={`text-sm font-black ${f.mode === "active" ? "text-green-600 dark:text-green-400" : "text-amber-500"}`}>
                              {f.mode === "active" ? `$${FACILITY_PRICES[f.tier].toLocaleString()}` : "Demo"}
                            </div>
                            <div className="text-[9px] text-muted-foreground">{f.mode === "active" ? "paid" : "trial"}</div>
                          </div>
                          <button
                            onClick={() => removeFacility(f.id)}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all flex-shrink-0"
                            title="Remove"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-border bg-background px-4 py-6 text-center">
                      <Building2 className="w-7 h-7 text-muted-foreground/25 mx-auto mb-2" />
                      <p className="text-xs text-muted-foreground">No {gymTrackerMode} facilities tracked yet</p>
                      <p className="text-[10px] text-muted-foreground/60 mt-0.5">Add a facility above to start tracking</p>
                    </div>
                  )}
                </div>
              )}

              {/* ── Groups tab ── */}
              {gymTrackerTab === "groups" && (
                <div className="space-y-3">
                  {/* Price reference */}
                  <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20 p-3 flex items-center gap-3">
                    <Users2 className="w-4 h-4 text-blue-500 flex-shrink-0" />
                    <div className="flex-1">
                      <span className="text-xs font-bold text-foreground">Group Membership</span>
                      <span className="text-[10px] text-muted-foreground ml-2">$30 / member / year</span>
                    </div>
                    <span className="text-sm font-black text-blue-600 dark:text-blue-400">${GROUP_PRICE_YR}/yr per member</span>
                  </div>

                  {/* Add group form */}
                  {showAddGroup ? (
                    <div className="rounded-xl border border-blue-300/40 bg-blue-50/40 dark:bg-blue-950/20 p-4 space-y-3">
                      <p className="text-xs font-bold text-foreground">Add Group</p>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-blue-400/50 focus:ring-2 focus:ring-blue-400/10"
                          placeholder="Group name *"
                          value={addGroupForm.name}
                          onChange={e => setAddGroupForm(p => ({ ...p, name: e.target.value }))}
                        />
                        <input
                          type="number"
                          min="1"
                          className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-blue-400/50 focus:ring-2 focus:ring-blue-400/10"
                          placeholder="Member count"
                          value={addGroupForm.memberCount}
                          onChange={e => setAddGroupForm(p => ({ ...p, memberCount: e.target.value }))}
                        />
                      </div>
                      <div className="flex gap-2">
                        <button onClick={addGroup} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition-colors">Add Group</button>
                        <button onClick={() => setShowAddGroup(false)} className="px-4 py-2 rounded-xl bg-muted text-muted-foreground text-xs font-bold hover:text-foreground transition-colors">Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => setShowAddGroup(true)}
                      className="flex items-center gap-2 w-full justify-center rounded-xl border border-dashed border-border py-3 text-xs font-semibold text-muted-foreground hover:text-foreground hover:border-blue-400/40 transition-all"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Group
                    </button>
                  )}

                  {/* Groups list */}
                  {groups.length > 0 ? (
                    <div className="space-y-2">
                      {groups.map(g => (
                        <div key={g.id} className="flex items-center gap-3 bg-background border border-border rounded-xl px-4 py-3">
                          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 flex items-center justify-center flex-shrink-0">
                            <Users2 className="w-4 h-4 text-blue-500" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <div className="relative flex-shrink-0">
                                <div className="w-2 h-2 rounded-full bg-blue-400" style={{ boxShadow: "0 0 5px #60a5fa" }} />
                                <div className="absolute inset-0 rounded-full bg-blue-400 animate-ping opacity-50" />
                              </div>
                              <p className="text-sm font-bold text-foreground">
                                Group #{String(groups.indexOf(g) + 1).padStart(3, "0")}
                              </p>
                              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "rgba(96,165,250,0.15)", color: "#60a5fa", border: "1px solid rgba(96,165,250,0.3)" }}>
                                LIVE
                              </span>
                            </div>
                            <p className="text-[10px] text-muted-foreground">{g.memberCount} member{g.memberCount !== 1 ? "s" : ""} · Joined {timeAgo(g.joinedAt)}</p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <div className="text-sm font-black text-blue-600 dark:text-blue-400">${(g.memberCount * GROUP_PRICE_YR).toLocaleString()}</div>
                            <div className="text-[9px] text-muted-foreground">/year</div>
                          </div>
                          <button
                            onClick={() => removeGroup(g.id)}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all flex-shrink-0"
                            title="Remove"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                      {/* Group revenue total */}
                      <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/50 dark:border-blue-800/50">
                        <span className="text-xs font-bold text-foreground">Total Group Revenue / Year</span>
                        <span className="text-base font-black text-blue-600 dark:text-blue-400">${groupRevenue.toLocaleString()}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-border bg-background px-4 py-6 text-center">
                      <Users2 className="w-7 h-7 text-muted-foreground/25 mx-auto mb-2" />
                      <p className="text-xs text-muted-foreground">No groups tracked yet</p>
                      <p className="text-[10px] text-muted-foreground/60 mt-0.5">Add a group above to start tracking membership revenue</p>
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>
        );
      })()}

      </div>}

      {/* ═══════════════════════════════════════════════════════════
          TRAINERS TAB
      ═══════════════════════════════════════════════════════════ */}
      {activeTab === "trainers" && <div className="space-y-10">

        {/* ── Account Balance / Earnings Summary ── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            {
              label: "Available Balance",
              value: clover?.available ?? "0.00",
              prefix: "$",
              note: "Clover — ready to withdraw",
              color: "text-green-700 dark:text-green-300",
              bg: "bg-green-50 dark:bg-green-900/20",
              border: "border-green-200 dark:border-green-800",
            },
            {
              label: "Pending Payout",
              value: clover?.pending ?? "0.00",
              prefix: "$",
              note: "Clover — in transit",
              color: "text-yellow-700 dark:text-yellow-300",
              bg: "bg-yellow-50 dark:bg-yellow-900/20",
              border: "border-yellow-200 dark:border-yellow-800",
            },
            {
              label: "Mobile Subscribers",
              value: mobileMetrics?.overview?.activeSubscriptions ?? "—",
              prefix: "",
              note: `${mobileMetrics?.overview?.totalUsers ?? 0} total app users`,
              color: "text-[#ff6b1a]",
              bg: "bg-[#ff6b1a]/5",
              border: "border-[#ff6b1a]/20",
            },
          ].map(c => (
            <div key={c.label} className={`rounded-2xl p-5 border ${c.bg} ${c.border}`}>
              <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">{c.label}</div>
              <div className={`text-3xl font-black ${c.color}`}>{c.prefix}{c.value}</div>
              <div className="text-[10px] text-muted-foreground mt-1">{c.note}</div>
            </div>
          ))}
        </div>

        {/* ── Trainer Roster ── */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
            <Dumbbell className="w-4 h-4 text-[#ff6b1a]" />
            <h2 className="font-bold text-sm text-foreground">AI Trainer Roster</h2>
            <span className="ml-2 text-[10px] font-black px-2 py-0.5 rounded-full bg-[#ff6b1a]/10 text-[#ff6b1a]">
              {trainerRosterLoading ? "…" : `${trainerRoster.length} trainers`}
            </span>
            {(() => {
              const total = trainerRoster.reduce((s, t) => s + (t.subscriberCount ?? 0), 0);
              const mrr = trainerRoster.reduce((s, t) => s + (t.subscriberCount ?? 0) * (t.subscriptionPrice?.paid ?? 0), 0);
              return total > 0 ? (
                <div className="ml-auto flex items-center gap-4 text-xs">
                  <span className="text-muted-foreground">{total} subscribers</span>
                  <span className="font-black text-[#ff6b1a]">${mrr.toLocaleString()}/mo est.</span>
                </div>
              ) : null;
            })()}
          </div>
          <div className="divide-y divide-border">
            {trainerRosterLoading ? (
              <div className="px-5 py-10 text-center text-sm text-muted-foreground">Loading trainers…</div>
            ) : trainerRoster.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-muted-foreground">No trainers found — check mobile backend connection</div>
            ) : trainerRoster.map(t => {
              const estRevMonth = (t.subscriberCount ?? 0) * (t.subscriptionPrice?.paid ?? 0);
              const isSavingIntro = introVideoSaving === t._id;
              return (
                <div key={t._id} className="px-5 py-4 space-y-3">
                  <div className="flex items-center gap-4">
                    {/* Avatar */}
                    <div className="w-11 h-11 rounded-full bg-muted border border-border flex-shrink-0 overflow-hidden">
                      {t.profileImage ? (
                        <img src={t.profileImage} alt={t.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] font-black text-muted-foreground">
                          {t.name?.split(" ").map(n => n[0]).join("").slice(0, 2)}
                        </div>
                      )}
                    </div>
                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-foreground truncate">{t.name}</span>
                        {t.isDefault && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[#ff6b1a]/10 text-[#ff6b1a]">DEFAULT</span>
                        )}
                        {t.introVideoUrl && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-blue-500/10 text-blue-500">INTRO VIDEO ✓</span>
                        )}
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-0.5 capitalize">
                        {t.specialty?.replace(/_/g, " ")} · ${t.subscriptionPrice?.paid ?? 0}/mo
                      </div>
                      {t.trainingStyleTags && t.trainingStyleTags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {t.trainingStyleTags.slice(0, 3).map(tag => (
                            <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded bg-muted border border-border text-muted-foreground">{tag}</span>
                          ))}
                        </div>
                      )}
                    </div>
                    {/* Stats + Actions */}
                    <div className="flex-shrink-0 flex flex-col items-end gap-1.5">
                      <div className="text-sm font-black text-foreground">{t.subscriberCount ?? 0} <span className="text-[10px] font-normal text-muted-foreground">subs</span></div>
                      {estRevMonth > 0 && (
                        <div className="text-[10px] font-bold text-[#ff6b1a]">${estRevMonth}/mo</div>
                      )}
                      <button
                        onClick={() => openVideoModal(t)}
                        className="flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg bg-[#ff6b1a]/10 text-[#ff6b1a] hover:bg-[#ff6b1a]/20 transition-colors"
                      >
                        <Plus className="w-3 h-3" /> Manage Videos
                      </button>
                    </div>
                  </div>
                  {/* Inline intro video URL editor */}
                  <div className="flex items-center gap-2">
                    <div className="flex-1 relative">
                      <input
                        type="url"
                        placeholder="Intro video URL (e.g. GCS or CDN link)…"
                        value={introVideoEdit[t._id] ?? t.introVideoUrl ?? ""}
                        onChange={e => setIntroVideoEdit(prev => ({ ...prev, [t._id]: e.target.value }))}
                        className="w-full text-[11px] px-3 py-1.5 rounded-lg bg-muted border border-border focus:outline-none focus:border-[#ff6b1a] pr-16"
                      />
                    </div>
                    <button
                      onClick={() => saveIntroVideo(t._id)}
                      disabled={isSavingIntro}
                      className="text-[10px] font-bold px-3 py-1.5 rounded-lg bg-[#ff6b1a] text-white hover:bg-[#e55a0a] disabled:opacity-50 transition-colors flex-shrink-0"
                    >
                      {isSavingIntro ? "Saving…" : "Save Intro"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Video Management Modal ── */}
        {trainerVideoModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={closeVideoModal}>
            <div className="bg-card border border-border rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl" onClick={e => e.stopPropagation()}>
              {/* Header */}
              <div className="flex items-center gap-3 px-6 py-4 border-b border-border flex-shrink-0">
                <div className="w-9 h-9 rounded-full bg-muted border border-border overflow-hidden flex-shrink-0">
                  {trainerVideoModal.profileImage
                    ? <img src={trainerVideoModal.profileImage} alt="" className="w-full h-full object-cover" />
                    : <div className="w-full h-full flex items-center justify-center text-[10px] font-black text-muted-foreground">{trainerVideoModal.name?.[0]}</div>
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-sm text-foreground">{trainerVideoModal.name}</div>
                  <div className="text-[10px] text-muted-foreground capitalize">{trainerVideoModal.specialty?.replace(/_/g, " ")}</div>
                </div>
                <button onClick={closeVideoModal} className="w-7 h-7 rounded-full bg-muted flex items-center justify-center hover:bg-muted/80">
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>

              <div className="overflow-y-auto flex-1 p-6 space-y-6">
                {/* Intro Video Section */}
                <div>
                  <div className="text-xs font-bold text-foreground mb-2 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-blue-500/10 text-blue-500 flex items-center justify-center text-[9px] font-black">▶</span>
                    Intro / Preview Video
                  </div>
                  <p className="text-[11px] text-muted-foreground mb-3">This short video plays on the trainer's profile card to attract subscribers. Paste a GCS or CDN URL.</p>
                  {trainerVideoModal.introVideoUrl && (
                    <div className="mb-3 rounded-xl overflow-hidden bg-black aspect-video">
                      <video src={trainerVideoModal.introVideoUrl} controls className="w-full h-full object-contain" />
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="url"
                      placeholder="https://storage.googleapis.com/… or CDN URL"
                      value={introVideoEdit[trainerVideoModal._id] ?? trainerVideoModal.introVideoUrl ?? ""}
                      onChange={e => setIntroVideoEdit(prev => ({ ...prev, [trainerVideoModal._id]: e.target.value }))}
                      className="flex-1 text-xs px-3 py-2 rounded-xl bg-muted border border-border focus:outline-none focus:border-[#ff6b1a]"
                    />
                    <button
                      onClick={() => saveIntroVideo(trainerVideoModal._id)}
                      disabled={introVideoSaving === trainerVideoModal._id}
                      className="px-4 py-2 rounded-xl bg-[#ff6b1a] text-white text-xs font-bold hover:bg-[#e55a0a] disabled:opacity-50 transition-colors flex-shrink-0"
                    >
                      {introVideoSaving === trainerVideoModal._id ? "Saving…" : "Save"}
                    </button>
                  </div>
                </div>

                {/* Add Workout Video */}
                <div>
                  <div className="text-xs font-bold text-foreground mb-2 flex items-center gap-2">
                    <Plus className="w-4 h-4 text-[#ff6b1a]" />
                    Add Workout Video
                  </div>
                  <div className="space-y-2 bg-muted/40 rounded-xl p-4 border border-border">
                    <input
                      type="text"
                      placeholder="Video title *"
                      value={newVideoForm.title}
                      onChange={e => setNewVideoForm(prev => ({ ...prev, title: e.target.value }))}
                      className="w-full text-xs px-3 py-2 rounded-lg bg-card border border-border focus:outline-none focus:border-[#ff6b1a]"
                    />
                    <input
                      type="url"
                      placeholder="Video URL (GCS or CDN) *"
                      value={newVideoForm.videoUrl}
                      onChange={e => setNewVideoForm(prev => ({ ...prev, videoUrl: e.target.value }))}
                      className="w-full text-xs px-3 py-2 rounded-lg bg-card border border-border focus:outline-none focus:border-[#ff6b1a]"
                    />
                    <div className="flex gap-2">
                      <input
                        type="url"
                        placeholder="Thumbnail URL (optional)"
                        value={newVideoForm.thumbnailUrl}
                        onChange={e => setNewVideoForm(prev => ({ ...prev, thumbnailUrl: e.target.value }))}
                        className="flex-1 text-xs px-3 py-2 rounded-lg bg-card border border-border focus:outline-none focus:border-[#ff6b1a]"
                      />
                      <input
                        type="number"
                        placeholder="Duration (sec)"
                        value={newVideoForm.durationSeconds}
                        onChange={e => setNewVideoForm(prev => ({ ...prev, durationSeconds: e.target.value }))}
                        className="w-32 text-xs px-3 py-2 rounded-lg bg-card border border-border focus:outline-none focus:border-[#ff6b1a]"
                      />
                    </div>
                    <button
                      onClick={addTrainerVideo}
                      disabled={newVideoSaving || !newVideoForm.title || !newVideoForm.videoUrl}
                      className="w-full py-2 rounded-xl bg-[#ff6b1a] text-white text-xs font-bold hover:bg-[#e55a0a] disabled:opacity-50 transition-colors"
                    >
                      {newVideoSaving ? "Adding…" : "Add Video to Trainer Library"}
                    </button>
                  </div>
                </div>

                {/* Existing Videos */}
                <div>
                  <div className="text-xs font-bold text-foreground mb-3 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-muted-foreground" />
                    Content Library
                    {!trainerVideosLoading && <span className="text-[10px] font-normal text-muted-foreground">({trainerVideos.length} videos)</span>}
                  </div>
                  {trainerVideosLoading ? (
                    <div className="text-center text-xs text-muted-foreground py-6">Loading videos…</div>
                  ) : trainerVideos.length === 0 ? (
                    <div className="text-center text-xs text-muted-foreground py-6 border border-dashed border-border rounded-xl">
                      No videos yet — add the first one above
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {trainerVideos.map(v => (
                        <div key={v._id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/40 border border-border">
                          {v.thumbnailUrl ? (
                            <img src={v.thumbnailUrl} alt="" className="w-12 h-9 rounded-lg object-cover flex-shrink-0 bg-black" />
                          ) : (
                            <div className="w-12 h-9 rounded-lg bg-black/40 flex items-center justify-center flex-shrink-0">
                              <span className="text-[16px]">▶</span>
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold text-foreground truncate">{v.title}</div>
                            <div className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-2">
                              {v.durationSeconds ? `${Math.floor(v.durationSeconds / 60)}m ${v.durationSeconds % 60}s` : "—"}
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${v.isPublished ? "bg-green-500/10 text-green-600" : "bg-yellow-500/10 text-yellow-600"}`}>
                                {v.isPublished ? "Published" : "Draft"}
                              </span>
                            </div>
                          </div>
                          <a href={v.videoUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] text-[#ff6b1a] font-bold flex-shrink-0 hover:underline">View</a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Recent Mobile Transactions ── */}
        {mobileMetrics && (
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
              <DollarSign className="w-4 h-4 text-[#ff6b1a]" />
              <h2 className="font-bold text-sm text-foreground">Recent App Signups</h2>
              <span className="ml-auto text-[10px] text-muted-foreground">{mobileMetrics.overview?.monthSignups ?? 0} this month</span>
            </div>
            <div className="divide-y divide-border max-h-64 overflow-y-auto">
              {(mobileMetrics.recentUsers ?? []).slice(0, 10).map((u, i) => (
                <div key={i} className="flex items-center gap-3 px-5 py-3">
                  <div className="w-7 h-7 rounded-full bg-[#ff6b1a]/10 flex items-center justify-center text-[10px] font-black text-[#ff6b1a] flex-shrink-0">
                    {u.email?.[0]?.toUpperCase() ?? "?"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-foreground truncate">{u.email}</div>
                    <div className="text-[10px] text-muted-foreground">{u.subscriptionTier} · {u.isVerified ? "verified" : "unverified"}</div>
                  </div>
                  <div className="text-[10px] text-muted-foreground flex-shrink-0">
                    {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}
                  </div>
                </div>
              ))}
              {(mobileMetrics.recentUsers ?? []).length === 0 && (
                <div className="px-5 py-6 text-center text-xs text-muted-foreground">No users yet</div>
              )}
            </div>
          </div>
        )}

      </div>}

      {activeTab === "analytics" && <div className="space-y-10">
      {/* ── Advanced Analytics tabs ── */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center gap-1 px-5 py-4 border-b border-border">
          <BarChart2 className="w-4 h-4 text-[#ff6b1a]" />
          <h2 className="font-bold text-sm text-foreground mr-4">Advanced Analytics</h2>
          <div className="inline-flex items-center bg-muted rounded-xl p-0.5 border border-border gap-0.5">
            {([
              { id: "web" as AdvTab, label: "Web Intelligence", icon: <Globe className="w-3 h-3" /> },
              { id: "app" as AdvTab, label: "App Analytics", icon: <Smartphone className="w-3 h-3" /> },
              { id: "keys" as AdvTab, label: "API Keys", icon: <Key className="w-3 h-3" /> },
            ] as { id: AdvTab; label: string; icon: React.ReactNode }[]).map(t => (
              <button
                key={t.id}
                onClick={() => setAdvTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  advTab === t.id
                    ? "bg-white dark:bg-[#1a1a18] text-foreground shadow-sm border border-border"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.icon}
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="p-5">
          {/* ── Web Intelligence ── */}
          {advTab === "web" && (
            <div className="space-y-5">
              {/* Revenue KPI tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { label: "Total Revenue", value: `$${saas?.stats?.total_revenue ?? "0.00"}`, accent: true },
                  { label: "Paid Members", value: saas?.stats?.total_subscriptions ?? 0 },
                  { label: "Revenue This Month", value: `$${saas?.stats?.revenue_this_month ?? "0.00"}` },
                ].map(t => (
                  <div key={t.label} className={`rounded-xl border p-4 ${t.accent ? "bg-[#ff6b1a] border-[#ff6b1a]" : "bg-background border-border"}`}>
                    <div className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${t.accent ? "text-white/70" : "text-muted-foreground"}`}>{t.label}</div>
                    <div className={`text-2xl font-black ${t.accent ? "text-white" : "text-foreground"}`}>{t.value}</div>
                  </div>
                ))}
              </div>

              {/* Revenue by plan */}
              {tierBreakdown.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Revenue by Plan</div>
                  <div className="space-y-2">
                    {tierBreakdown.map((t, i) => {
                      const pct = saas?.stats?.total_revenue_cents
                        ? Math.round((t.revenue_cents / saas.stats.total_revenue_cents) * 100)
                        : 0;
                      return (
                        <div key={i} className="rounded-xl border border-border bg-background p-3">
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-semibold text-foreground">{t.plan}</span>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground">
                              <span>{t.count} member{t.count !== 1 ? "s" : ""}</span>
                              <span className="font-bold text-foreground">${t.revenue}</span>
                            </div>
                          </div>
                          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                            <div className="h-full rounded-full bg-[#ff6b1a]" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Recent purchases */}
              {saas && saas.recent_subscriptions.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Recent Purchases</div>
                  <div className="rounded-xl border border-border overflow-hidden">
                    <div className="divide-y divide-border">
                      {saas.recent_subscriptions.map((s, i) => (
                        <div key={i} className="flex items-center gap-4 px-4 py-3">
                          <div className="w-7 h-7 rounded-full bg-[#ff6b1a]/10 flex items-center justify-center flex-shrink-0">
                            <DollarSign className="w-3.5 h-3.5 text-[#ff6b1a]" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold text-foreground truncate">{s.email}</div>
                            <div className="text-[10px] text-muted-foreground">{s.plan}</div>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <div className="text-xs font-bold text-green-600 dark:text-green-400">{fmt(s.amount_cents)}</div>
                            <div className="text-[10px] text-muted-foreground">{timeAgo(s.created_at)}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {tierBreakdown.length === 0 && (saas?.recent_subscriptions.length ?? 0) === 0 && (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  No paid members yet — your first purchase will appear here instantly.
                </div>
              )}
            </div>
          )}

          {/* ── App Analytics ── */}
          {advTab === "app" && (
            <div className="space-y-5">

              {/* Live user KPIs from MongoDB */}
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-2">
                  <Smartphone className="w-3 h-3" /> Live Mobile App Users
                  {mobileMetrics && (
                    <span className="flex items-center gap-1 text-green-500">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse inline-block" />
                      Live
                    </span>
                  )}
                  {mobileMetricsLoading && <RefreshCw className="w-3 h-3 animate-spin text-muted-foreground" />}
                </div>
                {mobileMetrics ? (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {[
                      { label: "Live Users", value: (mobileMetrics.overview?.liveUserCount ?? 0).toLocaleString(), accent: true },
                      { label: "App Accounts", value: (mobileMetrics.overview?.totalUsers ?? 0).toLocaleString() },
                      { label: "Member Users", value: (mobileMetrics.overview?.activeMemberUsers ?? 0).toLocaleString(), accent: true },
                      { label: "Trainer Profiles", value: (mobileMetrics.overview?.activeTrainerProfiles ?? 0).toLocaleString(), accent: true },
                      { label: "Active Subscriptions", value: mobileMetrics.overview?.activeSubscriptions ?? 0, accent: true },
                      { label: "Today's Signups", value: mobileMetrics.overview?.todaySignups ?? 0 },
                      { label: "This Week", value: mobileMetrics.overview?.weekSignups ?? 0 },
                      { label: "This Month", value: mobileMetrics.overview?.monthSignups ?? 0 },
                      { label: "Verified Accounts", value: mobileMetrics.overview?.verifiedUsers ?? 0 },
                      { label: "Unverified", value: mobileMetrics.overview?.unverifiedUsers ?? 0 },
                      { label: "Admin Bypass", value: mobileMetrics.overview?.adminBypassUsers ?? 0 },
                    ].map(t => (
                      <div key={t.label} className={`rounded-xl border p-4 ${(t as any).accent ? "bg-[#ff6b1a]/10 border-[#ff6b1a]/30" : "bg-background border-border"}`}>
                        <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">{t.label}</div>
                        <div className={`text-xl font-black ${(t as any).accent ? "text-[#ff6b1a]" : "text-foreground"}`}>{t.value}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {Array.from({ length: 11 }).map((_, i) => (
                      <div key={i} className="rounded-xl border border-border bg-background p-4 animate-pulse h-16" />
                    ))}
                  </div>
                )}
              </div>

              {/* Subscription breakdown */}
              {mobileMetrics && mobileMetrics.subscriptionBreakdown.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Subscription Breakdown</div>
                  <div className="flex flex-wrap gap-3">
                    {mobileMetrics.subscriptionBreakdown.map(s => {
                      const color = s.tier === "annual" ? "#ff6b1a" : s.tier === "monthly" ? "#06b6d4" : "#6b7280";
                      const label = s.tier === "annual" ? "Annual" : s.tier === "monthly" ? "Monthly" : s.tier === "none" ? "Free" : s.tier;
                      return (
                        <div key={s.tier} className="flex items-center gap-2 px-4 py-2 rounded-full border border-border bg-background text-sm">
                          <div className="w-2 h-2 rounded-full" style={{ background: color }} />
                          <span className="text-muted-foreground capitalize">{label}</span>
                          <span className="font-bold">{s.count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* In-App Activity (from app_events table) */}
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1">
                  <Activity className="w-3 h-3" /> In-App Activity
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: "Total Workouts", value: appA?.stats?.total_workouts ?? 0 },
                    { label: "Active Today", value: appA?.stats?.active_sessions_today ?? 0 },
                    { label: "Calories Today", value: appA?.stats?.calories_burned_today ? `${appA.stats.calories_burned_today.toLocaleString()} kcal` : "0 kcal" },
                    { label: "Avg Duration", value: appA?.stats?.avg_workout_minutes ? `${appA.stats.avg_workout_minutes}m` : "0m" },
                  ].map(t => (
                    <div key={t.label} className="rounded-xl border border-border bg-background p-4">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">{t.label}</div>
                      <div className="text-xl font-black text-foreground">{t.value}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent mobile app signups */}
              {mobileMetrics && mobileMetrics.recentUsers.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1">
                    <UserPlus className="w-3 h-3" /> Recent App Signups
                  </div>
                  <div className="rounded-xl border border-border overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border bg-muted/30 text-muted-foreground text-[10px] uppercase tracking-wide">
                            <th className="text-left px-4 py-2.5 font-medium">Email</th>
                            <th className="text-left px-4 py-2.5 font-medium">Role</th>
                            <th className="text-left px-4 py-2.5 font-medium">Status</th>
                            <th className="text-left px-4 py-2.5 font-medium">Plan</th>
                            <th className="text-left px-4 py-2.5 font-medium">Joined</th>
                          </tr>
                        </thead>
                        <tbody>
                          {mobileMetrics.recentUsers.slice(0, 20).map((u) => {
                            const hasSub = u.subscriptionTier === "monthly" || u.subscriptionTier === "annual";
                            const isExpired = u.subscriptionEndDate && new Date(u.subscriptionEndDate) < new Date();
                            const roleColors: Record<string, string> = { user: "#6366f1", trainer: "#22c55e", admin: "#f59e0b" };
                            return (
                              <tr key={u._id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                                <td className="px-4 py-3 font-medium text-xs max-w-[180px] truncate">{u.email}</td>
                                <td className="px-4 py-3">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold capitalize"
                                    style={{ background: `${roleColors[u.role] ?? "#6b7280"}20`, color: roleColors[u.role] ?? "#6b7280" }}>
                                    {u.role}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  {u.isVerified
                                    ? <span className="text-[10px] text-green-400 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />Verified</span>
                                    : <span className="text-[10px] text-yellow-400 flex items-center gap-1"><AlertCircle className="w-3 h-3" />Unverified</span>
                                  }
                                </td>
                                <td className="px-4 py-3 text-[10px]">
                                  {hasSub && !isExpired
                                    ? <span className="text-[#ff6b1a] font-bold capitalize">{u.subscriptionTier}</span>
                                    : <span className="text-muted-foreground">Free</span>
                                  }
                                </td>
                                <td className="px-4 py-3 text-[10px] text-muted-foreground">{timeAgo(u.createdAt)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── API Keys ── */}
          {advTab === "keys" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1">
                  <Key className="w-3 h-3" /> Developer API Keys
                </div>
              </div>
              {keys.length === 0 ? (
                <div className="rounded-xl border border-border bg-background p-8 text-center">
                  <Key className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                  <div className="text-sm font-semibold text-foreground mb-1">No API Keys Configured</div>
                  <div className="text-xs text-muted-foreground">API keys for third-party integrations will appear here.</div>
                </div>
              ) : (
                <div className="space-y-2">
                  {keys.map((k, i) => (
                    <div key={i} className="flex items-center gap-4 px-4 py-3 rounded-xl border border-border bg-background">
                      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${k.is_active ? "bg-green-500" : "bg-muted-foreground/30"}`} />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-foreground">{k.label || k.id}</div>
                        <div className="text-[10px] text-muted-foreground">Scope: {k.scope} · Created {timeAgo(k.created_at)}</div>
                      </div>
                      {k.last_used_at && (
                        <div className="text-[10px] text-muted-foreground flex-shrink-0">Last used {timeAgo(k.last_used_at)}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      </div>}

      {activeTab === "clients" && (
        <div className="space-y-8">

          {/* ── TrainWithMax Live Revenue Total ── */}
          {(() => {
            const total = pricingClients.reduce((sum, c) => sum + parseFloat(c.tier.replace("$", "")), 0);
            const count19 = pricingClients.filter(c => c.tier === "$19.99").length;
            const count99 = pricingClients.filter(c => c.tier === "$99.99").length;
            const count749 = pricingClients.filter(c => c.tier === "$989.99").length;
            return (
              <div className="rounded-3xl overflow-hidden" style={{ background: "linear-gradient(135deg,#051a0a 0%,#0a2d14 60%,#001a08 100%)", border: "1px solid rgba(34,197,94,0.3)", boxShadow: "0 0 40px rgba(34,197,94,0.12)" }}>
                <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="relative flex-shrink-0">
                      <div className="w-3.5 h-3.5 rounded-full bg-[#22c55e]" style={{ boxShadow: "0 0 10px #22c55e" }} />
                      <div className="absolute inset-0 rounded-full bg-[#22c55e] animate-ping opacity-50" />
                    </div>
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-[3px] text-[#22c55e]/60">TrainWithMax · Live Revenue</div>
                      <div className="text-4xl font-black text-[#22c55e] leading-none mt-0.5">
                        ${total.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-[#22c55e]/40 font-semibold mt-1">
                        {pricingClients.length} client{pricingClients.length !== 1 ? "s" : ""} total
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-4 sm:gap-8">
                    {[
                      { tier: "$19.99", count: count19, label: "Consult" },
                      { tier: "$99.99", count: count99, label: "3-Month" },
                      { tier: "$989.99", count: count749, label: "6-Month" },
                    ].map(t => (
                      <div key={t.tier} className="text-center">
                        <div className="text-[10px] font-black uppercase tracking-wider text-[#22c55e]/40">{t.label}</div>
                        <div className="text-2xl font-black text-white">{t.count}</div>
                        <div className="text-[10px] font-semibold text-[#22c55e]/60">{t.tier}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ── Live Revenue Log ── */}
          <div className="rounded-3xl overflow-hidden" style={{ background: "#0b1120", border: "1px solid rgba(34,197,94,0.15)" }}>
            <div className="flex items-center gap-3 px-6 py-4" style={{ borderBottom: "1px solid rgba(34,197,94,0.1)" }}>
              <div className="relative flex-shrink-0">
                <div className="w-2 h-2 rounded-full bg-[#22c55e]" />
                <div className="absolute inset-0 rounded-full bg-[#22c55e] animate-ping opacity-60" />
              </div>
              <div className="text-sm font-black text-white">Revenue Log</div>
              <div className="text-[10px] font-semibold text-[#22c55e]/50 ml-1">— live · newest first</div>
            </div>
            <div className="divide-y" style={{ divideColor: "rgba(34,197,94,0.07)", maxHeight: 260, overflowY: "auto" }}>
              {pricingClients.length === 0 ? (
                <div className="px-6 py-8 text-center text-[11px] font-semibold text-[#22c55e]/30 uppercase tracking-widest">
                  Waiting for first purchase…
                </div>
              ) : (
                [...pricingClients]
                  .sort((a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime())
                  .map((c, i) => {
                    const tierColor = c.tier === "$989.99" ? "#a78bfa" : c.tier === "$99.99" ? "#06b6d4" : "#ff6b1a";
                    return (
                      <div key={c.id} className="flex items-center gap-4 px-6 py-3" style={{ background: i === 0 ? "rgba(34,197,94,0.04)" : "transparent" }}>
                        {i === 0 && (
                          <div className="w-1.5 h-1.5 rounded-full bg-[#22c55e] flex-shrink-0 animate-pulse" />
                        )}
                        {i !== 0 && <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "rgba(255,255,255,0.1)" }} />}
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-black text-white truncate">{c.name}</div>
                          <div className="text-[10px] text-white/30 font-semibold">{c.email}</div>
                        </div>
                        <div className="text-sm font-black flex-shrink-0" style={{ color: tierColor }}>{c.tier}</div>
                        <div className="text-[10px] text-white/25 font-semibold flex-shrink-0 w-20 text-right">
                          {new Date(c.joinedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" })}
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          </div>

          {/* ── Header KPI row ── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: "Total Consulting", value: consultClients.length, color: "#ff6b1a", sub: "$19.99 / meeting" },
              { label: "Scheduled", value: consultClients.filter(c => c.status === "scheduled").length, color: "#3b82f6", sub: "upcoming meetings" },
              { label: "Completed", value: consultClients.filter(c => c.status === "completed").length, color: "#22c55e", sub: "sessions done" },
              { label: "Tier Clients", value: pricingClients.length, color: "#a78bfa", sub: "across all plans" },
            ].map(k => (
              <div key={k.label} className="rounded-2xl p-5 border border-border bg-card">
                <div className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--muted-foreground)" }}>{k.label}</div>
                <div className="text-3xl font-black" style={{ color: k.color }}>{k.value}</div>
                <div className="text-[10px] mt-1" style={{ color: "var(--muted-foreground)" }}>{k.sub}</div>
              </div>
            ))}
          </div>

          {/* ── Sub-tab switcher ── */}
          <div className="flex gap-2">
            {([
              { id: "meetings" as const, label: "Consulting Meetings · $19.99", Icon: Clock },
              { id: "pricing"  as const, label: "Pricing Tier Breakdown",        Icon: Layers },
            ]).map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setCeoClientsTab(id)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all"
                style={ceoClientsTab === id
                  ? { background: "#ff6b1a", color: "#fff", boxShadow: "0 2px 12px rgba(255,107,26,0.35)" }
                  : { background: "var(--muted)", color: "var(--muted-foreground)", border: "1px solid var(--border)" }}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* ══════════════════════════════════════════════
              SUB-MODULE 1 — CONSULTING MEETINGS ($19.99)
          ══════════════════════════════════════════════ */}
          {ceoClientsTab === "meetings" && (
            <div className="rounded-3xl overflow-hidden" style={{ background: "#111827", border: "1px solid rgba(255,255,255,0.08)", boxShadow: "0 16px 48px rgba(0,0,0,0.22)" }}>

              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,107,26,0.15)", border: "1px solid rgba(255,107,26,0.3)" }}>
                    <Clock className="w-4 h-4" style={{ color: "#ff6b1a" }} />
                  </div>
                  <div>
                    <div className="text-sm font-black text-white">Consulting Meetings</div>
                    <div className="text-[10px] font-semibold" style={{ color: "rgba(255,255,255,0.35)" }}>
                      $19.99 per session · {consultClients.length} client{consultClients.length !== 1 ? "s" : ""} total
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setShowAddConsult(v => !v)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all"
                  style={{ background: "rgba(255,107,26,0.15)", border: "1px solid rgba(255,107,26,0.3)", color: "#ff6b1a" }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Client
                </button>
              </div>

              {/* Add form */}
              {showAddConsult && (
                <div className="px-6 py-5 space-y-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.02)" }}>
                  <div className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "#ff6b1a" }}>New Consulting Client</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {[
                      { key: "name", label: "Full Name *", type: "text", placeholder: "Jane Smith" },
                      { key: "email", label: "Email *", type: "email", placeholder: "redacted-839df8f32883@example.invalid" },
                      { key: "phone", label: "Phone", type: "tel", placeholder: "000-618-2648" },
                      { key: "meetingDate", label: "Meeting Date *", type: "date", placeholder: "" },
                      { key: "meetingTime", label: "Meeting Time *", type: "time", placeholder: "" },
                      { key: "notes", label: "Notes", type: "text", placeholder: "Goals, focus areas…" },
                    ].map(field => (
                      <div key={field.key}>
                        <div className="text-[10px] font-black uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>{field.label}</div>
                        <input
                          type={field.type}
                          placeholder={field.placeholder}
                          value={consultForm[field.key as keyof typeof consultForm]}
                          onChange={e => setConsultForm(f => ({ ...f, [field.key]: e.target.value }))}
                          className="w-full rounded-xl px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-[#ff6b1a]"
                          style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-3 pt-1">
                    <button
                      onClick={saveConsultClient}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black uppercase tracking-wider transition-all"
                      style={{ background: "linear-gradient(135deg,#ff6b1a,#e85f00)", color: "#fff", boxShadow: "0 4px 16px rgba(255,107,26,0.3)" }}
                    >
                      <CheckCircle2 className="w-4 h-4" /> Save Client
                    </button>
                    <button
                      onClick={() => setShowAddConsult(false)}
                      className="px-5 py-2.5 rounded-xl text-sm font-black uppercase tracking-wider"
                      style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)" }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Client list */}
              {consultClients.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  <Clock className="w-10 h-10 mx-auto mb-3" style={{ color: "rgba(255,255,255,0.1)" }} />
                  <div className="text-sm font-bold text-white/40">No consulting clients yet</div>
                  <div className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.2)" }}>Click "Add Client" to schedule your first $19.99 session</div>
                </div>
              ) : (
                <div className="divide-y" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                  {consultClients.map(c => {
                    const statusConfig = {
                      scheduled:  { label: "Scheduled",  color: "#3b82f6", bg: "rgba(59,130,246,0.15)"  },
                      completed:  { label: "Completed",  color: "#22c55e", bg: "rgba(34,197,94,0.15)"   },
                      cancelled:  { label: "Cancelled",  color: "#ef4444", bg: "rgba(239,68,68,0.15)"   },
                    }[c.status];
                    return (
                      <div key={c.id} className="flex items-start gap-4 px-6 py-4">
                        {/* Avatar */}
                        <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-black text-white" style={{ background: "rgba(255,107,26,0.25)" }}>
                          {c.name.charAt(0).toUpperCase()}
                        </div>
                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black text-white">{c.name}</span>
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: statusConfig.bg, color: statusConfig.color }}>{statusConfig.label}</span>
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: "rgba(255,107,26,0.15)", color: "#ff6b1a" }}>$19.99</span>
                          </div>
                          <div className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.45)" }}>{c.email}{c.phone ? ` · ${c.phone}` : ""}</div>
                          <div className="flex items-center gap-1.5 mt-1.5">
                            <Clock className="w-3 h-3 flex-shrink-0" style={{ color: "#ff6b1a" }} />
                            <span className="text-xs font-semibold text-white/70">{formatMeetingDateTime(c.meetingDate, c.meetingTime)}</span>
                          </div>
                          {c.notes && <div className="text-[11px] mt-1 italic" style={{ color: "rgba(255,255,255,0.3)" }}>{c.notes}</div>}
                        </div>
                        {/* Actions */}
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          {c.status === "scheduled" && (
                            <button
                              onClick={() => updateConsultStatus(c.id, "completed")}
                              title="Mark complete"
                              className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
                              style={{ background: "rgba(34,197,94,0.12)", color: "#22c55e" }}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {c.status !== "cancelled" && (
                            <button
                              onClick={() => updateConsultStatus(c.id, "cancelled")}
                              title="Cancel"
                              className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
                              style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444" }}
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => deleteConsultClient(c.id)}
                            title="Delete"
                            className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
                            style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.25)" }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Revenue summary footer */}
              {consultClients.length > 0 && (
                <div className="px-6 py-3 flex items-center gap-4" style={{ borderTop: "1px solid rgba(255,255,255,0.06)", background: "rgba(255,107,26,0.04)" }}>
                  <DollarSign className="w-4 h-4 flex-shrink-0" style={{ color: "#ff6b1a" }} />
                  <span className="text-xs font-black uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.35)" }}>
                    Total Consulting Revenue:
                  </span>
                  <span className="text-sm font-black" style={{ color: "#ff6b1a" }}>
                    ${(consultClients.filter(c => c.status !== "cancelled").length * 19.99).toFixed(2)}
                  </span>
                  <span className="text-[10px] ml-auto" style={{ color: "rgba(255,255,255,0.2)" }}>
                    {consultClients.filter(c => c.status !== "cancelled").length} billable sessions @ $19.99
                  </span>
                </div>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════
              SUB-MODULE 2 — PRICING TIER BREAKDOWN
          ══════════════════════════════════════════════ */}
          {ceoClientsTab === "pricing" && (
            <div className="space-y-6">

              {/* Add client panel */}
              <div className="rounded-3xl overflow-hidden" style={{ background: "#111827", border: "1px solid rgba(255,255,255,0.08)" }}>
                <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "rgba(167,139,250,0.15)", border: "1px solid rgba(167,139,250,0.3)" }}>
                      <Layers className="w-4 h-4" style={{ color: "#a78bfa" }} />
                    </div>
                    <div>
                      <div className="text-sm font-black text-white">Pricing Tier Breakdown</div>
                      <div className="text-[10px] font-semibold" style={{ color: "rgba(255,255,255,0.35)" }}>
                        Track which clients signed up for each plan
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowAddPricing(v => !v)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all"
                    style={{ background: "rgba(167,139,250,0.15)", border: "1px solid rgba(167,139,250,0.3)", color: "#a78bfa" }}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Add Client
                  </button>
                </div>

                {/* Add form */}
                {showAddPricing && (
                  <div className="px-6 py-5 space-y-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.02)" }}>
                    <div className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "#a78bfa" }}>Add Client to Tier</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {[
                        { key: "name",  label: "Full Name *", type: "text",  placeholder: "John Doe"          },
                        { key: "email", label: "Email *",     type: "email", placeholder: "redacted-fab1e2e699b3@example.invalid"    },
                        { key: "phone", label: "Phone",       type: "tel",   placeholder: "000-618-2648"    },
                        { key: "notes", label: "Notes",       type: "text",  placeholder: "Goals, referral…"  },
                      ].map(field => (
                        <div key={field.key}>
                          <div className="text-[10px] font-black uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>{field.label}</div>
                          <input
                            type={field.type}
                            placeholder={field.placeholder}
                            value={pricingForm[field.key as keyof typeof pricingForm] as string}
                            onChange={e => setPricingForm(f => ({ ...f, [field.key]: e.target.value }))}
                            className="w-full rounded-xl px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-[#a78bfa]"
                            style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
                          />
                        </div>
                      ))}
                      <div>
                        <div className="text-[10px] font-black uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>Pricing Tier *</div>
                        <select
                          value={pricingForm.tier}
                          onChange={e => setPricingForm(f => ({ ...f, tier: e.target.value as PricingClient["tier"] }))}
                          className="w-full rounded-xl px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-[#a78bfa]"
                          style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
                        >
                          <option value="$19.99">$19.99 — Starter / Consulting</option>
                          <option value="$99.99">$99.99 — Standard Coaching</option>
                          <option value="$989.99">$989.99 — Premium / Elite</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex gap-3 pt-1">
                      <button
                        onClick={savePricingClient}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black uppercase tracking-wider transition-all"
                        style={{ background: "linear-gradient(135deg,#a78bfa,#7c3aed)", color: "#fff", boxShadow: "0 4px 16px rgba(167,139,250,0.3)" }}
                      >
                        <CheckCircle2 className="w-4 h-4" /> Save Client
                      </button>
                      <button
                        onClick={() => setShowAddPricing(false)}
                        className="px-5 py-2.5 rounded-xl text-sm font-black uppercase tracking-wider"
                        style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)" }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Revenue totals bar */}
                <div className="grid grid-cols-3 divide-x px-0 py-0" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)", borderColor: "rgba(255,255,255,0.07)" }}>
                  {([
                    { tier: "$19.99" as const,  label: "Starter",  color: "#ff6b1a", bg: "rgba(255,107,26,0.08)"  },
                    { tier: "$99.99" as const,  label: "Standard", color: "#3b82f6", bg: "rgba(59,130,246,0.08)"  },
                    { tier: "$989.99" as const, label: "Premium",  color: "#22c55e", bg: "rgba(34,197,94,0.08)"   },
                  ]).map(({ tier, label, color, bg }) => {
                    const clients = pricingClients.filter(c => c.tier === tier);
                    const revenue = clients.length * parseFloat(tier.replace("$",""));
                    return (
                      <div key={tier} className="px-6 py-4 flex flex-col items-center" style={{ background: bg }}>
                        <div className="text-[10px] font-black uppercase tracking-widest mb-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>{label}</div>
                        <div className="text-2xl font-black" style={{ color }}>{tier}</div>
                        <div className="text-xs font-bold mt-1" style={{ color: "rgba(255,255,255,0.5)" }}>{clients.length} client{clients.length !== 1 ? "s" : ""}</div>
                        <div className="text-[11px] font-black mt-0.5" style={{ color }}>${revenue.toFixed(2)} total</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Three tier columns */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {([
                  { tier: "$19.99" as const,  label: "Starter / Consulting", color: "#ff6b1a", border: "rgba(255,107,26,0.25)", bg: "rgba(255,107,26,0.08)", icon: <DollarSign className="w-4 h-4" /> },
                  { tier: "$99.99" as const,  label: "Standard Coaching",    color: "#3b82f6", border: "rgba(59,130,246,0.25)", bg: "rgba(59,130,246,0.08)", icon: <TrendingUp className="w-4 h-4" /> },
                  { tier: "$989.99" as const, label: "Premium / Elite",      color: "#22c55e", border: "rgba(34,197,94,0.25)",  bg: "rgba(34,197,94,0.08)",  icon: <Star className="w-4 h-4" /> },
                ]).map(({ tier, label, color, border, bg, icon }) => {
                  const tierClients = pricingClients.filter(c => c.tier === tier);
                  return (
                    <div key={tier} className="rounded-2xl overflow-hidden" style={{ background: "#111827", border: `1px solid ${border}` }}>
                      {/* Tier header */}
                      <div className="px-5 py-4 flex items-center gap-3" style={{ borderBottom: `1px solid ${border}`, background: bg }}>
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${color}22`, color }}>
                          {icon}
                        </div>
                        <div>
                          <div className="text-base font-black" style={{ color }}>{tier}</div>
                          <div className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.35)" }}>{label}</div>
                        </div>
                        <div className="ml-auto text-right">
                          <div className="text-xl font-black text-white">{tierClients.length}</div>
                          <div className="text-[10px]" style={{ color: "rgba(255,255,255,0.3)" }}>client{tierClients.length !== 1 ? "s" : ""}</div>
                        </div>
                      </div>

                      {/* Client list */}
                      {tierClients.length === 0 ? (
                        <div className="px-5 py-8 text-center">
                          <UserPlus className="w-6 h-6 mx-auto mb-2" style={{ color: "rgba(255,255,255,0.1)" }} />
                          <div className="text-xs" style={{ color: "rgba(255,255,255,0.2)" }}>No clients yet</div>
                        </div>
                      ) : (
                        <div className="divide-y" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                          {tierClients.map(c => (
                            <div key={c.id} className="flex items-center gap-3 px-5 py-3">
                              <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-black text-white" style={{ background: `${color}25` }}>
                                {c.name.charAt(0).toUpperCase()}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-xs font-black text-white truncate">{c.name}</div>
                                <div className="text-[10px] truncate" style={{ color: "rgba(255,255,255,0.35)" }}>{c.email}</div>
                                {c.notes && <div className="text-[10px] italic mt-0.5" style={{ color: "rgba(255,255,255,0.2)" }}>{c.notes}</div>}
                              </div>
                              <div className="flex items-center gap-2 flex-shrink-0">
                                <div className="text-[10px] font-semibold" style={{ color: "rgba(255,255,255,0.25)" }}>
                                  {new Date(c.joinedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                                </div>
                                <button
                                  onClick={() => deletePricingClient(c.id)}
                                  className="w-6 h-6 rounded-lg flex items-center justify-center"
                                  style={{ background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.2)" }}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Grand total */}
              {pricingClients.length > 0 && (
                <div className="rounded-2xl px-6 py-4 flex items-center gap-4" style={{ background: "rgba(255,107,26,0.06)", border: "1px solid rgba(255,107,26,0.2)" }}>
                  <DollarSign className="w-5 h-5 flex-shrink-0" style={{ color: "#ff6b1a" }} />
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.35)" }}>Total Tier Revenue</div>
                    <div className="text-2xl font-black" style={{ color: "#ff6b1a" }}>
                      ${pricingClients.reduce((sum, c) => sum + parseFloat(c.tier.replace("$","")), 0).toFixed(2)}
                    </div>
                  </div>
                  <div className="ml-auto grid grid-cols-3 gap-6 text-center">
                    {(["$19.99","$99.99","$989.99"] as const).map(tier => (
                      <div key={tier}>
                        <div className="text-[10px] font-black" style={{ color: "rgba(255,255,255,0.3)" }}>{tier}</div>
                        <div className="text-sm font-black text-white">{pricingClients.filter(c => c.tier === tier).length}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

        </div>
      )}

      {activeTab === "agent" && (
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <img src="/p2p-portal/algo-army-logo-transparent.png" alt="Algorithm Army" className="w-8 h-8 object-contain rounded-lg bg-white p-0.5" />
            <div>
              <h2 className="font-black text-base text-foreground">Super Agent BlackOps</h2>
              <p className="text-xs text-muted-foreground">Observe · Learn · Fingerprint · 10X · Automate</p>
            </div>
          </div>
          <AgentBlackOps />
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          USERS TAB — Trainer | User dual-side live preview
      ══════════════════════════════════════════════════════════════════════ */}
      {activeTab === "users" && (
        <div className="space-y-6">

          {/* ── User administration header ── */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
              <h2 className="font-black text-lg text-foreground">App Users</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Manage customer accounts and subscription access</p>
            </div>

            <div className="flex items-center gap-3">
              {/* Live indicator */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setUsersLive(v => !v)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all"
                  style={usersLive
                    ? { borderColor: "#22c55e", color: "#22c55e", background: "rgba(34,197,94,0.08)" }
                    : { borderColor: "var(--border)", color: "var(--muted-foreground)" }}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={usersLive ? { background: "#22c55e", animation: "pulse 2s infinite" } : { background: "var(--muted-foreground)" }}
                  />
                  {usersLive ? "Live" : "Paused"}
                </button>
                <button
                  onClick={() => { fetchUsers(userFilter, userPage); fetchUserMetrics(); }}
                  className="p-2 rounded-lg border border-border hover:bg-muted transition-all"
                  title="Refresh now"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-muted-foreground ${usersLoading ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>
          </div>

          {/* ── Metrics strip (always visible) ── */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: "Live Users",     value: userMetrics?.overview?.liveUserCount ?? userMetrics?.overview?.totalUsers ?? userTotal, icon: <Users className="w-4 h-4" />, accent: false },
              { label: "Active Subs",    value: userMetrics?.overview?.activeSubscriptions ?? "—",                    icon: <Crown className="w-4 h-4" />,      accent: true  },
              { label: "Verified",       value: userMetrics?.overview?.verifiedUsers ?? "—",                           icon: <UserCheck className="w-4 h-4" />,  accent: false },
              { label: "New This Week",  value: userMetrics?.overview?.signupsThisWeek ?? "—",                        icon: <UserPlus className="w-4 h-4" />,   accent: false },
              { label: "AI Trainers",    value: userMetrics?.overview?.totalTrainers ?? trainerRoster.length,         icon: <Dumbbell className="w-4 h-4" />,   accent: false },
            ].map(c => (
              <div key={c.label} className={`rounded-2xl p-4 border flex flex-col gap-2 ${c.accent ? "bg-[#ff6b1a]/8 border-[#ff6b1a]/25" : "bg-card border-border"}`}>
                <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${c.accent ? "bg-[#ff6b1a]/15 text-[#ff6b1a]" : "bg-muted text-muted-foreground"}`}>
                  {c.icon}
                </span>
                <div className={`text-2xl font-black ${c.accent ? "text-[#ff6b1a]" : "text-foreground"}`}>{c.value}</div>
                <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{c.label}</div>
              </div>
            ))}
          </div>

          {/* ════════════════════════════════
              USER SIDE — app experience preview
          ════════════════════════════════ */}
          {userSide === "user" && (
            <div className="space-y-8">

              {/* ── Trainer Catalog (what users browse) ── */}
              <div className="hidden">
                <div className="px-5 py-4 border-b border-border flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex items-center gap-2 flex-1">
                    <Dumbbell className="w-4 h-4 text-[#ff6b1a]" />
                    <h3 className="font-black text-sm">Trainer Catalog</h3>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#ff6b1a]/10 text-[#ff6b1a]">
                      {catalogLoading ? "…" : `${catalogTotal} trainers`}
                    </span>
                  </div>
                  {/* Search */}
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                    <input
                      className="pl-8 pr-3 py-1.5 rounded-xl border border-border bg-background text-sm w-52"
                      placeholder="Search trainers…"
                      value={catalogSearch}
                      onChange={e => { setCatalogSearch(e.target.value); setCatalogPage(1); }}
                      onKeyDown={e => e.key === "Enter" && fetchCatalog(catalogSpecialty, catalogGender, 1, catalogSearch)}
                    />
                  </div>
                </div>

                {/* Gender + Category filter pills */}
                <div className="px-5 py-3 border-b border-border space-y-2">
                  {/* Gender row */}
                  <div className="flex gap-2 overflow-x-auto">
                    {[
                      { id: "all",    label: "👥 All" },
                      { id: "male",   label: "♂ Male" },
                      { id: "female", label: "♀ Female" },
                    ].map(g => (
                      <button
                        key={g.id}
                        onClick={() => { setCatalogGender(g.id); setCatalogPage(1); fetchCatalog(catalogSpecialty, g.id, 1, catalogSearch); }}
                        className="px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider whitespace-nowrap flex-shrink-0 transition-all"
                        style={catalogGender === g.id
                          ? { background: "#ff6b1a", color: "#fff" }
                          : { background: "var(--muted)", color: "var(--muted-foreground)" }}
                      >{g.label}</button>
                    ))}
                  </div>
                  {/* Specialty row */}
                  <div className="flex gap-2 overflow-x-auto">
                    {[
                      { id: "all",               label: "All Goals" },
                      { id: "weight_loss",        label: "🔥 Weight Loss" },
                      { id: "muscle_gain",        label: "💪 Muscle" },
                      { id: "boxing",             label: "🥊 Combat Sports" },
                      { id: "maintain_physique",  label: "🧘 Abs" },
                      { id: "nutrition",          label: "🏃 Cardio" },
                    ].map(s => (
                      <button
                        key={s.id}
                        onClick={() => { setCatalogSpecialty(s.id); setCatalogPage(1); fetchCatalog(s.id, catalogGender, 1, catalogSearch); }}
                        className="px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider whitespace-nowrap flex-shrink-0 transition-all"
                        style={catalogSpecialty === s.id
                          ? { background: "#1a1a2e", color: "#fff" }
                          : { background: "var(--muted)", color: "var(--muted-foreground)" }}
                      >{s.label}</button>
                    ))}
                  </div>
                </div>

                {/* Trainer cards grid */}
                <div className="p-5">
                  {catalogLoading ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <div key={i} className="rounded-2xl bg-muted animate-pulse h-52" />
                      ))}
                    </div>
                  ) : catalogTrainers.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground text-sm">No trainers found</div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                      {catalogTrainers.map(t => {
                        const specLabel: Record<string, string> = {
                          muscle_gain: "Muscle", weight_loss: "Weight Loss",
                          maintain_physique: "Maintain", boxing: "Boxing", nutrition: "Nutrition",
                        };
                        const specColor: Record<string, string> = {
                          muscle_gain: "#f59e0b", weight_loss: "#ef4444",
                          maintain_physique: "#06b6d4", boxing: "#8b5cf6", nutrition: "#22c55e",
                        };
                        const initials = (t.name ?? "?").split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase();
                        const color = specColor[t.specialty] ?? "#ff6b1a";
                        return (
                          <div key={t._id} className="rounded-2xl border border-border bg-card overflow-hidden flex flex-col hover:shadow-lg transition-all group">
                            {/* Photo */}
                            <div className="relative w-full aspect-square bg-muted flex items-center justify-center overflow-hidden">
                              {t.profileImage ? (
                                <img src={t.profileImage} alt={t.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-2xl font-black" style={{ background: `${color}18`, color }}>
                                  {initials}
                                </div>
                              )}
                              <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[9px] font-black uppercase" style={{ background: color, color: "#fff" }}>
                                {specLabel[t.specialty] ?? t.specialty}
                              </div>
                            </div>
                            {/* Info */}
                            <div className="p-3 flex flex-col gap-1 flex-1">
                              <div className="font-black text-sm text-foreground truncate">{t.name}</div>
                              {t.rating && (
                                <div className="flex items-center gap-1">
                                  <Star className="w-3 h-3 fill-[#ff6b1a] text-[#ff6b1a]" />
                                  <span className="text-xs font-bold text-[#ff6b1a]">{Number(t.rating).toFixed(1)}</span>
                                  {t.yearsExperience && <span className="text-[10px] text-muted-foreground ml-1">{t.yearsExperience}yr exp</span>}
                                </div>
                              )}
                              {t.bio && (
                                <p className="text-[10px] text-muted-foreground line-clamp-2 mt-0.5">{t.bio}</p>
                              )}
                              <div className="mt-auto pt-2 flex items-center justify-between">
                                <span className="text-[10px] text-muted-foreground">{t.subscriberCount ?? 0} subscribers</span>
                                <span className="text-[10px] font-black" style={{ color }}>
                                  {t.subscriptionPrice?.free ? "Free" : t.subscriptionPrice?.paid ? `$${t.subscriptionPrice.paid}/mo` : "Free"}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Catalog pagination */}
                  {catalogTotal > 24 && (
                    <div className="flex items-center justify-between mt-6">
                      <span className="text-xs text-muted-foreground">Page {catalogPage} of {Math.ceil(catalogTotal / 24)}</span>
                      <div className="flex gap-2">
                        <button
                          disabled={catalogPage <= 1}
                          onClick={() => { const p = catalogPage - 1; setCatalogPage(p); fetchCatalog(catalogSpecialty, catalogGender, p, catalogSearch); }}
                          className="px-3 py-1.5 rounded-lg border border-border text-xs font-bold disabled:opacity-40 hover:bg-muted transition-all"
                        >← Prev</button>
                        <button
                          disabled={catalogPage >= Math.ceil(catalogTotal / 24)}
                          onClick={() => { const p = catalogPage + 1; setCatalogPage(p); fetchCatalog(catalogSpecialty, catalogGender, p, catalogSearch); }}
                          className="px-3 py-1.5 rounded-lg border border-border text-xs font-bold disabled:opacity-40 hover:bg-muted transition-all"
                        >Next →</button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* ── Content Feed (what users watch) ── */}
              <div className="hidden">
                <div className="px-5 py-4 border-b border-border flex items-center gap-2">
                  <Film className="w-4 h-4 text-[#ff6b1a]" />
                  <h3 className="font-black text-sm">Content Feed</h3>
                  <span className="text-[10px] text-muted-foreground ml-1">— workout videos visible to users</span>
                  <button onClick={fetchContentFeed} className="ml-auto p-1.5 rounded-lg hover:bg-muted transition-all">
                    <RefreshCw className={`w-3 h-3 text-muted-foreground ${contentLoading ? "animate-spin" : ""}`} />
                  </button>
                </div>
                <div className="p-5">
                  {contentLoading ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <div key={i} className="rounded-xl bg-muted animate-pulse aspect-video" />
                      ))}
                    </div>
                  ) : contentFeed.length === 0 ? (
                    <div className="text-center py-12">
                      <Film className="w-8 h-8 text-muted-foreground mx-auto mb-3 opacity-30" />
                      <p className="text-sm text-muted-foreground">No content in feed yet</p>
                      <p className="text-xs text-muted-foreground mt-1">Videos posted by trainers appear here</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                      {contentFeed.map(item => (
                        <div key={item._id} className="rounded-xl border border-border overflow-hidden group hover:shadow-md transition-all">
                          <div className="relative aspect-video bg-muted flex items-center justify-center overflow-hidden">
                            {item.thumbnailUrl ? (
                              <img src={item.thumbnailUrl} alt={item.title} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-[#ff6b1a]/5">
                                <Film className="w-6 h-6 text-[#ff6b1a]/40" />
                              </div>
                            )}
                            {item.durationSeconds && (
                              <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[9px] font-black bg-black/70 text-white">
                                {Math.floor(item.durationSeconds / 60)}:{String(item.durationSeconds % 60).padStart(2, "0")}
                              </span>
                            )}
                          </div>
                          <div className="p-2">
                            <p className="text-xs font-bold text-foreground line-clamp-2">{item.title}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* ── User List (admin view of real users) ── */}
              <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-border flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex items-center gap-2 flex-1">
                    <Users className="w-4 h-4 text-[#ff6b1a]" />
                    <h3 className="font-black text-sm">App Users</h3>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#ff6b1a]/10 text-[#ff6b1a]">
                      {usersLoading ? "…" : `${userTotal} total`}
                    </span>
                    {usersLastRefresh && (
                      <span className="text-[10px] text-muted-foreground ml-2">
                        Updated {timeAgo(usersLastRefresh.toISOString())}
                      </span>
                    )}
                  </div>
                  {/* Search */}
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                    <input
                      className="pl-8 pr-3 py-1.5 rounded-xl border border-border bg-background text-sm w-52"
                      placeholder="Search by email…"
                      value={userSearch}
                      onChange={e => setUserSearch(e.target.value)}
                    />
                  </div>
                </div>

                {/* Filter pills */}
                <div className="px-5 py-3 border-b border-border flex gap-2 overflow-x-auto">
                  {([
                    { id: "all",         label: "All" },
                    { id: "today",       label: "Today" },
                    { id: "week",        label: "This Week" },
                    { id: "month",       label: "This Month" },
                    { id: "active_subs", label: "Active Subs" },
                    { id: "verified",    label: "Verified" },
                    { id: "unverified",  label: "Unverified" },
                  ] as { id: UserFilter; label: string }[]).map(f => (
                    <button
                      key={f.id}
                      onClick={() => { setUserFilter(f.id); setUserPage(1); fetchUsers(f.id, 1); }}
                      className="px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider whitespace-nowrap flex-shrink-0 transition-all"
                      style={userFilter === f.id
                        ? { background: "#ff6b1a", color: "#fff" }
                        : { background: "var(--muted)", color: "var(--muted-foreground)" }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* User table */}
                <div className="overflow-x-auto">
                  {usersLoading ? (
                    <div className="p-8 text-center text-sm text-muted-foreground">Loading users…</div>
                  ) : users.filter(u => !userSearch || u.email.toLowerCase().includes(userSearch.toLowerCase()) || `${u.firstName} ${u.lastName}`.toLowerCase().includes(userSearch.toLowerCase())).length === 0 ? (
                    <div className="p-8 text-center text-sm text-muted-foreground">No users found</div>
                  ) : (
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left px-5 py-3 text-[10px] font-black uppercase tracking-widest text-muted-foreground">User</th>
                          <th className="text-left px-3 py-3 text-[10px] font-black uppercase tracking-widest text-muted-foreground hidden sm:table-cell">Role</th>
                          <th className="text-left px-3 py-3 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Plan</th>
                          <th className="text-left px-3 py-3 text-[10px] font-black uppercase tracking-widest text-muted-foreground hidden md:table-cell">Joined</th>
                          <th className="text-left px-3 py-3 text-[10px] font-black uppercase tracking-widest text-muted-foreground hidden lg:table-cell">Status</th>
                          <th className="text-right px-5 py-3 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {users
                          .filter(u => !userSearch || u.email.toLowerCase().includes(userSearch.toLowerCase()) || `${u.firstName} ${u.lastName}`.toLowerCase().includes(userSearch.toLowerCase()))
                          .map(u => {
                            const initials = [u.firstName?.[0], u.lastName?.[0]].filter(Boolean).join("").toUpperCase() || u.email[0].toUpperCase();
                            const tierColor: Record<string, string> = { annual: "#ff6b1a", monthly: "#06b6d4" };
                            const roleColor: Record<string, string> = { admin: "#f59e0b", trainer: "#22c55e", user: "#6366f1" };
                            const isBusy = userActionBusy === u._id;
                            const subActive = u.subscriptionEndDate && new Date(u.subscriptionEndDate) > new Date();
                            return (
                              <tr key={u._id} className={`hover:bg-muted/40 transition-colors ${u.isDeleted ? "opacity-50" : ""}`}>
                                {/* User info */}
                                <td className="px-5 py-3">
                                  <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0"
                                      style={{ background: (roleColor[u.role] ?? "#6366f1") + "20", color: roleColor[u.role] ?? "#6366f1" }}>
                                      {u.profilePicture ? <img src={u.profilePicture} className="w-8 h-8 rounded-full object-cover" alt="" /> : initials}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="font-bold text-foreground text-xs truncate">
                                        {u.firstName || u.lastName ? `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() : "—"}
                                      </div>
                                      <div className="text-[10px] text-muted-foreground truncate max-w-[140px]">{u.email}</div>
                                    </div>
                                  </div>
                                </td>
                                {/* Role */}
                                <td className="px-3 py-3 hidden sm:table-cell">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase"
                                    style={{ background: (roleColor[u.role] ?? "#6366f1") + "18", color: roleColor[u.role] ?? "#6366f1" }}>
                                    {u.role}
                                  </span>
                                </td>
                                {/* Plan */}
                                <td className="px-3 py-3">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase"
                                    style={subActive
                                      ? { background: (tierColor[u.subscriptionTier ?? ""] ?? "#ff6b1a") + "18", color: tierColor[u.subscriptionTier ?? ""] ?? "#ff6b1a" }
                                      : { background: "var(--muted)", color: "var(--muted-foreground)" }}>
                                    {subActive ? (u.subscriptionTier ?? "active") : "free"}
                                  </span>
                                </td>
                                {/* Joined */}
                                <td className="px-3 py-3 hidden md:table-cell">
                                  <span className="text-xs text-muted-foreground">{timeAgo(u.createdAt)}</span>
                                </td>
                                {/* Verified */}
                                <td className="px-3 py-3 hidden lg:table-cell">
                                  <span className={`flex items-center gap-1 text-xs font-bold ${u.isVerified ? "text-green-500" : "text-muted-foreground"}`}>
                                    {u.isVerified ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                                    {u.isVerified ? "Verified" : "Unverified"}
                                  </span>
                                </td>
                                {/* Actions */}
                                <td className="px-5 py-3">
                                  <div className="flex items-center justify-end gap-1.5">
                                    {/* Grant 30 days */}
                                    <button
                                      disabled={isBusy}
                                      onClick={() => userAction(u._id, "grant-access", { tier: "monthly", days: 30 }, u => ({ ...u, subscriptionTier: "monthly", subscriptionEndDate: new Date(Date.now() + 30 * 864e5).toISOString() }))}
                                      className="px-2 py-1 rounded-lg text-[10px] font-black border transition-all hover:opacity-80 disabled:opacity-40"
                                      style={{ borderColor: "#ff6b1a", color: "#ff6b1a" }}
                                      title="Grant 30 days free access"
                                    >
                                      +30d
                                    </button>
                                    {/* Verify toggle */}
                                    <button
                                      disabled={isBusy}
                                      onClick={() => userAction(u._id, "verify", { isVerified: !u.isVerified }, u => ({ ...u, isVerified: !u.isVerified }))}
                                      className="p-1.5 rounded-lg border transition-all hover:opacity-80 disabled:opacity-40"
                                      style={u.isVerified
                                        ? { borderColor: "#22c55e", color: "#22c55e" }
                                        : { borderColor: "var(--border)", color: "var(--muted-foreground)" }}
                                      title={u.isVerified ? "Unverify" : "Verify"}
                                    >
                                      <UserCheck className="w-3 h-3" />
                                    </button>
                                    {/* Suspend toggle */}
                                    <button
                                      disabled={isBusy}
                                      onClick={() => userAction(u._id, "suspend", { suspend: !u.isDeleted, reason: "Admin action" }, u => ({ ...u, isDeleted: !u.isDeleted }))}
                                      className="p-1.5 rounded-lg border transition-all hover:opacity-80 disabled:opacity-40"
                                      style={u.isDeleted
                                        ? { borderColor: "#22c55e", color: "#22c55e" }
                                        : { borderColor: "#ef4444", color: "#ef4444" }}
                                      title={u.isDeleted ? "Reactivate" : "Suspend"}
                                    >
                                      {u.isDeleted ? <ToggleLeft className="w-3 h-3" /> : <ToggleRight className="w-3 h-3" />}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* Pagination */}
                {userPages > 1 && (
                  <div className="px-5 py-4 border-t border-border flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Page {userPage} of {userPages} · {userTotal} users</span>
                    <div className="flex gap-2">
                      <button disabled={userPage <= 1} onClick={() => { const p = userPage - 1; setUserPage(p); fetchUsers(userFilter, p); }}
                        className="px-3 py-1.5 rounded-lg border border-border text-xs font-bold disabled:opacity-40 hover:bg-muted transition-all">← Prev</button>
                      <button disabled={userPage >= userPages} onClick={() => { const p = userPage + 1; setUserPage(p); fetchUsers(userFilter, p); }}
                        className="px-3 py-1.5 rounded-lg border border-border text-xs font-bold disabled:opacity-40 hover:bg-muted transition-all">Next →</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ════════════════════════════════
              TRAINER SIDE — full AI trainer management
          ════════════════════════════════ */}
          {false && (
            <div className="space-y-6">
              {/* Search + filter */}
              <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-border flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex items-center gap-2 flex-1">
                    <Dumbbell className="w-4 h-4 text-[#ff6b1a]" />
                    <h3 className="font-black text-sm">AI Trainer Roster</h3>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#ff6b1a]/10 text-[#ff6b1a]">
                      {trainerRosterLoading ? "…" : `${trainerRoster.length} loaded`}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setTrainerRosterLoading(true);
                      fetch(`${APP_API}/trainer?page=1&limit=50`)
                        .then(r => r.json())
                        .then(j => setTrainerRoster(j.data?.trainers ?? j.trainers ?? j.data ?? []))
                        .catch(() => {})
                        .finally(() => setTrainerRosterLoading(false));
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border text-xs font-bold hover:bg-muted transition-all"
                  >
                    <RefreshCw className={`w-3 h-3 ${trainerRosterLoading ? "animate-spin" : ""}`} />
                    Refresh
                  </button>
                </div>

                {/* Trainer list */}
                <div className="divide-y divide-border">
                  {trainerRosterLoading ? (
                    <div className="p-8 text-center text-sm text-muted-foreground">Loading trainers…</div>
                  ) : trainerRoster.length === 0 ? (
                    <div className="p-8 text-center text-sm text-muted-foreground">No trainers found</div>
                  ) : trainerRoster.map(t => {
                    const specLabel: Record<string, string> = {
                      muscle_gain: "Muscle", weight_loss: "Weight Loss",
                      maintain_physique: "Maintain", boxing: "Boxing", nutrition: "Nutrition",
                    };
                    const specColor: Record<string, string> = {
                      muscle_gain: "#f59e0b", weight_loss: "#ef4444",
                      maintain_physique: "#06b6d4", boxing: "#8b5cf6", nutrition: "#22c55e",
                    };
                    const color = specColor[t.specialty] ?? "#ff6b1a";
                    const initials = (t.name ?? "?").split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase();
                    return (
                      <div key={t._id} className="flex items-center gap-4 px-5 py-4 hover:bg-muted/40 transition-colors">
                        {/* Photo */}
                        <div className="w-12 h-12 rounded-xl overflow-hidden flex-shrink-0 bg-muted flex items-center justify-center font-black text-sm"
                          style={{ color, background: `${color}18` }}>
                          {t.profileImage ? (
                            <img src={t.profileImage} alt={t.name} className="w-full h-full object-cover" />
                          ) : initials}
                        </div>
                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black text-sm text-foreground">{t.name}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase"
                              style={{ background: `${color}18`, color }}>
                              {specLabel[t.specialty] ?? t.specialty}
                            </span>
                            {t.isDefault && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#ff6b1a]/10 text-[#ff6b1a]">
                                Default
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                            <span>{t.subscriberCount ?? 0} subscribers</span>
                            {t.subscriptionPrice?.paid && <span>${t.subscriptionPrice.paid}/mo</span>}
                            {t.trainingStyleTags?.slice(0, 2).map((tag: string) => (
                              <span key={tag} className="hidden sm:inline">· {tag}</span>
                            ))}
                          </div>
                        </div>
                        {/* Revenue estimate */}
                        <div className="text-right hidden sm:block flex-shrink-0">
                          <div className="text-sm font-black text-[#ff6b1a]">
                            ${((t.subscriberCount ?? 0) * (t.subscriptionPrice?.paid ?? 0)).toLocaleString()}
                          </div>
                          <div className="text-[10px] text-muted-foreground">est/mo</div>
                        </div>
                        {/* Intro video edit */}
                        <button
                          onClick={() => openVideoModal(t)}
                          className="flex-shrink-0 px-3 py-1.5 rounded-xl border border-border text-xs font-bold hover:bg-muted transition-all hidden md:flex items-center gap-1.5"
                        >
                          <Film className="w-3 h-3" />
                          Videos
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

        </div>
      )}

      </div>
    </div>
  );
}
