import { useEffect, useState } from "react";
import { X, Activity, Users, FileText, CheckCircle } from "lucide-react";
import { Range, AnalyticsData } from "../hooks/useAnalytics";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  AreaChart, Area
} from "recharts";
import { format, parseISO } from "date-fns";

export interface AnalyticsDetailPanelProps {
  isOpen: boolean;
  onClose: () => void;
  metricId: string | null;
  data: AnalyticsData;
  range: Range;
  onRangeChange: (r: Range) => void;
  loading: boolean;
}

const RANGE_OPTIONS: { label: string; value: Range }[] = [
  { label: "Day", value: "day" },
  { label: "Week", value: "week" },
  { label: "Month", value: "month" },
  { label: "Year", value: "year" },
];

export function AnalyticsDetailPanel({
  isOpen,
  onClose,
  metricId,
  data,
  range,
  onRangeChange,
  loading
}: AnalyticsDetailPanelProps) {
  const [isRendered, setIsRendered] = useState(isOpen);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsRendered(true);
      requestAnimationFrame(() => setIsAnimating(true));
      document.body.style.overflow = "hidden";
      return undefined;
    } else {
      setIsAnimating(false);
      const timer = setTimeout(() => {
        setIsRendered(false);
        document.body.style.overflow = "";
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  if (!isRendered || !metricId) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" data-testid="analytics-panel-overlay">
      <div 
        className={`absolute inset-0 bg-background/80 backdrop-blur-sm transition-opacity duration-300 ${isAnimating ? "opacity-100" : "opacity-0"}`}
        onClick={onClose}
      />
      
      <div 
        className={`
          relative w-full sm:w-[500px] md:w-[600px] h-[100dvh] bg-card border-l border-border shadow-2xl flex flex-col
          transition-transform duration-300 ease-out will-change-transform
          ${isAnimating ? "translate-x-0" : "translate-x-full"}
        `}
        data-testid={`analytics-panel-${metricId}`}
      >
        <div className="flex flex-col gap-4 p-4 sm:p-6 border-b border-border bg-card">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold flex items-center gap-2">
              {getPanelTitle(metricId)}
            </h2>
            <button 
              onClick={onClose}
              className="p-2 -mr-2 rounded-full hover:bg-muted text-muted-foreground transition-colors"
              data-testid="panel-close-btn"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center p-1 bg-muted rounded-xl w-fit">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => onRangeChange(opt.value)}
                data-testid={`range-btn-${opt.value}`}
                className={`
                  px-3 py-1.5 text-xs font-medium rounded-lg transition-all
                  ${range === opt.value 
                    ? "bg-background shadow-sm text-foreground" 
                    : "text-muted-foreground hover:text-foreground hover:bg-background/50"}
                `}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-8">
          {loading ? (
            <PanelLoadingState />
          ) : (
            <PanelContent metricId={metricId} data={data} range={range} />
          )}
        </div>
      </div>
    </div>
  );
}

function getPanelTitle(id: string) {
  const map: Record<string, string> = {
    "total_users": "Total Users",
    "active_users": "Active Users",
    "new_registrations": "New Registrations",
    "subscriptions": "Subscriptions",
    "revenue": "Revenue",
    "trainer_activity": "Trainer Activity",
    "client_activity": "Client Activity",
    "workouts": "Workouts",
    "meals": "Meals Assigned",
    "engagement": "Engagement",
    "content": "Content Activity",
    "tokens": "Token Usage",
    "payments": "Payment Activity",
  };
  return map[id] || "Details";
}

function PanelLoadingState() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-[250px] bg-muted rounded-2xl w-full" />
      <div className="space-y-3">
        <div className="h-6 w-32 bg-muted rounded" />
        {[1,2,3,4].map(i => (
          <div key={i} className="h-16 w-full bg-muted rounded-xl" />
        ))}
      </div>
    </div>
  );
}

