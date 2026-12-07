import { Link } from "wouter";
import { Users, Activity, UserCheck, TrendingUp, ArrowUpRight, Clock, CheckCircle2, AlertCircle, Brain, Dumbbell, DollarSign, Calendar, Zap } from "lucide-react";

/* ─── FITNESS DATA ─────────────────────────────────────────────── */
const GYM_MEMBERS = [
  { name: "Chris Hartwell", id: "MBR-1041", plan: "Elite Performance", trainer: "Jordan S.", sessions: 14, status: "active" },
  { name: "Aisha Patel", id: "MBR-1038", plan: "Group Classes", trainer: "Sam R.", sessions: 8, status: "active" },
  { name: "Derek Nguyen", id: "MBR-1022", plan: "Personal Training", trainer: "Jordan S.", sessions: 22, status: "active" },
  { name: "Megan Torres", id: "MBR-1035", plan: "Elite Performance", trainer: "Sam R.", sessions: 5, status: "at-risk" },
  { name: "Brandon Lee", id: "MBR-1019", plan: "Basic Membership", trainer: "Unassigned", sessions: 0, status: "pending" },
];

const GYM_ACTIVITY = [
  { icon: <CheckCircle2 className="w-4 h-4 text-green-500" />, text: "Chris H. completed strength session", time: "8:30 AM" },
  { icon: <Dumbbell className="w-4 h-4 text-[#ff6b1a]" />, text: "AI plan updated for Aisha P.", time: "9:45 AM" },
  { icon: <AlertCircle className="w-4 h-4 text-yellow-500" />, text: "Megan T. missed scheduled class", time: "10:00 AM" },
  { icon: <Users className="w-4 h-4 text-blue-500" />, text: "New member onboarded: Brandon L.", time: "12:30 PM" },
  { icon: <CheckCircle2 className="w-4 h-4 text-green-500" />, text: "Derek N. hit 60-day milestone", time: "2:15 PM" },
  { icon: <Clock className="w-4 h-4 text-muted-foreground" />, text: "Evening group classes starting at 6 PM", time: "5:45 PM" },
];

const MEMBERSHIP_BREAKDOWN = [
  { plan: "Elite Performance", completion: 88, members: 42 },
  { plan: "Personal Training", completion: 94, members: 31 },
  { plan: "Group Classes", completion: 76, members: 85 },
  { plan: "Basic Membership", completion: 61, members: 120 },
  { plan: "Corporate Plan", completion: 82, members: 38 },
];

/* ─── MEDICAL DATA ─────────────────────────────────────────────── */
const RECENT_PATIENTS = [
  { name: "James Williams", mrn: "MRN-4821", condition: "Post-op Knee Rehab", trainer: "Marcus T.", adherence: 92, status: "active" },
  { name: "Maria Santos", mrn: "MRN-4802", condition: "Cardiac Recovery", trainer: "Lisa K.", adherence: 78, status: "active" },
  { name: "Robert Chen", mrn: "MRN-4798", condition: "Stroke Rehab", trainer: "Marcus T.", adherence: 65, status: "at-risk" },
  { name: "Tanya Brooks", mrn: "MRN-4815", condition: "Diabetes Management", trainer: "Lisa K.", adherence: 88, status: "active" },
  { name: "Carlos Rivera", mrn: "MRN-4789", condition: "Obesity/Weight Loss", trainer: "Unassigned", adherence: 0, status: "pending" },
];

const MEDICAL_ACTIVITY = [
  { icon: <CheckCircle2 className="w-4 h-4 text-green-500" />, text: "James W. completed morning session", time: "9:14 AM" },
  { icon: <Brain className="w-4 h-4 text-[#ff6b1a]" />, text: "AI plan updated for Maria S.", time: "10:30 AM" },
  { icon: <AlertCircle className="w-4 h-4 text-yellow-500" />, text: "Robert C. missed scheduled session", time: "11:00 AM" },
  { icon: <Users className="w-4 h-4 text-blue-500" />, text: "New patient intake: Carlos R.", time: "1:15 PM" },
  { icon: <CheckCircle2 className="w-4 h-4 text-green-500" />, text: "Tanya B. hit 30-day milestone", time: "2:45 PM" },
  { icon: <Clock className="w-4 h-4 text-muted-foreground" />, text: "Staff shift change at 4:00 PM", time: "3:55 PM" },
];

const CONDITION_BREAKDOWN = [
  { condition: "Post-op Rehab", completion: 91, patients: 58 },
  { condition: "Cardiac Recovery", completion: 79, patients: 34 },
  { condition: "Stroke Rehab", completion: 68, patients: 22 },
  { condition: "Diabetes Management", completion: 85, patients: 71 },
  { condition: "Obesity / Weight Loss", completion: 72, patients: 62 },
];

