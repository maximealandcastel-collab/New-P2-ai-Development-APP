import { useState, useMemo, useEffect } from "react";
import { Search, Users, TrendingUp, DollarSign, Activity, Star, ChevronLeft, ChevronRight, Filter, Radio, Banknote, X, Building } from "lucide-react";
import { TRAINERS, TRAINER_SPECIALTIES, TRAINER_STATS, AVATAR_COLORS, type TrainerEntry } from "@/data/trainersData";

const API_BASE = import.meta.env.BASE_URL.replace("/p2p-portal/", "") + "/api";

interface BankInfo {
  connected: boolean;
  hasBankAccount: boolean;
  last4?: string;
  routingNumber?: string;
  routingLast4?: string;
  bankName?: string;
  accountHolderName?: string;
}

const PAGE_SIZE = 20;

interface Props {
  accentColor?: string;
}

function LiveBadge({ active }: { active: boolean }) {
  return (
    <div className="flex items-center gap-1.5 flex-shrink-0">
      <div className="relative flex-shrink-0">
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: active ? "#22c55e" : "#ef4444", boxShadow: `0 0 5px ${active ? "#22c55e" : "#ef4444"}` }}
        />
        <div
          className="absolute inset-0 rounded-full animate-ping"
          style={{ background: active ? "#22c55e" : "#ef4444", opacity: 0.5 }}
        />
      </div>
      <span
        className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
        style={active
          ? { background: "rgba(34,197,94,0.15)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.3)" }
          : { background: "rgba(239,68,68,0.12)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.25)" }
        }
      >
        {active ? "LIVE" : "PREP"}
      </span>
    </div>
  );
}

