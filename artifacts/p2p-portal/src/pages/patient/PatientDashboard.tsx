import { Dumbbell, HeartPulse, TrendingUp, CalendarCheck, CheckCircle2, Circle, Video, MessageSquare, Flame, Award } from "lucide-react";

const TODAYS_WORKOUT = [
  { name: "Quad Sets", sets: "3×15", rest: "30s", done: true },
  { name: "Heel Slides", sets: "3×20", rest: "30s", done: true },
  { name: "Ankle Pumps", sets: "2×30", rest: "20s", done: false },
  { name: "Seated Knee Extension (partial)", sets: "3×12", rest: "45s", done: false },
  { name: "Straight Leg Raises", sets: "3×10", rest: "45s", done: false },
];

const PROGRESS_DATA = [
  { week: "Wk 1", pain: 7, mobility: 30 },
  { week: "Wk 2", pain: 6, mobility: 40 },
  { week: "Wk 3", pain: 5, mobility: 55 },
  { week: "Wk 4", pain: 4, mobility: 65 },
  { week: "Wk 5", pain: 3, mobility: 78 },
  { week: "Wk 6", pain: 2, mobility: 85 },
];

export default function PatientDashboard() {
  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Patient Portal · Riverside Rehab Center</p>
        <h1 className="text-2xl font-bold text-foreground">Good morning, James 👋</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Post-op Knee Rehab · Week 6 of 12 · Trainer: Marcus Thompson</p>
      </div>

      {/* Streak + Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Day Streak", value: "14", icon: <Flame className="w-5 h-5" />, accent: true },
          { label: "Adherence", value: "92%", sub: "This program", icon: <TrendingUp className="w-5 h-5" /> },
          { label: "Sessions Done", value: "24", sub: "of 60 total", icon: <CalendarCheck className="w-5 h-5" /> },
          { label: "Pain Level", value: "2/10", sub: "Down from 7/10", icon: <HeartPulse className="w-5 h-5" /> },
        ].map(k => (
          <div key={k.label} className={`rounded-2xl border p-5 ${k.accent ? "bg-[#ff6b1a] border-[#ff6b1a]" : "bg-card border-border"}`}>
            <div className={`mb-3 ${k.accent ? "text-white/80" : "text-muted-foreground"}`}>{k.icon}</div>
            <div className={`text-2xl font-black mb-0.5 ${k.accent ? "text-white" : "text-foreground"}`}>{k.value}</div>
            <div className={`text-xs font-semibold ${k.accent ? "text-white" : "text-foreground"}`}>{k.label}</div>
            {k.sub && <div className={`text-[11px] mt-0.5 ${k.accent ? "text-white/60" : "text-muted-foreground"}`}>{k.sub}</div>}
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Today's workout */}
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <div className="flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-[#ff6b1a]" />
              <h2 className="font-bold text-sm text-foreground">Today's Workout</h2>
            </div>
            <span className="text-xs bg-[#ff6b1a]/10 text-[#ff6b1a] font-bold px-2 py-0.5 rounded-full">AI Generated</span>
          </div>
          <div className="p-4 space-y-2">
            {TODAYS_WORKOUT.map((ex, i) => (
              <div key={i} className={`flex items-center gap-4 p-3 rounded-xl border transition-all ${ex.done ? "bg-green-50 dark:bg-green-900/15 border-green-200 dark:border-green-700/30" : "bg-background border-border hover:border-[#ff6b1a]/30"}`}>
                {ex.done
                  ? <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0" />
                  : <Circle className="w-5 h-5 text-muted-foreground/40 flex-shrink-0" />
                }
                <div className="flex-1">
                  <span className={`text-sm font-semibold ${ex.done ? "line-through text-muted-foreground" : "text-foreground"}`}>{ex.name}</span>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="text-xs font-bold text-foreground">{ex.sets}</div>
                  <div className="text-[10px] text-muted-foreground">Rest {ex.rest}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="px-5 pb-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground">Progress today</span>
              <span className="text-xs font-bold text-foreground">2 / 5 complete</span>
            </div>
            <div className="h-2 bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-[#ff6b1a] rounded-full" style={{ width: "40%" }} />
            </div>
          </div>
        </div>

        {/* Quick actions + Trainer */}
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-2xl p-5">
            <h2 className="font-bold text-sm text-foreground mb-4">Your Trainer</h2>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-[#ff6b1a]/15 flex items-center justify-center flex-shrink-0">
                <span className="text-[#ff6b1a] font-bold">M</span>
              </div>
              <div>
                <div className="font-semibold text-sm text-foreground">Marcus Thompson</div>
                <div className="text-xs text-muted-foreground">Certified PT · Knee Specialist</div>
              </div>
            </div>
            <div className="space-y-2">
              <button className="w-full flex items-center gap-2 bg-[#ff6b1a] hover:bg-[#e55e10] text-white font-bold text-sm px-4 py-2.5 rounded-xl transition-colors">
                <Video className="w-4 h-4" /> Start Video Call
              </button>
              <button className="w-full flex items-center gap-2 border border-border hover:bg-accent/50 text-foreground font-semibold text-sm px-4 py-2.5 rounded-xl transition-colors">
                <MessageSquare className="w-4 h-4" /> Send Message
              </button>
            </div>
          </div>

          {/* Milestones */}
          <div className="bg-card border border-border rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Award className="w-4 h-4 text-[#ff6b1a]" />
              <h2 className="font-bold text-sm text-foreground">Milestones</h2>
            </div>
            <div className="space-y-2">
              {[
                { label: "Pain reduced from 7→2", done: true },
                { label: "85% knee mobility", done: true },
                { label: "24 sessions completed", done: true },
                { label: "Walk 1 mile unassisted", done: false },
                { label: "Return to work (desk job)", done: false },
              ].map((m, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  {m.done
                    ? <CheckCircle2 className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
                    : <Circle className="w-3.5 h-3.5 text-muted-foreground/40 flex-shrink-0" />
                  }
                  <span className={m.done ? "text-foreground" : "text-muted-foreground"}>{m.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Progress chart */}
      <div className="bg-card border border-border rounded-2xl p-5">
        <h2 className="font-bold text-sm text-foreground mb-4">Your Progress — 6 Weeks</h2>
        <div className="flex items-end gap-4">
          <div className="flex-1">
            <p className="text-xs text-muted-foreground mb-3">Knee Mobility (%)</p>
            <div className="flex items-end gap-2 h-24">
              {PROGRESS_DATA.map(d => (
                <div key={d.week} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-[9px] text-[#ff6b1a] font-bold">{d.mobility}%</span>
                  <div className="w-full bg-[#ff6b1a]/15 rounded-t-lg relative overflow-hidden" style={{ height: `${(d.mobility / 100) * 80}px` }}>
                    <div className="absolute bottom-0 left-0 right-0 bg-[#ff6b1a] rounded-t-lg" style={{ height: "50%" }} />
                  </div>
                  <span className="text-[9px] text-muted-foreground">{d.week}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex-1">
            <p className="text-xs text-muted-foreground mb-3">Pain Level (1–10)</p>
            <div className="flex items-end gap-2 h-24">
              {PROGRESS_DATA.map(d => (
                <div key={d.week} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-[9px] text-green-500 font-bold">{d.pain}</span>
                  <div className="w-full bg-green-100 dark:bg-green-900/20 rounded-t-lg" style={{ height: `${(d.pain / 10) * 80}px` }}>
                    <div className="w-full h-full bg-green-400 dark:bg-green-600 rounded-t-lg opacity-60" />
                  </div>
                  <span className="text-[9px] text-muted-foreground">{d.week}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
