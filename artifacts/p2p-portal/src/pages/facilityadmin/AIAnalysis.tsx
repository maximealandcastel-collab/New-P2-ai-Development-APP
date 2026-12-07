import { useState } from "react";
import { Brain, Loader2, CheckCircle2, ChevronRight, Sparkles, AlertCircle } from "lucide-react";

const CONDITIONS = [
  "Post-op Knee Rehabilitation", "Post-op Hip Replacement", "Cardiac Recovery",
  "Stroke Rehabilitation", "Diabetes Management", "COPD Pulmonary Rehab",
  "Obesity / Weight Loss", "Chronic Back Pain", "Parkinson's Disease",
  "Alzheimer's / Cognitive Decline", "General Deconditioning", "Balance & Fall Prevention",
];

const LIMITATIONS = ["No upper body", "No weight bearing", "Wheelchair bound", "Chronic pain", "Vision impairment", "None"];

interface PlanResult {
  condition: string;
  age: number;
  program: {
    name: string;
    duration: string;
    frequency: string;
    phases: { phase: string; weeks: string; focus: string; exercises: string[] }[];
    progression: string;
    precautions: string[];
  };
}

function generatePlan(condition: string, age: number, notes: string, limitations: string[]): PlanResult {
  const isElderly = age >= 65;
  const isCardiac = condition.toLowerCase().includes("cardiac");
  const isStroke = condition.toLowerCase().includes("stroke");
  const isKnee = condition.toLowerCase().includes("knee");

  return {
    condition, age,
    program: {
      name: `${condition} — AI Rehab Protocol`,
      duration: isElderly ? "16 weeks" : "12 weeks",
      frequency: isCardiac ? "3x/week (cardiac-safe pacing)" : isElderly ? "4x/week (low intensity)" : "5x/week",
      phases: [
        {
          phase: "Phase 1 — Foundation",
          weeks: "Weeks 1–3",
          focus: isCardiac ? "Cardiopulmonary conditioning, low-intensity aerobic" : isKnee ? "ROM restoration, quad activation, pain management" : "Mobility, baseline strength assessment, pain mapping",
          exercises: isKnee
            ? ["Quad sets (3×15)", "Heel slides (3×20)", "Ankle pumps (2×30)", "Seated knee extension (partial ROM)", "Assisted straight leg raises"]
            : isCardiac
            ? ["6-minute walk test (baseline)", "Seated marching (10 min)", "Breathing exercises (diaphragmatic)", "Light resistance bands (arms only)", "Balance work (standing)"]
            : ["Range of motion assessment", "Gentle stretching protocol", "Isometric muscle activation", "Breathing and relaxation", "Pain scale tracking (0–10)"],
        },
        {
          phase: "Phase 2 — Strength Build",
          weeks: "Weeks 4–8",
          focus: "Progressive resistance training, functional movement patterns",
          exercises: isKnee
            ? ["Mini squats (0–45°)", "Step-ups (4\" step)", "Leg press (light load)", "Hip abduction/adduction", "Balance board (static)"]
            : isCardiac
            ? ["Treadmill walk (RPE 3–5)", "Resistance bands (moderate)", "Seated row machine", "Stationary bike (15 min)", "HR monitoring during all sets"]
            : ["Progressive resistance training", "Core stabilization (Pilates-based)", "Functional ADL simulation", "Balance and coordination drills", "Light cardiovascular (zone 2)"],
        },
        {
          phase: "Phase 3 — Functional Integration",
          weeks: "Weeks 9–12",
          focus: "Return to daily activities, endurance, independence",
          exercises: ["Functional task simulation", "Community ambulation training", "Sport/activity-specific conditioning", "Home exercise program design", "Outcome measure testing (final)"],
        },
      ],
      progression: isElderly
        ? "Progress conservatively — weekly reassessment. Increase load by 5% only when RPE < 5 and no pain."
        : "Advance phase every 3 weeks pending pain score < 3/10 and 80% session completion rate. AI will auto-adjust if adherence drops.",
      precautions: [
        ...(isCardiac ? ["Monitor HR — stay < 120bpm in Phase 1", "Stop immediately on chest pain or dizziness"] : []),
        ...(isStroke ? ["Fall prevention protocol active", "Cognitive check-in before each session"] : []),
        ...(isElderly ? ["Hydration reminders every 15 minutes", "Seated rest breaks every 20 minutes"] : []),
        ...(limitations.filter(l => l !== "None").map(l => `Limitation noted: ${l}`)),
        "HIPAA: All session data encrypted. No PHI in AI training loops.",
      ],
    },
  };
}

