import { useState } from "react";
import { ChevronLeft, ChevronRight, Video, MapPin, Plus, Clock, User } from "lucide-react";

const THERAPISTS = ["Marcus Thompson", "Lisa Kim", "Derek Osei", "Priya Sharma"];
const HOURS = ["8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM", "5:00 PM"];
const DAYS = ["Mon 3/24", "Tue 3/25", "Wed 3/26", "Thu 3/27", "Fri 3/28"];

type SessionBlock = {
  day: number;
  hour: number;
  therapist: number;
  patient: string;
  type: "PT" | "OT" | "ST" | "Group";
  mode: "in-person" | "video";
  duration: 30 | 45 | 60;
  condition: string;
};

const SESSIONS: SessionBlock[] = [
  { day: 0, hour: 0, therapist: 0, patient: "James W.", type: "PT", mode: "in-person", duration: 60, condition: "Knee Rehab" },
  { day: 0, hour: 2, therapist: 1, patient: "Maria S.", type: "PT", mode: "video", duration: 45, condition: "Cardiac" },
  { day: 0, hour: 4, therapist: 3, patient: "Dorothy H.", type: "OT", mode: "in-person", duration: 45, condition: "Fall Prev." },
  { day: 1, hour: 1, therapist: 0, patient: "Robert C.", type: "PT", mode: "video", duration: 45, condition: "Stroke" },
  { day: 1, hour: 3, therapist: 1, patient: "Tanya B.", type: "PT", mode: "in-person", duration: 60, condition: "Diabetes" },
  { day: 1, hour: 5, therapist: 2, patient: "Group A", type: "Group", mode: "in-person", duration: 60, condition: "Obesity" },
  { day: 2, hour: 0, therapist: 3, patient: "James W.", type: "OT", mode: "in-person", duration: 45, condition: "Knee Rehab" },
  { day: 2, hour: 2, therapist: 0, patient: "Robert C.", type: "PT", mode: "in-person", duration: 60, condition: "Stroke" },
  { day: 2, hour: 6, therapist: 1, patient: "Angela P.", type: "PT", mode: "video", duration: 45, condition: "Cardiac" },
  { day: 3, hour: 1, therapist: 2, patient: "Thomas G.", type: "PT", mode: "in-person", duration: 45, condition: "Back Pain" },
  { day: 3, hour: 3, therapist: 3, patient: "Dorothy H.", type: "OT", mode: "in-person", duration: 60, condition: "Fall Prev." },
  { day: 3, hour: 5, therapist: 0, patient: "James W.", type: "PT", mode: "in-person", duration: 60, condition: "Knee Rehab" },
  { day: 4, hour: 0, therapist: 1, patient: "Maria S.", type: "PT", mode: "video", duration: 45, condition: "Cardiac" },
  { day: 4, hour: 2, therapist: 2, patient: "Group B", type: "Group", mode: "in-person", duration: 60, condition: "Obesity" },
  { day: 4, hour: 4, therapist: 0, patient: "Tanya B.", type: "PT", mode: "video", duration: 45, condition: "Diabetes" },
];

const TYPE_COLORS: Record<string, string> = {
  PT: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-700/40",
  OT: "bg-[#ff6b1a]/10 text-[#ff6b1a] border-[#ff6b1a]/20 dark:bg-[#ff6b1a]/10 dark:text-[#ff6b1a] dark:border-[#ff6b1a]/40",
  ST: "bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-700/40",
  Group: "bg-[#ff6b1a]/10 text-[#ff6b1a] border-[#ff6b1a]/20",
};

