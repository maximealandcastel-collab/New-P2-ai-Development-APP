import { useState, useCallback } from "react";
import {
  Users, UserPlus, UserCheck, TrendingUp, Smartphone, RefreshCw,
  Crown, Shield, ChevronRight, Activity, Search, AlertCircle, DollarSign,
  Dumbbell, Utensils, MousePointerClick, PlayCircle, Coins, CreditCard,
  BarChart3, PieChart as PieChartIcon
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import { format, parseISO } from "date-fns";

import { useAnalytics, Range } from "./hooks/useAnalytics";
import { MetricCard } from "./components/MetricCard";
import { AnalyticsDetailPanel } from "./components/AnalyticsDetailPanel";
import { USGrowthMap } from "./components/USGrowthMap";

const TIER_COLORS: Record<string, string> = {
  annual: "#ff6b1a",
  monthly: "#06b6d4",
  none: "#374151",
  free: "#374151",
};

const ROLE_COLORS: Record<string, string> = {
  user: "#6366f1",
  trainer: "#22c55e",
  admin: "#f59e0b",
};

export default function AppUsersDashboard() {
  const { data, loading, error, refresh, range, setRange } = useAnalytics();
  const [selectedPanel, setSelectedPanel] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const fmt = (n: number | string) => {
    const num = Number(n);
    if (isNaN(num)) return n;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
    return String(num);
  };

  const handleCardClick = (id: string) => {
    setSelectedPanel(id);
  };

  const closePanel = useCallback(() => {
    setSelectedPanel(null);
  }, []);

  // Compute metrics safely
  const v1 = data.v1;
  const dash = data.dash;

  const totalUsers = v1?.overview.totalUsers || 0;
  const newRegs = range === 'day' ? (v1?.overview.todaySignups || 0) :
                  range === 'week' ? (v1?.overview.weekSignups || 0) :
                  (v1?.overview.monthSignups || 0);

  const activeUsers = Number(dash?.current?.active_users || 0);
  const subscriptions = v1?.overview.activeSubscriptions || 0;
  const engagement = Number(dash?.current?.engagement || 0) +
    Number(dash?.current?.website_activity || 0);
  const workouts = Number(dash?.current?.workouts_completed || 0);
  const meals = Number(dash?.current?.meals_assigned || 0);
  const content = Number(dash?.current?.content_activity || 0);
  const tokens = Number(dash?.current?.token_usage || 0);
  const payments = Number(dash?.current?.payment_activity || 0);
  const revenueCents = Number(dash?.current?.revenue_cents || 0);

  // Try to separate trainer vs client activity via event types
  const trainerActivity = dash?.app_events.find(e => e.event_type === 'trainer_selected')?.count || 0;
  const clientActivity = dash?.app_events.find(e => e.event_type === 'session_start')?.count || 0;

  // Pie chart data
  const subData = (v1?.subscriptionBreakdown || []).map((s: any) => ({
    name: s.tier === 'none' ? 'Free' : s.tier.charAt(0).toUpperCase() + s.tier.slice(1),
    value: s.count,
    color: TIER_COLORS[s.tier] ?? "#6b7280",
  }));

  // Users table data
  const filteredUsers = (v1?.recentUsers || []).filter((u: any) => {
    const matchSearch = search ? u.email?.toLowerCase().includes(search.toLowerCase()) : true;
    const matchRole = roleFilter !== "all" ? u.role === roleFilter : true;
    return matchSearch && matchRole;
  });

  return (
      <div className="min-h-screen bg-background text-foreground p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Smartphone className="w-6 h-6 text-[#ff6b1a]" />
            Platform Analytics
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Real-time operations console for user activity and revenue
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center p-1 bg-muted rounded-xl border border-border">
            {(["day", "week", "month", "year"] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`
                  px-3 py-1.5 text-xs font-medium rounded-lg capitalize transition-all
                  ${range === r ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}
                `}
              >
                {r}
              </button>
            ))}
          </div>
          <button
            onClick={refresh}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-card border border-border hover:bg-muted/50 text-sm transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#ff6b1a]" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
        <MetricCard id="total_users" title="Total Users" value={fmt(totalUsers)} icon={<Users className="w-4 h-4" />} accent onClick={handleCardClick} loading={loading} />
        <MetricCard id="active_users" title="Active Users" subtitle="based on events" value={fmt(activeUsers)} icon={<UserCheck className="w-4 h-4" />} onClick={handleCardClick} loading={loading} empty={!dash} />
        <MetricCard id="new_registrations" title={`New Signups (${range})`} value={fmt(newRegs)} icon={<UserPlus className="w-4 h-4" />} onClick={handleCardClick} loading={loading} />
        <MetricCard id="subscriptions" title="Subscriptions" value={fmt(subscriptions)} icon={<Crown className="w-4 h-4" />} accent onClick={handleCardClick} loading={loading} />

        {/* Modules with mostly empty states for now, ready for future endpoints */}
        <MetricCard id="revenue" title="Revenue" value={`$${(revenueCents / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} icon={<DollarSign className="w-4 h-4" />} onClick={handleCardClick} loading={loading} empty={!dash || revenueCents === 0} />
        <MetricCard id="trainer_activity" title="Trainer Activity" subtitle="sessions & selections" value={fmt(trainerActivity)} icon={<Activity className="w-4 h-4" />} onClick={handleCardClick} loading={loading} empty={Number(trainerActivity) === 0} />
        <MetricCard id="client_activity" title="Client Activity" value={fmt(clientActivity)} icon={<Dumbbell className="w-4 h-4" />} onClick={handleCardClick} loading={loading} empty={Number(clientActivity) === 0} />
        <MetricCard id="workouts" title="Workouts Completed" value={fmt(workouts)} icon={<Dumbbell className="w-4 h-4 text-green-500" />} onClick={handleCardClick} loading={loading} empty={Number(workouts) === 0} />
        <MetricCard id="meals" title="Meals Assigned" value={fmt(meals)} icon={<Utensils className="w-4 h-4" />} onClick={handleCardClick} loading={loading} empty={!dash || meals === 0} />

        <MetricCard id="engagement" title="Engagement Events" value={fmt(engagement)} icon={<MousePointerClick className="w-4 h-4" />} accent onClick={handleCardClick} loading={loading} />
        <MetricCard id="content" title="Content Activity" value={fmt(content)} icon={<PlayCircle className="w-4 h-4" />} onClick={handleCardClick} loading={loading} empty={!dash || content === 0} />
        <MetricCard id="tokens" title="Token Usage" value={fmt(tokens)} icon={<Coins className="w-4 h-4" />} onClick={handleCardClick} loading={loading} empty={!dash || tokens === 0} />
        <MetricCard id="payments" title="Payment Activity" value={fmt(payments)} icon={<CreditCard className="w-4 h-4" />} onClick={handleCardClick} loading={loading} empty={!dash || payments === 0} />
      </div>

      <USGrowthMap locations={dash?.purchase_locations || []} loading={loading} />

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Daily Signups Chart (Clickable as a module too) */}
        <div
          onClick={() => handleCardClick("new_registrations")}
          className="lg:col-span-2 rounded-2xl bg-card border border-border p-5 cursor-pointer hover:border-[#ff6b1a]/40 transition-colors group relative"
          data-testid="chart-daily-signups"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
              <BarChart3 className="w-4 h-4" />
              Daily Signups — {range}
            </h2>
            <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
          {loading ? (
            <div className="h-[180px] bg-muted/50 rounded-xl animate-pulse" />
          ) : !v1?.dailySignups.length ? (
            <div className="flex items-center justify-center h-[180px] text-muted-foreground text-sm border border-dashed rounded-xl">No data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={v1.dailySignups} barSize={12} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#71717a" }} tickFormatter={(d) => d.slice(5)} axisLine={false} tickLine={false} />
                <YAxis hide />
                <Tooltip cursor={{ fill: 'rgba(0,0,0,0.05)' }} contentStyle={{ borderRadius: "8px", border: "1px solid var(--border)", fontSize: "12px" }} />
                <Bar dataKey="count" fill="#ff6b1a" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Subscription Donut (Clickable) */}
        <div
          onClick={() => handleCardClick("subscriptions")}
          className="rounded-2xl bg-card border border-border p-5 flex flex-col cursor-pointer hover:border-[#ff6b1a]/40 transition-colors group relative"
          data-testid="chart-subscriptions"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
              <PieChartIcon className="w-4 h-4" />
              Tiers
            </h2>
            <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>

          {loading ? (
             <div className="flex-1 bg-muted/50 rounded-xl animate-pulse" />
          ) : subData.length === 0 ? (
            <div className="flex items-center justify-center flex-1 text-muted-foreground text-sm border border-dashed rounded-xl">No data yet</div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={140}>
                <PieChart>
                  <Pie data={subData} cx="50%" cy="50%" innerRadius={45} outerRadius={65} paddingAngle={2} dataKey="value" strokeWidth={0} isAnimationActive={false}>
                    {subData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid var(--border)", fontSize: "11px", padding: "4px 8px" }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1.5 mt-4">
                {subData.map((s) => (
                  <div key={s.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />
                      <span className="text-muted-foreground font-medium">{s.name}</span>
                    </div>
                    <span className="font-bold">{s.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Role breakdown pills */}
      {!loading && v1?.roleBreakdown && (
        <div className="flex flex-wrap gap-2 sm:gap-3">
          {v1.roleBreakdown.map((r: any) => (
            <div key={r.role} className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-card text-sm shadow-sm">
              <div className="w-2 h-2 rounded-full" style={{ background: ROLE_COLORS[r.role] ?? "#6b7280" }} />
              <span className="capitalize text-muted-foreground font-medium">{r.role}</span>
              <span className="font-bold">{r.count}</span>
            </div>
          ))}
        </div>
      )}

      {/* User Table */}
      <div className="rounded-2xl bg-card border border-border overflow-hidden shadow-sm">
        <div className="p-4 sm:p-5 border-b border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <h2 className="font-bold flex items-center gap-2 text-lg">
            <Users className="w-5 h-5 text-[#ff6b1a]" />
            User Directory
            <span className="text-xs text-muted-foreground font-normal ml-1 bg-muted px-2 py-0.5 rounded-full">
              {filteredUsers.length} shown
            </span>
          </h2>
          <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search email..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-background border border-input text-sm focus:outline-none focus:ring-1 focus:ring-[#ff6b1a] transition-all"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 rounded-xl bg-background border border-input text-sm focus:outline-none focus:ring-1 focus:ring-[#ff6b1a] transition-all cursor-pointer"
            >
              <option value="all">All Roles</option>
              <option value="user">User</option>
              <option value="trainer">Trainer</option>
              <option value="admin">Admin</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/20 text-muted-foreground text-xs uppercase tracking-wider">
                <th className="text-left px-5 py-3 font-semibold whitespace-nowrap">Email</th>
                <th className="text-left px-5 py-3 font-semibold whitespace-nowrap">Role</th>
                <th className="text-left px-5 py-3 font-semibold whitespace-nowrap">Status</th>
                <th className="text-left px-5 py-3 font-semibold whitespace-nowrap">Subscription</th>
                <th className="text-left px-5 py-3 font-semibold whitespace-nowrap">Joined</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-4">
                    <div className="space-y-3">
                      {[1,2,3].map(i => <div key={i} className="h-10 bg-muted/50 rounded-lg animate-pulse" />)}
                    </div>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-muted-foreground border-dashed border border-t-0">
                    <Search className="w-6 h-6 mx-auto mb-2 opacity-20" />
                    No users found matching your filters
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u: any) => {
                  const hasSub = u.subscriptionTier === "monthly" || u.subscriptionTier === "annual";
                  return (
                    <tr key={u._id} className="border-b border-border/40 hover:bg-muted/30 transition-colors">
                      <td className="px-5 py-3.5 font-medium max-w-[150px] sm:max-w-[250px] truncate" title={u.email}>{u.email}</td>
                      <td className="px-5 py-3.5">
                        <span className="px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider"
                          style={{
                            background: `${ROLE_COLORS[u.role] ?? "#6b7280"}15`,
                            color: ROLE_COLORS[u.role] ?? "#6b7280",
                            border: `1px solid ${ROLE_COLORS[u.role] ?? "#6b7280"}30`,
                          }}>
                          {u.role}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        {u.isVerified ? (
                          <span className="flex items-center gap-1.5 text-green-600 dark:text-green-400 text-xs font-medium">
                            <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
                            Verified
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 text-yellow-600 dark:text-yellow-400 text-xs font-medium">
                            <div className="w-1.5 h-1.5 rounded-full bg-yellow-500" />
                            Unverified
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        {hasSub ? (
                          <span className="flex items-center gap-1.5 text-[#ff6b1a] text-xs font-bold">
                            <Crown className="w-3.5 h-3.5" />
                            {u.subscriptionTier.charAt(0).toUpperCase() + u.subscriptionTier.slice(1)}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground font-medium">Free</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-muted-foreground text-xs whitespace-nowrap">
                        {format(parseISO(u.createdAt), "MMM d, yyyy")}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AnalyticsDetailPanel
        isOpen={selectedPanel !== null}
        onClose={closePanel}
        metricId={selectedPanel}
        data={data}
        range={range}
        onRangeChange={setRange}
        loading={loading}
      />
    </div>
  );
}