/* ─── FITNESS DASHBOARD ────────────────────────────────────────── */
function FitnessDashboard() {
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Gym Admin · Fitness Dashboard</p>
        <h1 className="text-2xl font-bold text-foreground">Gym Overview</h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Active Members", value: "316", change: "+18 this month", icon: <Users className="w-5 h-5" />, accent: true },
          { label: "Sessions Today", value: "47", change: "12 upcoming", icon: <Calendar className="w-5 h-5" /> },
          { label: "Active Trainers", value: "9", change: "3 on shift now", icon: <UserCheck className="w-5 h-5" /> },
          { label: "Monthly Revenue", value: "$28.4k", change: "+11% vs last month", icon: <DollarSign className="w-5 h-5" /> },
        ].map(k => (
          <div key={k.label} className={`rounded-2xl border p-5 ${k.accent ? "bg-[#ff6b1a] border-[#ff6b1a]" : "bg-card border-border"}`}>
            <div className={`mb-3 ${k.accent ? "text-white/80" : "text-muted-foreground"}`}>{k.icon}</div>
            <div className={`text-2xl font-black mb-0.5 ${k.accent ? "text-white" : "text-foreground"}`}>{k.value}</div>
            <div className={`text-xs font-semibold mb-0.5 ${k.accent ? "text-white" : "text-foreground"}`}>{k.label}</div>
            <div className={`text-[11px] ${k.accent ? "text-white/60" : "text-muted-foreground"}`}>{k.change}</div>
          </div>
        ))}
      </div>

      <div className="bg-card border border-border rounded-2xl p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#ff6b1a]/10 flex items-center justify-center flex-shrink-0">
            <Zap className="w-6 h-6 text-[#ff6b1a]" />
          </div>
          <div>
            <div className="font-bold text-sm text-foreground">AI Program Generator</div>
            <div className="text-xs text-muted-foreground">8 members without a workout plan · Input goals + fitness level → get a custom program instantly</div>
          </div>
        </div>
        <Link href="/ai-analysis" className="flex-shrink-0 flex items-center gap-2 bg-[#ff6b1a] hover:bg-[#e55e10] text-white font-bold text-sm px-4 py-2.5 rounded-xl transition-colors">
          <Zap className="w-4 h-4" /> Generate Plans
        </Link>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <h2 className="font-bold text-sm text-foreground">Recent Clients</h2>
            <Link href="/patients" className="text-xs text-[#ff6b1a] font-semibold hover:underline flex items-center gap-1">
              View all clients <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-border">
            {GYM_MEMBERS.map(m => (
              <div key={m.id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-accent/30 transition-colors">
                <div className="w-8 h-8 rounded-full bg-[#ff6b1a]/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-[#ff6b1a] font-bold text-xs">{m.name.charAt(0)}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm text-foreground">{m.name}</div>
                  <div className="text-xs text-muted-foreground">{m.id} · {m.plan}</div>
                </div>
                <div className="hidden sm:block text-xs text-muted-foreground">{m.trainer}</div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {m.status !== "pending" && (
                    <div className="text-right">
                      <div className="text-xs font-bold text-foreground">{m.sessions}</div>
                      <div className="text-[10px] text-muted-foreground">sessions</div>
                    </div>
                  )}
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    m.status === "active" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" :
                    m.status === "at-risk" ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" :
                    "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
                  }`}>{m.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h2 className="font-bold text-sm text-foreground">Today's Activity</h2>
          </div>
          <div className="p-4 space-y-3">
            {GYM_ACTIVITY.map((a, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="flex-shrink-0 mt-0.5">{a.icon}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-foreground leading-relaxed">{a.text}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{a.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-sm text-foreground">Membership Plan Engagement</h2>
          <Link href="/reports" className="text-xs text-[#ff6b1a] font-semibold hover:underline">Full reports →</Link>
        </div>
        <div className="space-y-3">
          {MEMBERSHIP_BREAKDOWN.map(c => (
            <div key={c.plan} className="flex items-center gap-4">
              <div className="w-40 flex-shrink-0 text-xs text-muted-foreground">{c.plan}</div>
              <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                <div className="h-full bg-[#ff6b1a] rounded-full" style={{ width: `${c.completion}%` }} />
              </div>
              <div className="w-12 text-right text-xs font-bold text-foreground">{c.completion}%</div>
              <div className="w-20 text-right text-[11px] text-muted-foreground">{c.members} members</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── MEDICAL DASHBOARD ────────────────────────────────────────── */
function MedicalDashboard() {
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Facility Admin · Riverside Rehab Center</p>
        <h1 className="text-2xl font-bold text-foreground">Facility Dashboard</h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Active Patients", value: "247", change: "+12 this month", icon: <Users className="w-5 h-5" />, accent: true },
          { label: "Active Programs", value: "31", change: "3 completing soon", icon: <Activity className="w-5 h-5" /> },
          { label: "Staff Members", value: "18", change: "2 available now", icon: <UserCheck className="w-5 h-5" /> },
          { label: "Avg Adherence", value: "84%", change: "+6% vs last month", icon: <TrendingUp className="w-5 h-5" /> },
        ].map(k => (
          <div key={k.label} className={`rounded-2xl border p-5 ${k.accent ? "bg-[#ff6b1a] border-[#ff6b1a]" : "bg-card border-border"}`}>
            <div className={`mb-3 ${k.accent ? "text-white/80" : "text-muted-foreground"}`}>{k.icon}</div>
            <div className={`text-2xl font-black mb-0.5 ${k.accent ? "text-white" : "text-foreground"}`}>{k.value}</div>
            <div className={`text-xs font-semibold mb-0.5 ${k.accent ? "text-white" : "text-foreground"}`}>{k.label}</div>
            <div className={`text-[11px] ${k.accent ? "text-white/60" : "text-muted-foreground"}`}>{k.change}</div>
          </div>
        ))}
      </div>

      <div className="bg-card border border-border rounded-2xl p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#ff6b1a]/10 flex items-center justify-center flex-shrink-0">
            <Brain className="w-6 h-6 text-[#ff6b1a]" />
          </div>
          <div>
            <div className="font-bold text-sm text-foreground">AI Analysis Engine</div>
            <div className="text-xs text-muted-foreground">5 patients awaiting AI plan generation · Input condition + age + notes → get rehab plan in seconds</div>
          </div>
        </div>
        <Link href="/ai-analysis" className="flex-shrink-0 flex items-center gap-2 bg-[#ff6b1a] hover:bg-[#e55e10] text-white font-bold text-sm px-4 py-2.5 rounded-xl transition-colors">
          <Brain className="w-4 h-4" /> Run AI Analysis
        </Link>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <h2 className="font-bold text-sm text-foreground">Recent Patients</h2>
            <Link href="/patients" className="text-xs text-[#ff6b1a] font-semibold hover:underline flex items-center gap-1">
              View all <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-border">
            {RECENT_PATIENTS.map(p => (
              <div key={p.mrn} className="flex items-center gap-4 px-5 py-3.5 hover:bg-accent/30 transition-colors">
                <div className="w-8 h-8 rounded-full bg-[#ff6b1a]/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-[#ff6b1a] font-bold text-xs">{p.name.charAt(0)}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm text-foreground">{p.name}</div>
                  <div className="text-xs text-muted-foreground">{p.mrn} · {p.condition}</div>
                </div>
                <div className="hidden sm:block text-xs text-muted-foreground">{p.trainer}</div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {p.status !== "pending" && (
                    <div className="text-right">
                      <div className="text-xs font-bold text-foreground">{p.adherence}%</div>
                      <div className="text-[10px] text-muted-foreground">adherence</div>
                    </div>
                  )}
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    p.status === "active" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" :
                    p.status === "at-risk" ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" :
                    "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
                  }`}>{p.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h2 className="font-bold text-sm text-foreground">Today's Activity</h2>
          </div>
          <div className="p-4 space-y-3">
            {MEDICAL_ACTIVITY.map((a, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="flex-shrink-0 mt-0.5">{a.icon}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-foreground leading-relaxed">{a.text}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{a.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-sm text-foreground">Program Completion by Condition</h2>
          <Link href="/reports" className="text-xs text-[#ff6b1a] font-semibold hover:underline">Full reports →</Link>
        </div>
        <div className="space-y-3">
          {CONDITION_BREAKDOWN.map(c => (
            <div key={c.condition} className="flex items-center gap-4">
              <div className="w-36 flex-shrink-0 text-xs text-muted-foreground">{c.condition}</div>
              <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                <div className="h-full bg-[#ff6b1a] rounded-full" style={{ width: `${c.completion}%` }} />
              </div>
              <div className="w-12 text-right text-xs font-bold text-foreground">{c.completion}%</div>
              <div className="w-16 text-right text-[11px] text-muted-foreground">{c.patients} pts</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── EXPORT ───────────────────────────────────────────────────── */
export default function FacilityDashboard() {
  const moduleType = localStorage.getItem("p2p_module_type") ?? "medical";
  return moduleType === "fitness" ? <FitnessDashboard /> : <MedicalDashboard />;
}
