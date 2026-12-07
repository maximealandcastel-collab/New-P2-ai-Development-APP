import { Users, CalendarCheck, DollarSign, Video, MessageSquare, CheckCircle2, Clock, TrendingUp, ArrowUpRight } from "lucide-react";

const CLIENTS = [
  { name: "James Williams", condition: "Post-op Knee Rehab", nextSession: "Today 2:00 PM", adherence: 92, sessions: 24, status: "on-track" },
  { name: "Robert Chen", condition: "Stroke Rehab", nextSession: "Tomorrow 10:00 AM", adherence: 65, sessions: 11, status: "at-risk" },
  { name: "Angela Park", condition: "Cardiac Recovery", nextSession: "Wed 3:30 PM", adherence: 88, sessions: 18, status: "on-track" },
  { name: "Thomas Gray", condition: "Back Pain", nextSession: "Thu 11:00 AM", adherence: 95, sessions: 31, status: "excellent" },
];

const SESSIONS_TODAY = [
  { client: "James Williams", time: "2:00 PM", type: "Live Video", duration: "45 min", status: "upcoming" },
  { client: "Angela Park", time: "3:30 PM", type: "In-Person", duration: "60 min", status: "upcoming" },
  { client: "Robert Chen", time: "5:00 PM", type: "Live Video", duration: "45 min", status: "upcoming" },
];

export default function TrainerDashboard() {
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Trainer Portal · Riverside Rehab Center</p>
        <h1 className="text-2xl font-bold text-foreground">Welcome back, Marcus</h1>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Active Clients", value: "4", sub: "All assigned to you", icon: <Users className="w-5 h-5" />, accent: true },
          { label: "Sessions Today", value: "3", sub: "First at 2:00 PM", icon: <CalendarCheck className="w-5 h-5" /> },
          { label: "This Month", value: "$2,840", sub: "Revenue earned", icon: <DollarSign className="w-5 h-5" /> },
          { label: "Avg Adherence", value: "85%", sub: "Across all clients", icon: <TrendingUp className="w-5 h-5" /> },
        ].map(k => (
          <div key={k.label} className={`rounded-2xl border p-5 ${k.accent ? "bg-[#ff6b1a] border-[#ff6b1a]" : "bg-card border-border"}`}>
            <div className={`mb-3 ${k.accent ? "text-white/80" : "text-muted-foreground"}`}>{k.icon}</div>
            <div className={`text-2xl font-black mb-0.5 ${k.accent ? "text-white" : "text-foreground"}`}>{k.value}</div>
            <div className={`text-xs font-semibold mb-0.5 ${k.accent ? "text-white" : "text-foreground"}`}>{k.label}</div>
            <div className={`text-[11px] ${k.accent ? "text-white/60" : "text-muted-foreground"}`}>{k.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Client list */}
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <h2 className="font-bold text-sm text-foreground">My Clients</h2>
            <a href="/clients" className="text-xs text-[#ff6b1a] font-semibold hover:underline flex items-center gap-1">
              Manage <ArrowUpRight className="w-3 h-3" />
            </a>
          </div>
          <div className="divide-y divide-border">
            {CLIENTS.map(c => (
              <div key={c.name} className="flex items-center gap-4 px-5 py-4 hover:bg-accent/30 transition-colors">
                <div className="w-9 h-9 rounded-full bg-[#ff6b1a]/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-[#ff6b1a] font-bold text-sm">{c.name.charAt(0)}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm text-foreground">{c.name}</div>
                  <div className="text-xs text-muted-foreground">{c.condition} · {c.sessions} sessions</div>
                </div>
                <div className="hidden sm:block text-right">
                  <div className="text-xs text-muted-foreground">{c.nextSession}</div>
                  <div className="text-xs font-bold text-foreground mt-0.5">{c.adherence}% adherence</div>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${
                  c.status === "excellent" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" :
                  c.status === "on-track" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" :
                  "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                }`}>{c.status}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Today's schedule */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#ff6b1a]" />
            <h2 className="font-bold text-sm text-foreground">Today's Sessions</h2>
          </div>
          <div className="p-4 space-y-3">
            {SESSIONS_TODAY.map((s, i) => (
              <div key={i} className="border border-border rounded-xl p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-semibold text-sm text-foreground">{s.client}</span>
                  <span className="text-xs font-bold text-[#ff6b1a]">{s.time}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    {s.type === "Live Video" ? <Video className="w-3 h-3 text-muted-foreground" /> : <CheckCircle2 className="w-3 h-3 text-muted-foreground" />}
                    <span className="text-xs text-muted-foreground">{s.type} · {s.duration}</span>
                  </div>
                  {s.type === "Live Video" && (
                    <button className="text-[11px] bg-[#ff6b1a] text-white font-bold px-2.5 py-1 rounded-lg hover:bg-[#e55e10] transition-colors">
                      Join
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="px-4 pb-4">
            <div className="bg-[#ff6b1a]/8 border border-[#ff6b1a]/20 rounded-xl p-3 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#ff6b1a]" />
              <div>
                <div className="text-xs font-bold text-foreground">2 unread messages</div>
                <div className="text-[10px] text-muted-foreground">James W. · Robert C.</div>
              </div>
              <a href="/messages" className="ml-auto text-[11px] text-[#ff6b1a] font-semibold hover:underline">View →</a>
            </div>
          </div>
        </div>
      </div>

      {/* Revenue snapshot */}
      <div className="grid sm:grid-cols-3 gap-4">
        {[
          { label: "This Week", amount: "$840", sessions: 9, trend: "+$120 vs last week" },
          { label: "This Month", amount: "$2,840", sessions: 31, trend: "+$310 vs last month" },
          { label: "YTD", amount: "$18,240", sessions: 196, trend: "On track for $22K/yr" },
        ].map(r => (
          <div key={r.label} className="bg-card border border-border rounded-2xl p-5">
            <div className="text-xs text-muted-foreground mb-2">{r.label}</div>
            <div className="text-2xl font-black text-foreground mb-0.5">{r.amount}</div>
            <div className="text-xs text-muted-foreground">{r.sessions} sessions · {r.trend}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