export default function SchedulingPage() {
  const [viewMode, setViewMode] = useState<"whiteboard" | "list">("whiteboard");
  const [activeTherapist, setActiveTherapist] = useState<number | "all">("all");

  const filtered = activeTherapist === "all"
    ? SESSIONS
    : SESSIONS.filter(s => s.therapist === activeTherapist);

  const todayTotal = SESSIONS.filter(s => s.day === 1).length;
  const weekTotal = SESSIONS.length;
  const videoCount = SESSIONS.filter(s => s.mode === "video").length;

  return (
    <div className="p-6 max-w-full space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Scheduling · Week of Mar 24</p>
          <h1 className="text-2xl font-bold text-foreground">Therapy Whiteboard</h1>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex border border-border rounded-lg overflow-hidden text-xs font-semibold">
            {(["whiteboard", "list"] as const).map(m => (
              <button key={m} onClick={() => setViewMode(m)}
                className={`px-3 py-2 capitalize transition-colors ${viewMode === m ? "bg-[#ff6b1a] text-white" : "text-muted-foreground hover:bg-accent/50"}`}>
                {m}
              </button>
            ))}
          </div>
          <button className="flex items-center gap-1.5 bg-[#ff6b1a] hover:bg-[#e55e10] text-white font-bold text-sm px-3 py-2 rounded-lg transition-colors">
            <Plus className="w-4 h-4" /> Book Session
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "Today's Sessions", value: todayTotal.toString(), sub: "Tue Mar 25" },
          { label: "This Week", value: weekTotal.toString(), sub: "Total bookings" },
          { label: "Video Sessions", value: videoCount.toString(), sub: "Remote / telehealth" },
          { label: "Therapist Util.", value: "87%", sub: "Avg productivity" },
        ].map(s => (
          <div key={s.label} className="bg-card border border-border rounded-xl px-4 py-3">
            <div className="text-xl font-black text-foreground">{s.value}</div>
            <div className="text-xs font-semibold text-foreground">{s.label}</div>
            <div className="text-[10px] text-muted-foreground">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Therapist filter */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs font-semibold text-muted-foreground">Filter by therapist:</span>
        <button onClick={() => setActiveTherapist("all")}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${activeTherapist === "all" ? "bg-[#ff6b1a] border-[#ff6b1a] text-white" : "bg-card border-border text-muted-foreground hover:text-foreground"}`}>
          All Staff
        </button>
        {THERAPISTS.map((t, i) => (
          <button key={t} onClick={() => setActiveTherapist(i)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${activeTherapist === i ? "bg-[#ff6b1a] border-[#ff6b1a] text-white" : "bg-card border-border text-muted-foreground hover:text-foreground"}`}>
            {t.split(" ")[0]}
          </button>
        ))}
      </div>

      {viewMode === "whiteboard" ? (
        <div className="bg-card border border-border rounded-2xl overflow-auto">
          {/* Day headers */}
          <div className="grid border-b border-border" style={{ gridTemplateColumns: "80px repeat(5, 1fr)" }}>
            <div className="px-3 py-3 border-r border-border bg-secondary/30" />
            {DAYS.map(d => (
              <div key={d} className="px-3 py-3 text-xs font-bold text-foreground text-center border-r border-border last:border-r-0 bg-secondary/30">
                {d}
              </div>
            ))}
          </div>

          {/* Time rows */}
          {HOURS.map((hour, hi) => (
            <div key={hour} className="grid border-b border-border last:border-b-0 min-h-[52px]" style={{ gridTemplateColumns: "80px repeat(5, 1fr)" }}>
              <div className="px-3 py-2 border-r border-border text-[10px] font-semibold text-muted-foreground flex items-start pt-2">
                {hour}
              </div>
              {DAYS.map((_, di) => {
                const cell = filtered.find(s => s.day === di && s.hour === hi);
                return (
                  <div key={di} className="border-r border-border last:border-r-0 p-1 relative">
                    {cell && (
                      <div className={`rounded-lg border px-2 py-1.5 text-[11px] cursor-pointer hover:shadow-sm transition-shadow ${TYPE_COLORS[cell.type]}`}>
                        <div className="font-bold leading-tight">{cell.patient}</div>
                        <div className="flex items-center gap-1 mt-0.5 opacity-80">
                          <span className="font-semibold">{cell.type}</span>
                          <span>·</span>
                          <span>{cell.duration}m</span>
                          {cell.mode === "video" ? <Video className="w-2.5 h-2.5" /> : <MapPin className="w-2.5 h-2.5" />}
                        </div>
                        <div className="opacity-60 text-[9px]">{THERAPISTS[cell.therapist].split(" ")[0]}</div>
                      </div>
                    )}
                    {!cell && <div className="absolute inset-0 hover:bg-accent/20 transition-colors cursor-pointer" />}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="divide-y divide-border">
            {filtered.map((s, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-3.5 hover:bg-accent/20 transition-colors">
                <div className={`w-10 h-10 rounded-lg border flex items-center justify-center text-xs font-bold flex-shrink-0 ${TYPE_COLORS[s.type]}`}>
                  {s.type}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm text-foreground">{s.patient}</div>
                  <div className="text-xs text-muted-foreground">{s.condition} · {THERAPISTS[s.therapist]}</div>
                </div>
                <div className="text-xs text-muted-foreground">{DAYS[s.day]} · {HOURS[s.hour]}</div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  {s.mode === "video" ? <Video className="w-3.5 h-3.5" /> : <MapPin className="w-3.5 h-3.5" />}
                  {s.mode === "video" ? "Video" : "In-Person"}
                </div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="w-3.5 h-3.5" />{s.duration}m
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center gap-4 flex-wrap">
        <span className="text-xs text-muted-foreground font-semibold">Session types:</span>
        {Object.entries(TYPE_COLORS).map(([type, cls]) => (
          <div key={type} className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs font-bold ${cls}`}>
            {type === "PT" ? "Physical Therapy" : type === "OT" ? "Occupational Therapy" : type === "ST" ? "Speech Therapy" : "Group Session"}
          </div>
        ))}
      </div>
    </div>
  );
}