function PanelContent({ metricId, data, range }: { metricId: string, data: AnalyticsData, range: Range }) {
  if (metricId === "total_users" || metricId === "active_users" || metricId === "subscriptions") {
    const isSub = metricId === "subscriptions";
    const users = data.v1?.recentUsers || [];
    const filteredUsers = isSub 
      ? users.filter(u => u.subscriptionTier === 'monthly' || u.subscriptionTier === 'annual')
      : users;

    return (
      <div className="space-y-4">
        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide flex items-center justify-between">
          <span>{isSub ? "Recent Subscribers" : "User Directory"}</span>
          <span className="text-xs bg-muted px-2 py-0.5 rounded-full">{filteredUsers.length}</span>
        </h3>
        {filteredUsers.length === 0 ? (
          <EmptyState message="No users found" />
        ) : (
          <div className="space-y-2">
            {filteredUsers.slice(0, 20).map((u) => (
              <div key={u._id} className="flex items-center justify-between p-3 rounded-xl border bg-card hover:bg-muted/30 transition-colors">
                <div className="flex flex-col truncate pr-2">
                  <span className="font-medium text-sm truncate">{u.email}</span>
                  <span className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                    <span className="capitalize">{u.role}</span>
                    <span className="w-1 h-1 rounded-full bg-border" />
                    {u.subscriptionTier === 'free' || u.subscriptionTier === 'none' ? 'Free' : (
                      <span className="text-[#ff6b1a]">{u.subscriptionTier}</span>
                    )}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground shrink-0 text-right">
                  {u.createdAt ? format(parseISO(u.createdAt), "MMM d, yyyy") : "Unknown"}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (metricId === "new_registrations") {
    const chartData = data.v1?.dailySignups || [];
    const users = data.v1?.recentUsers || [];

    return (
      <>
        <div className="space-y-4">
          <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Historical Trend</h3>
          <div className="h-[250px] bg-card border rounded-2xl p-4">
            {chartData.length === 0 ? (
              <EmptyState message="No registration data for this period" />
            ) : (
              <ResponsiveContainer width="100%" height="100%" debounce={0}>
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis 
                    dataKey="date" 
                    tick={{ fontSize: 11, fill: "#71717a" }} 
                    axisLine={false} 
                    tickLine={false}
                    tickFormatter={(d) => d.slice(5)}
                  />
                  <YAxis hide />
                  <Tooltip 
                    contentStyle={{ borderRadius: "8px", border: "1px solid var(--border)", fontSize: "12px" }}
                    cursor={{ fill: 'rgba(0,0,0,0.05)' }}
                  />
                  <Bar dataKey="count" fill="#ff6b1a" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide flex items-center justify-between">
            <span>Recent Signups</span>
            <span className="text-xs bg-muted px-2 py-0.5 rounded-full">{users.length}</span>
          </h3>
          {users.length === 0 ? (
            <EmptyState message="No recent signups" />
          ) : (
            <div className="space-y-2">
              {users.slice(0, 15).map(u => (
                <div key={u._id} className="flex items-center justify-between p-3 rounded-xl border bg-card hover:bg-muted/30 transition-colors">
                  <div className="flex flex-col truncate pr-2">
                    <span className="font-medium text-sm truncate">{u.email}</span>
                    <span className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                      <span className="capitalize">{u.role}</span>
                      <span className="w-1 h-1 rounded-full bg-border" />
                      {u.subscriptionTier === 'free' || u.subscriptionTier === 'none' ? 'Free' : (
                        <span className="text-[#ff6b1a]">{u.subscriptionTier}</span>
                      )}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground shrink-0 text-right">
                    {u.createdAt ? format(parseISO(u.createdAt), "MMM d") : "Unknown"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </>
    );
  }

  if (metricId === "engagement") {
    const chartData = data.dash?.daily_saas || [];
    const webEvents = data.dash?.recent_website || [];

    return (
      <>
        <div className="space-y-4">
          <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Website Visits</h3>
          <div className="h-[250px] bg-card border rounded-2xl p-4">
            {chartData.length === 0 ? (
              <EmptyState message="No visitor data for this period" />
            ) : (
              <ResponsiveContainer width="100%" height="100%" debounce={0}>
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="engGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0079F2" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="#0079F2" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <XAxis 
                    dataKey="day" 
                    tick={{ fontSize: 11, fill: "#71717a" }} 
                    axisLine={false} 
                    tickLine={false}
                    tickFormatter={(d) => d ? format(parseISO(d), "MMM d") : ""}
                  />
                  <YAxis hide />
                  <Tooltip 
                    labelFormatter={(d) => d ? format(parseISO(d as string), "MMM d, yyyy") : ""}
                    contentStyle={{ borderRadius: "8px", border: "1px solid var(--border)", fontSize: "12px" }}
                  />
                  <Area type="monotone" dataKey="count" stroke="#0079F2" fill="url(#engGrad)" fillOpacity={1} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide flex items-center justify-between">
            <span>Recent Page Views</span>
          </h3>
          {webEvents.length === 0 ? (
            <EmptyState message="No recent page views" />
          ) : (
            <div className="space-y-2">
              {webEvents.slice(0, 15).map((e, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl border bg-card hover:bg-muted/30 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 bg-muted rounded-md text-muted-foreground">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-medium text-sm">{e.page}</span>
                      <span className="text-xs text-muted-foreground capitalize mt-0.5">{e.event_type.replace('_', ' ')}</span>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground text-right shrink-0">
                    {e.created_at ? format(parseISO(e.created_at), "h:mm a") : "Unknown"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </>
    );
  }

  if (metricId === "trainer_activity" || metricId === "client_activity" || metricId === "workouts") {
    const isTrainer = metricId === "trainer_activity";
    const appEvents = data.dash?.recent_app || [];
    
    const filteredEvents = appEvents.filter(e => {
      if (metricId === "workouts") return e.event_type === "workout_completed" || e.event_type === "workout_complete";
      if (isTrainer) return e.event_type === "trainer_selected" || e.event_type === "session_start";
      return e.event_type === "session_start";
    });

    return (
      <>
        <div className="space-y-4">
          <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide flex items-center justify-between">
            <span>Recent Activity Log</span>
            <span className="text-xs bg-muted px-2 py-0.5 rounded-full">{filteredEvents.length}</span>
          </h3>
          {filteredEvents.length === 0 ? (
            <EmptyState message="No activity recorded in this period" />
          ) : (
            <div className="space-y-2">
              {filteredEvents.slice(0, 20).map((e, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl border bg-card hover:bg-muted/30 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className={`p-1.5 rounded-md ${
                      e.event_type === 'workout_completed' || e.event_type === 'workout_complete' ? 'bg-green-500/10 text-green-500' :
                      e.event_type === 'trainer_selected' ? 'bg-blue-500/10 text-blue-500' :
                      'bg-purple-500/10 text-purple-500'
                    }`}>
                      {e.event_type === 'workout_completed' || e.event_type === 'workout_complete' ? <CheckCircle className="w-4 h-4" /> :
                       e.event_type === 'trainer_selected' ? <Users className="w-4 h-4" /> :
                       <Activity className="w-4 h-4" />}
                    </div>
                    <div className="flex flex-col">
                      <span className="font-medium text-sm capitalize">{e.event_type.replace('_', ' ')}</span>
                      <span className="text-xs text-muted-foreground mt-0.5">
                        User: {e.user_id} • Platform: {e.platform}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground text-right shrink-0 flex flex-col items-end gap-0.5">
                    {e.created_at ? (
                      <>
                        <span>{format(parseISO(e.created_at), "MMM d")}</span>
                        <span>{format(parseISO(e.created_at), "h:mm a")}</span>
                      </>
                    ) : (
                      <span>Unknown</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </>
    );
  }

  if (metricId === "revenue" || metricId === "payments" || metricId === "meals" ||
      metricId === "content" || metricId === "tokens") {
    const appEvents = data.dash?.recent_app || [];
    const websiteEvents = data.dash?.recent_website || [];
    const isPayment = metricId === "revenue" || metricId === "payments";
    const matchingAppEvents = appEvents.filter((event) => {
      const type = event.event_type.toLowerCase();
      if (metricId === "meals") return type.includes("meal");
      if (metricId === "content") return type.includes("content") || type.includes("video");
      if (metricId === "tokens") return type.includes("token");
      return false;
    });
    const matchingWebsiteEvents = websiteEvents.filter((event) => {
      const type = event.event_type.toLowerCase();
      return isPayment && (type.includes("purchase") || type.includes("subscription") || type.includes("checkout"));
    });

    return (
      <div className="space-y-4">
        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
          Recorded {getPanelTitle(metricId)}
        </h3>
        {matchingAppEvents.length === 0 && matchingWebsiteEvents.length === 0 ? (
          <EmptyState message={`No ${getPanelTitle(metricId).toLowerCase()} recorded in this period`} />
        ) : (
          <div className="space-y-2">
            {[...matchingWebsiteEvents.map((event) => ({
              label: event.event_type.replaceAll("_", " "),
              detail: event.email || event.page || "Website event",
              date: event.created_at,
            })), ...matchingAppEvents.map((event) => ({
              label: event.event_type.replaceAll("_", " "),
              detail: `${event.user_id || "Unknown user"} · ${event.platform}`,
              date: event.created_at,
            }))].slice(0, 30).map((event, index) => (
              <div key={`${event.label}-${event.date}-${index}`} className="flex items-center justify-between gap-3 p-3 rounded-xl border bg-card">
                <div className="min-w-0">
                  <div className="font-medium text-sm capitalize truncate">{event.label}</div>
                  <div className="text-xs text-muted-foreground truncate">{event.detail}</div>
                </div>
                <div className="text-xs text-muted-foreground shrink-0">
                  {event.date ? format(parseISO(event.date), "MMM d, h:mm a") : "Unknown"}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return <EmptyState message="Detailed analytics not available for this metric yet." />;
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center rounded-2xl border border-dashed border-border bg-muted/20">
      <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
        <Activity className="w-5 h-5 text-muted-foreground/50" />
      </div>
      <p className="text-sm font-medium text-foreground">{message}</p>
      <p className="text-xs text-muted-foreground mt-1 max-w-[200px]">Check a different date range or category</p>
    </div>
  );
}