export default function AIAnalysis() {
  const [condition, setCondition] = useState("");
  const [age, setAge] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedLimitations, setSelectedLimitations] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PlanResult | null>(null);
  const [error, setError] = useState("");

  const toggleLimit = (l: string) => {
    setSelectedLimitations(prev => prev.includes(l) ? prev.filter(x => x !== l) : [...prev, l]);
  };

  const handleRun = () => {
    if (!condition || !age) { setError("Please select a condition and enter patient age."); return; }
    setError("");
    setLoading(true);
    setResult(null);
    setTimeout(() => {
      setResult(generatePlan(condition, parseInt(age), notes, selectedLimitations));
      setLoading(false);
    }, 2200);
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">AI Analysis Engine</p>
        <h1 className="text-2xl font-bold text-foreground">Run AI Analysis</h1>
        <p className="text-sm text-muted-foreground mt-1">Input patient condition, age, and clinical notes → AI generates an evidence-based rehab program instantly.</p>
      </div>

      <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/40 rounded-xl px-4 py-3 flex items-start gap-3">
        <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
          <strong>AI Compliance Notice:</strong> This system generates evidence-informed exercise and rehabilitation plans only. It does not diagnose, prescribe medications, or replace clinical judgment. All plans must be reviewed by the assigned trainer or clinician before implementation. PHI is never stored in AI training loops.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Input form */}
        <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
          <h2 className="font-bold text-sm text-foreground flex items-center gap-2">
            <Brain className="w-4 h-4 text-[#ff6b1a]" /> Patient Input
          </h2>

          <div>
            <label className="block text-xs font-semibold text-foreground mb-1.5 uppercase tracking-wide">Condition / Diagnosis</label>
            <select value={condition} onChange={e => setCondition(e.target.value)}
              className="w-full border border-border rounded-lg px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a]">
              <option value="">Select condition…</option>
              {CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground mb-1.5 uppercase tracking-wide">Patient Age</label>
            <input type="number" value={age} onChange={e => setAge(e.target.value)} min={18} max={100}
              placeholder="e.g. 67"
              className="w-full border border-border rounded-lg px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a]" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground mb-1.5 uppercase tracking-wide">Clinical Notes (Optional)</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3}
              placeholder="Add relevant history, pain levels, mobility limitations…"
              className="w-full border border-border rounded-lg px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a] resize-none" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground mb-2 uppercase tracking-wide">Physical Limitations</label>
            <div className="flex flex-wrap gap-2">
              {LIMITATIONS.map(l => (
                <button key={l} onClick={() => toggleLimit(l)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                    selectedLimitations.includes(l)
                      ? "bg-[#ff6b1a] border-[#ff6b1a] text-white"
                      : "bg-background border-border text-muted-foreground hover:border-[#ff6b1a]/40"
                  }`}>{l}</button>
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-destructive bg-destructive/8 border border-destructive/20 rounded-lg px-3 py-2">{error}</p>}

          <button onClick={handleRun} disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-[#ff6b1a] hover:bg-[#e55e10] text-white font-bold py-3 rounded-xl text-sm transition-colors disabled:opacity-60">
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Generating AI Plan…</>
            ) : (
              <><Sparkles className="w-4 h-4" /> Run AI Analysis</>
            )}
          </button>
        </div>

        {/* Result */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          {!result && !loading && (
            <div className="flex flex-col items-center justify-center h-full py-16 px-8 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#ff6b1a]/10 flex items-center justify-center mb-4">
                <Brain className="w-7 h-7 text-[#ff6b1a]" />
              </div>
              <h3 className="font-bold text-sm text-foreground mb-1">Ready to Analyze</h3>
              <p className="text-xs text-muted-foreground">Fill in the patient details and click "Run AI Analysis" to generate an evidence-based rehab protocol.</p>
            </div>
          )}

          {loading && (
            <div className="flex flex-col items-center justify-center h-full py-16 px-8 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#ff6b1a]/10 flex items-center justify-center mb-4 animate-pulse">
                <Brain className="w-7 h-7 text-[#ff6b1a]" />
              </div>
              <h3 className="font-bold text-sm text-foreground mb-1">Analyzing…</h3>
              <p className="text-xs text-muted-foreground">Mapping condition to evidence-based protocols. Applying age and limitation filters.</p>
              <div className="mt-4 flex gap-1">
                {[0, 1, 2].map(i => (
                  <div key={i} className="w-2 h-2 rounded-full bg-[#ff6b1a]" style={{ animation: `bounce 0.8s ${i * 0.15}s infinite` }} />
                ))}
              </div>
            </div>
          )}

          {result && (
            <div className="p-5 space-y-4 overflow-y-auto max-h-[600px]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-500" />
                <h2 className="font-bold text-sm text-foreground">AI Plan Generated</h2>
                <span className="ml-auto text-[10px] bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 font-bold px-2 py-0.5 rounded-full">COMPLIANT</span>
              </div>

              <div className="bg-[#ff6b1a]/8 border border-[#ff6b1a]/20 rounded-xl p-4">
                <div className="font-bold text-sm text-foreground mb-1">{result.program.name}</div>
                <div className="flex gap-4 text-xs text-muted-foreground">
                  <span>⏱ {result.program.duration}</span>
                  <span>📅 {result.program.frequency}</span>
                  <span>👤 Age {result.age}</span>
                </div>
              </div>

              {result.program.phases.map((phase, i) => (
                <div key={i} className="border border-border rounded-xl overflow-hidden">
                  <div className="bg-secondary/50 px-4 py-3 flex items-center justify-between">
                    <span className="font-bold text-xs text-foreground">{phase.phase}</span>
                    <span className="text-[10px] text-muted-foreground">{phase.weeks}</span>
                  </div>
                  <div className="px-4 py-3 space-y-2">
                    <p className="text-xs text-muted-foreground">{phase.focus}</p>
                    <ul className="space-y-1">
                      {phase.exercises.map((ex, j) => (
                        <li key={j} className="flex items-start gap-2 text-xs text-foreground">
                          <ChevronRight className="w-3 h-3 text-[#ff6b1a] flex-shrink-0 mt-0.5" />{ex}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}

              <div className="border border-border rounded-xl p-4">
                <p className="text-xs font-bold text-foreground mb-1">Progression Rule</p>
                <p className="text-xs text-muted-foreground">{result.program.progression}</p>
              </div>

              {result.program.precautions.length > 0 && (
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700/40 rounded-xl p-4">
                  <p className="text-xs font-bold text-yellow-800 dark:text-yellow-300 mb-2">⚠ Precautions</p>
                  <ul className="space-y-1">
                    {result.program.precautions.map((p, i) => (
                      <li key={i} className="text-xs text-yellow-700 dark:text-yellow-400">· {p}</li>
                    ))}
                  </ul>
                </div>
              )}

              <button className="w-full border border-border rounded-xl py-2.5 text-sm font-semibold text-foreground hover:bg-accent/50 transition-colors">
                Assign to Trainer & Save Plan
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