export default function TrainersModule({ accentColor = "#FF6B00" }: Props) {
  const [search, setSearch] = useState("");
  const [specialty, setSpecialty] = useState("All");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<"revenue" | "members" | "workouts" | "rating">("revenue");
  const [showFilters, setShowFilters] = useState(false);
  const [keithWithdrawPending, setKeithWithdrawPending] = useState(
    () => localStorage.getItem("keith_withdraw_pending") === "true"
  );
  const [keithBankInfo, setKeithBankInfo] = useState<BankInfo | null>(null);

  useEffect(() => {
    const poll = setInterval(() => {
      setKeithWithdrawPending(localStorage.getItem("keith_withdraw_pending") === "true");
    }, 3000);
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "keith_withdraw_pending") setKeithWithdrawPending(e.newValue === "true");
    };
    window.addEventListener("storage", handleStorage);
    return () => { clearInterval(poll); window.removeEventListener("storage", handleStorage); };
  }, []);

  useEffect(() => {
    fetch(`${API_BASE}/retired-payment/employee-bank-info/keith_hibbs`)
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setKeithBankInfo(d); })
      .catch(() => {});
  }, [keithWithdrawPending]);

  const filtered = useMemo(() => {
    let list = TRAINERS.filter(tr => {
      const q = search.toLowerCase();
      const matchSearch = !q
        || tr.name.toLowerCase().includes(q)
        || tr.specialty.toLowerCase().includes(q)
        || tr.gym.toLowerCase().includes(q)
        || String(tr.id).includes(q);
      const matchSpec = specialty === "All" || tr.specialty === specialty;
      const matchStatus = status === "All" || tr.status === status;
      return matchSearch && matchSpec && matchStatus;
    });
    list = [...list].sort((a, b) => {
      if (sort === "revenue") return b.revenue - a.revenue;
      if (sort === "members") return b.membersAssigned - a.membersAssigned;
      if (sort === "workouts") return b.workoutsCompleted - a.workoutsCompleted;
      return b.rating - a.rating;
    });
    return list;
  }, [search, specialty, status, sort]);

  const pageCount = Math.ceil(filtered.length / PAGE_SIZE);
  const pageData = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const kpis = [
    { icon: <Users className="w-4 h-4" />, label: "Trainers", value: TRAINER_STATS.total.toLocaleString(), sub: `${TRAINER_STATS.active} live` },
    { icon: <DollarSign className="w-4 h-4" />, label: "Revenue", value: `$${(TRAINER_STATS.totalRevenue / 1000).toFixed(0)}K`, sub: "all trainers" },
    { icon: <Users className="w-4 h-4" />, label: "Members", value: TRAINER_STATS.totalMembers.toLocaleString(), sub: "network" },
    { icon: <Activity className="w-4 h-4" />, label: "Workouts", value: `${(TRAINER_STATS.totalWorkouts / 1000).toFixed(1)}K`, sub: "all time" },
    { icon: <Star className="w-4 h-4" />, label: "Avg Rating", value: `${TRAINER_STATS.avgRating}★`, sub: "out of 5.0" },
    { icon: <Radio className="w-4 h-4" />, label: "Preparing", value: (TRAINER_STATS.total - TRAINER_STATS.active).toString(), sub: "going live soon" },
  ];

  return (
    <div className="space-y-4">

      {/* ── Keith Hibbs payout alert ── */}
      {keithWithdrawPending && (
        <div
          className="relative rounded-2xl border overflow-hidden"
          style={{
            background: "linear-gradient(135deg, rgba(255,107,26,0.08) 0%, rgba(255,107,26,0.03) 100%)",
            borderColor: "rgba(255,107,26,0.35)",
            boxShadow: "0 0 0 1px rgba(255,107,26,0.12), 0 4px 24px rgba(255,107,26,0.12)",
          }}
        >
          {/* top row */}
          <div className="flex items-center gap-4 px-5 py-4">
            {/* pulsing dot */}
            <div className="relative flex-shrink-0">
              <div className="w-3 h-3 rounded-full bg-[#ff6b1a]" style={{ boxShadow: "0 0 8px rgba(255,107,26,0.8)" }} />
              <div className="absolute inset-0 rounded-full bg-[#ff6b1a] animate-ping opacity-60" />
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-sm font-black text-foreground flex items-center gap-2">
                <Banknote className="w-4 h-4 text-[#ff6b1a] flex-shrink-0" />
                Employee Payout — Keith Hibbs
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Payment provider request unavailable · $2,389.00 withdrawal is set up and attempting to process
              </p>
            </div>

            <span
              className="text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full flex-shrink-0 animate-pulse"
              style={{ background: "rgba(255,107,26,0.18)", color: "#ff6b1a", border: "1px solid rgba(255,107,26,0.4)" }}
            >
              PROCESSING
            </span>

            <button
              onClick={() => {
                localStorage.removeItem("keith_withdraw_pending");
                localStorage.removeItem("keith_withdraw_ts");
                setKeithWithdrawPending(false);
              }}
              className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center bg-black/5 hover:bg-black/10 transition-colors"
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
          </div>

          {/* Bank info row */}
          <div
            className="px-5 py-3 flex items-center gap-6 flex-wrap border-t"
            style={{ borderColor: "rgba(255,107,26,0.18)", background: "rgba(255,107,26,0.04)" }}
          >
            <div className="flex items-center gap-2">
              <Building className="w-3.5 h-3.5 text-[#ff6b1a] flex-shrink-0" />
              <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Bank Account</span>
            </div>

            {keithBankInfo?.hasBankAccount ? (
              <>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-muted-foreground font-semibold">Acct:</span>
                  <span className="text-[11px] font-black text-foreground tracking-widest">
                    ••••&nbsp;••••&nbsp;{keithBankInfo.last4}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-muted-foreground font-semibold">Routing:</span>
                  <span className="text-[11px] font-black text-foreground tracking-widest">
                    •••••&nbsp;{keithBankInfo.routingLast4}
                  </span>
                </div>
                {keithBankInfo.bankName && (
                  <span className="text-[10px] text-muted-foreground font-semibold">{keithBankInfo.bankName}</span>
                )}
                <span
                  className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
                  style={{ background: "rgba(34,197,94,0.12)", color: "#16a34a", border: "1px solid rgba(34,197,94,0.3)" }}
                >
                  ON FILE
                </span>
              </>
            ) : (
              <span className="text-[10px] text-muted-foreground italic">
                {keithBankInfo?.connected ? "Connected — bank account not yet added" : "Pending bank connection"}
              </span>
            )}
          </div>
        </div>
      )}

      {/* KPI row */}
      <div className="grid grid-cols-3 xl:grid-cols-6 gap-2 sm:gap-3">
        {kpis.map(k => (
          <div key={k.label} className="rounded-xl border border-border bg-card p-3 sm:p-4 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-[2px] rounded-t-xl"
              style={{ background: `linear-gradient(90deg,transparent,${accentColor},transparent)` }} />
            <div className="flex items-center gap-1 mb-1.5" style={{ color: accentColor }}>
              <span className="hidden sm:block">{k.icon}</span>
              <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-muted-foreground truncate">{k.label}</span>
            </div>
            <p className="text-lg sm:text-2xl font-black leading-none text-foreground">{k.value}</p>
            <p className="text-[10px] text-muted-foreground mt-1 hidden sm:block">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Search + filters */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2 flex-1 rounded-xl px-3 py-2.5 border border-border bg-card">
          <Search className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search trainer #, specialty, gym…"
            className="flex-1 bg-transparent outline-none text-sm text-foreground placeholder:text-muted-foreground min-w-0"
          />
        </div>
        <button
          onClick={() => setShowFilters(f => !f)}
          className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-border bg-card text-sm font-semibold text-foreground flex-shrink-0"
          style={showFilters ? { borderColor: accentColor, color: accentColor } : {}}
        >
          <Filter className="w-4 h-4" />
          <span className="hidden sm:inline">Filters</span>
        </button>
        <span className="text-xs font-black px-3 py-2.5 rounded-xl flex-shrink-0 whitespace-nowrap"
          style={{ background: `${accentColor}1a`, color: accentColor }}>
          {filtered.length}
        </span>
      </div>

      {/* Expandable filters */}
      {showFilters && (
        <div className="rounded-xl border border-border bg-card p-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground block mb-1">Specialty</label>
            <select value={specialty} onChange={e => { setSpecialty(e.target.value); setPage(1); }}
              className="w-full rounded-lg px-2.5 py-2 text-sm font-semibold border border-border bg-background text-foreground outline-none">
              <option value="All">All</option>
              {TRAINER_SPECIALTIES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground block mb-1">Status</label>
            <select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}
              className="w-full rounded-lg px-2.5 py-2 text-sm font-semibold border border-border bg-background text-foreground outline-none">
              <option value="All">All</option>
              <option value="Active">Live</option>
              <option value="Inactive">Preparing</option>
            </select>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground block mb-1">Sort by</label>
            <select value={sort} onChange={e => setSort(e.target.value as typeof sort)}
              className="w-full rounded-lg px-2.5 py-2 text-sm font-semibold border border-border bg-background text-foreground outline-none">
              <option value="revenue">Revenue</option>
              <option value="members">Members</option>
              <option value="workouts">Workouts</option>
              <option value="rating">Rating</option>
            </select>
          </div>
        </div>
      )}

      {/* ── MOBILE CARD LIST (< md) ── */}
      <div className="block md:hidden rounded-xl border border-border bg-card overflow-hidden divide-y divide-border">
        {pageData.map((tr: TrainerEntry) => {
          const avatarColor = AVATAR_COLORS[(tr.id - 1) % AVATAR_COLORS.length];
          const retPct = tr.membersAssigned > 0 ? Math.round((tr.activeMembers / tr.membersAssigned) * 100) : 0;
          const isLive = tr.status === "Active";
          return (
            <div key={tr.id} className="p-4 active:bg-muted/40 transition-colors">
              {/* Row 1: avatar + trainer number + LIVE badge */}
              <div className="flex items-center gap-3 mb-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 font-black text-[11px] shadow"
                  style={{ background: avatarColor, color: "#fff" }}
                >
                  #{tr.id}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-black text-sm text-foreground">{tr.name}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{tr.gym}</p>
                </div>
                <LiveBadge active={isLive} />
              </div>

              {/* Row 2: specialty */}
              <div className="mb-3">
                <span className="text-xs font-bold px-2.5 py-1 rounded-lg"
                  style={{ background: `${accentColor}18`, color: accentColor }}>
                  {tr.specialty}
                </span>
              </div>

              {/* Row 3: metrics */}
              <div className="grid grid-cols-4 gap-2">
                <div className="bg-muted/40 rounded-lg p-2 text-center">
                  <p className="text-[10px] text-muted-foreground leading-none mb-1">Members</p>
                  <p className="text-sm font-black text-foreground leading-none">{tr.membersAssigned}</p>
                </div>
                <div className="bg-muted/40 rounded-lg p-2 text-center">
                  <p className="text-[10px] text-muted-foreground leading-none mb-1">Active</p>
                  <p className="text-sm font-black leading-none"
                    style={{ color: retPct >= 80 ? "#3bab6f" : retPct >= 60 ? accentColor : "#ef4444" }}>
                    {retPct}%
                  </p>
                </div>
                <div className="bg-muted/40 rounded-lg p-2 text-center">
                  <p className="text-[10px] text-muted-foreground leading-none mb-1">Revenue</p>
                  <p className="text-sm font-black leading-none" style={{ color: accentColor }}>
                    ${tr.revenue >= 1000 ? `${(tr.revenue / 1000).toFixed(1)}K` : tr.revenue}
                  </p>
                </div>
                <div className="bg-muted/40 rounded-lg p-2 text-center">
                  <p className="text-[10px] text-muted-foreground leading-none mb-1">Rating</p>
                  <p className="text-sm font-black leading-none"
                    style={{ color: tr.rating >= 4.5 ? "#f59e0b" : tr.rating < 3.8 ? "#ef4444" : "inherit" }}>
                    {tr.rating}★
                  </p>
                </div>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="py-12 text-center text-muted-foreground">
            <Users className="w-8 h-8 mx-auto mb-2 opacity-20" />
            <p className="font-bold text-sm">No trainers match your filters</p>
          </div>
        )}
      </div>

      {/* ── DESKTOP TABLE (≥ md) ── */}
      <div className="hidden md:block rounded-xl border border-border bg-card overflow-hidden">
        <div className="grid grid-cols-[2fr_1.4fr_1fr_1fr_1fr_1fr_0.8fr_0.9fr] gap-3 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-muted-foreground border-b border-border">
          <span>Trainer</span>
          <span>Specialty</span>
          <span className="text-right">Members</span>
          <span className="text-right">Active</span>
          <span className="text-right">Workouts</span>
          <span className="text-right">Revenue</span>
          <span className="text-right">Rating</span>
          <span className="text-center">Status</span>
        </div>

        {pageData.map((tr: TrainerEntry) => {
          const avatarColor = AVATAR_COLORS[(tr.id - 1) % AVATAR_COLORS.length];
          const retPct = tr.membersAssigned > 0 ? Math.round((tr.activeMembers / tr.membersAssigned) * 100) : 0;
          const isLive = tr.status === "Active";
          return (
            <div key={tr.id}
              className="grid grid-cols-[2fr_1.4fr_1fr_1fr_1fr_1fr_0.8fr_0.9fr] gap-3 items-center px-5 py-3.5 border-b border-border hover:bg-muted/40 transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 font-black text-[11px] shadow-sm"
                  style={{ background: avatarColor, color: "#fff" }}
                >
                  #{tr.id}
                </div>
                <div className="min-w-0">
                  <p className="font-black text-sm truncate text-foreground">{tr.name}</p>
                  <p className="text-[11px] truncate text-muted-foreground">{tr.gym}</p>
                </div>
              </div>
              <div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-lg"
                  style={{ background: `${accentColor}18`, color: accentColor }}>
                  {tr.specialty}
                </span>
              </div>
              <div className="text-right">
                <p className="font-black text-sm text-foreground">{tr.membersAssigned}</p>
                <p className="text-[10px] text-muted-foreground">assigned</p>
              </div>
              <div className="text-right">
                <p className="font-black text-sm" style={{ color: retPct >= 80 ? "#3bab6f" : retPct >= 60 ? accentColor : "#ef4444" }}>
                  {tr.activeMembers}
                </p>
                <p className="text-[10px] text-muted-foreground">{retPct}% ret.</p>
              </div>
              <div className="text-right">
                <p className="font-black text-sm text-foreground">{tr.workoutsCompleted.toLocaleString()}</p>
                <p className="text-[10px] text-muted-foreground">
                  {tr.trend === "up" ? "↑" : tr.trend === "down" ? "↓" : "→"} trend
                </p>
              </div>
              <div className="text-right">
                <p className="font-black text-sm" style={{ color: accentColor }}>
                  ${tr.revenue >= 1000 ? `${(tr.revenue / 1000).toFixed(1)}K` : tr.revenue}
                </p>
                <p className="text-[10px] text-muted-foreground">generated</p>
              </div>
              <div className="text-right">
                <p className="font-black text-sm"
                  style={{ color: tr.rating >= 4.5 ? "#f59e0b" : tr.rating < 3.8 ? "#ef4444" : undefined }}>
                  {tr.rating}★
                </p>
                <p className="text-[10px] text-muted-foreground">rating</p>
              </div>
              <div className="flex justify-center">
                <LiveBadge active={isLive} />
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="py-16 text-center text-muted-foreground">
            <Users className="w-10 h-10 mx-auto mb-3 opacity-20" />
            <p className="font-bold text-sm">No trainers match your filters</p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pageCount > 1 && (
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground hidden sm:block">
            {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
          </p>
          <p className="text-xs text-muted-foreground sm:hidden">
            Page {page}/{pageCount}
          </p>
          <div className="flex items-center gap-1">
            <button onClick={() => setPage(1)} disabled={page === 1}
              className="hidden sm:flex w-8 h-8 items-center justify-center rounded-lg text-xs font-bold border border-border text-muted-foreground hover:bg-muted transition-colors disabled:opacity-40">
              «
            </button>
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              className="flex items-center gap-1 px-3 h-8 rounded-lg text-xs font-bold border border-border text-muted-foreground hover:bg-muted transition-colors disabled:opacity-40">
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Prev</span>
            </button>
            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(5, pageCount) }, (_, i) => {
                let pg: number;
                if (pageCount <= 5) pg = i + 1;
                else if (page <= 3) pg = i + 1;
                else if (page >= pageCount - 2) pg = pageCount - 4 + i;
                else pg = page - 2 + i;
                return (
                  <button key={pg} onClick={() => setPage(pg)}
                    className="w-8 h-8 rounded-lg text-xs font-black border transition-all"
                    style={{
                      background: page === pg ? accentColor : "transparent",
                      color: page === pg ? "#fff" : undefined,
                      borderColor: page === pg ? accentColor : "var(--border)",
                    }}>
                    {pg}
                  </button>
                );
              })}
            </div>
            <button onClick={() => setPage(p => Math.min(pageCount, p + 1))} disabled={page === pageCount}
              className="flex items-center gap-1 px-3 h-8 rounded-lg text-xs font-bold border border-border text-muted-foreground hover:bg-muted transition-colors disabled:opacity-40">
              <span className="hidden sm:inline">Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => setPage(pageCount)} disabled={page === pageCount}
              className="hidden sm:flex w-8 h-8 items-center justify-center rounded-lg text-xs font-bold border border-border text-muted-foreground hover:bg-muted transition-colors disabled:opacity-40">
              »
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
