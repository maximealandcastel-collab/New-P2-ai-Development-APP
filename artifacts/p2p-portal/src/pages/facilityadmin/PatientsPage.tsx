import { useState, useEffect, useCallback } from "react";
import {
  Users, Search, Plus, Brain, MoreHorizontal, X, Video, ClipboardList,
  Activity, Sparkles, CheckCircle2, AlertCircle, Clock, Play, ChevronDown,
  Filter, Loader2, Stethoscope, RefreshCw, BookOpen, Dumbbell, Heart,
  Zap, FileText, PlusCircle, ChevronRight, ArrowLeft
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

/* ─── Types ─────────────────────────────────────────────────────── */
interface Patient {
  id: number; mrn: string; gym_id: string; name: string; dob: string;
  gender: string; phone: string; email: string; conditions: string[];
  injuries: string[]; referring_physician: string; insurance: string;
  therapist_id: number | null; status: string; notes: string; created_at: string;
}
interface CarePlan {
  id: number; patient_id: number; patient_name?: string; mrn?: string;
  title: string; condition: string; goals: string[];
  exercises: any[]; frequency_per_week: number; duration_weeks: number;
  ai_generated: boolean; status: string; created_at: string;
}
interface PTVideo {
  id: number; title: string; category: string; condition_tags: string[];
  body_part: string; video_url: string; duration_minutes: number;
  difficulty: string; description: string;
}
interface ProgressNote {
  id: number; patient_id: number; therapist_name: string;
  session_date: string; pain_level: number; exercises_completed: string[]; notes: string;
}

/* ─── Constants ─────────────────────────────────────────────────── */
const CONDITIONS = [
  "Post-op Knee Rehab","ACL Recovery","Hip Replacement Rehab","Shoulder Rotator Cuff",
  "Cardiac Recovery","Stroke Rehab","Diabetes Management","Obesity / Weight Loss",
  "Balance & Fall Prevention","Lower Back Pain","Cervical Pain","COPD / Pulmonary Rehab",
  "Osteoporosis","Fibromyalgia","Chronic Fatigue","Parkinson's Disease","Multiple Sclerosis",
  "Sports Injury","Post-Fracture Rehab","Other"
];
const CATEGORIES = [
  { value: "all", label: "All Videos" },
  { value: "post_op", label: "Post-Op Rehab" },
  { value: "chronic_pain", label: "Chronic Pain" },
  { value: "back_pain", label: "Back & Spine" },
  { value: "shoulder", label: "Shoulder" },
  { value: "neurological", label: "Neurological" },
  { value: "cardiac", label: "Cardiac" },
  { value: "chronic_disease", label: "Chronic Disease" },
  { value: "pulmonary", label: "Pulmonary" },
  { value: "neck_pain", label: "Neck Pain" },
];
const DIFFICULTY_COLOR: Record<string, string> = {
  beginner: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  intermediate: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  advanced: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};
const STATUS_COLOR: Record<string, string> = {
  active: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  "at-risk": "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  pending: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  discharged: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400",
};

/* ─── helpers ────────────────────────────────────────────────────── */
async function apiFetch(path: string, opts?: RequestInit) {
  const r = await fetch(`${BASE}${path}`, { headers: { "Content-Type": "application/json" }, ...opts });
  return r.json();
}

/* ══════════════════════════════════════════════════════════════════
   PATIENT INTAKE MODAL
══════════════════════════════════════════════════════════════════ */
function PatientIntakeModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: "", dob: "", gender: "", phone: "", email: "",
    referring_physician: "", insurance: "", notes: ""
  });
  const [selectedConditions, setSelectedConditions] = useState<string[]>([]);
  const [injuries, setInjuries] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const toggleCondition = (c: string) =>
    setSelectedConditions(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]);

  async function submit() {
    if (!form.name) { setError("Patient name is required"); return; }
    setSaving(true); setError("");
    try {
      const r = await apiFetch("/api/rehab/patients", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          conditions: selectedConditions,
          injuries: injuries.split(",").map(s => s.trim()).filter(Boolean),
          gym_id: localStorage.getItem("p2p_gym_id") || "default"
        })
      });
      if (r.error) { setError(r.error); setSaving(false); return; }
      onSaved();
    } catch { setError("Network error — please try again"); setSaving(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-background border border-border rounded-2xl w-full max-w-2xl my-4">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#ff6b1a]/10 flex items-center justify-center">
              <Stethoscope className="w-4 h-4 text-[#ff6b1a]" />
            </div>
            <div>
              <h2 className="font-bold text-lg text-foreground leading-tight">New Patient Intake</h2>
              <p className="text-xs text-muted-foreground">HIPAA-compliant · AES-256 Encrypted</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg border border-border hover:bg-accent/50 flex items-center justify-center transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700/30 rounded-xl px-4 py-2.5 text-sm text-red-700 dark:text-red-400">{error}</div>}

          {/* Personal Info Grid */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Personal Information</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-foreground mb-1.5">Full Name *</label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="James Williams"
                  className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a]" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Date of Birth</label>
                <input type="date" value={form.dob} onChange={e => setForm(f => ({ ...f, dob: e.target.value }))}
                  className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a]" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Gender</label>
                <select value={form.gender} onChange={e => setForm(f => ({ ...f, gender: e.target.value }))}
                  className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a]">
                  <option value="">Select…</option>
                  {["Male","Female","Non-binary","Prefer not to say"].map(g => <option key={g}>{g}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Phone</label>
                <input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                  placeholder="000-964-7791"
                  className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a]" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Email</label>
                <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="redacted-db389a5c944f@example.invalid"
                  className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a]" />
              </div>
            </div>
          </div>

          {/* Clinical Info */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Clinical Information</p>
            <div className="mb-3">
              <label className="block text-xs font-semibold text-foreground mb-2">Conditions / Diagnoses</label>
              <div className="flex flex-wrap gap-2">
                {CONDITIONS.map(c => (
                  <button key={c} type="button" onClick={() => toggleCondition(c)}
                    className={`text-xs px-2.5 py-1 rounded-lg border transition-all ${
                      selectedConditions.includes(c)
                        ? "bg-[#ff6b1a] border-[#ff6b1a] text-white font-semibold"
                        : "border-border text-muted-foreground hover:border-[#ff6b1a]/50 hover:text-foreground"
                    }`}>{c}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Injuries (comma-separated)</label>
              <input value={injuries} onChange={e => setInjuries(e.target.value)}
                placeholder="e.g. torn ACL, rotator cuff tear, L4-L5 disc herniation"
                className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a]" />
            </div>
          </div>

          {/* Admin Info */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Administrative</p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Referring Physician</label>
                <input value={form.referring_physician} onChange={e => setForm(f => ({ ...f, referring_physician: e.target.value }))}
                  placeholder="Dr. Smith, MD"
                  className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a]" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Insurance</label>
                <input value={form.insurance} onChange={e => setForm(f => ({ ...f, insurance: e.target.value }))}
                  placeholder="Blue Cross / Medicare / Self-pay"
                  className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a]" />
              </div>
            </div>
            <div className="mt-4">
              <label className="block text-xs font-semibold text-foreground mb-1.5">Clinical Notes</label>
              <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                rows={3} placeholder="Initial assessment, special considerations, history…"
                className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a] resize-none" />
            </div>
          </div>

          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/30 rounded-xl px-4 py-2.5 text-xs text-amber-700 dark:text-amber-400">
            HIPAA Notice: All patient data is encrypted at rest (AES-256), in transit (TLS 1.3), and logged in the audit trail.
          </div>
        </div>

        <div className="flex gap-3 px-6 pb-6">
          <button onClick={onClose} className="flex-1 border border-border rounded-xl py-2.5 text-sm font-semibold text-foreground hover:bg-accent/50 transition-colors">Cancel</button>
          <button onClick={submit} disabled={saving}
            className="flex-1 bg-[#ff6b1a] hover:bg-[#e55e10] text-white font-bold rounded-xl py-2.5 text-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
            {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Registering…</> : "Register Patient"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   PATIENT DETAIL PANEL
══════════════════════════════════════════════════════════════════ */
function PatientDetailPanel({ patient, onBack, onGeneratePlan }: { patient: Patient; onBack: () => void; onGeneratePlan: (p: Patient) => void }) {
  const [detail, setDetail] = useState<{ care_plans: CarePlan[]; progress_notes: ProgressNote[] } | null>(null);
  const [showNote, setShowNote] = useState(false);
  const [note, setNote] = useState({ pain_level: 5, notes: "", exercises_completed: "" });
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    apiFetch(`/api/rehab/patients/${patient.id}`).then(r => setDetail(r));
  }, [patient.id]);

  async function saveNote() {
    setSavingNote(true);
    await apiFetch("/api/rehab/progress-notes", {
      method: "POST",
      body: JSON.stringify({
        patient_id: patient.id,
        gym_id: localStorage.getItem("p2p_gym_id") || "default",
        pain_level: note.pain_level,
        notes: note.notes,
        exercises_completed: note.exercises_completed.split(",").map(s => s.trim()).filter(Boolean),
        session_date: new Date().toISOString().split("T")[0],
      })
    });
    setSavingNote(false);
    setShowNote(false);
    apiFetch(`/api/rehab/patients/${patient.id}`).then(r => setDetail(r));
  }

  const age = patient.dob ? Math.floor((Date.now() - new Date(patient.dob).getTime()) / (365.25 * 24 * 60 * 60 * 1000)) : null;

  return (
    <div className="space-y-5">
      {/* Back + Header */}
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Patients
        </button>
      </div>

      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#ff6b1a]/10 flex items-center justify-center">
              <span className="text-[#ff6b1a] font-black text-2xl">{patient.name.charAt(0)}</span>
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">{patient.name}</h2>
              <p className="text-sm text-muted-foreground">{patient.mrn}{age ? ` · Age ${age}` : ""}{patient.gender ? ` · ${patient.gender}` : ""}</p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {patient.conditions.map(c => (
                  <span key={c} className="text-[11px] px-2 py-0.5 rounded-full bg-[#ff6b1a]/10 text-[#ff6b1a] font-semibold">{c}</span>
                ))}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => onGeneratePlan(patient)}
              className="flex items-center gap-1.5 bg-[#ff6b1a]/10 hover:bg-[#ff6b1a]/20 text-[#ff6b1a] font-semibold text-sm px-3 py-2 rounded-xl transition-colors">
              <Sparkles className="w-4 h-4" /> AI Care Plan
            </button>
            <button onClick={() => setShowNote(true)}
              className="flex items-center gap-1.5 bg-[#ff6b1a] hover:bg-[#e55e10] text-white font-semibold text-sm px-3 py-2 rounded-xl transition-colors">
              <PlusCircle className="w-4 h-4" /> Log Session
            </button>
          </div>
        </div>

        {/* Info Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5 pt-5 border-t border-border">
          {[
            { label: "Phone", val: patient.phone || "—" },
            { label: "Email", val: patient.email || "—" },
            { label: "Referring MD", val: patient.referring_physician || "—" },
            { label: "Insurance", val: patient.insurance || "—" },
          ].map(i => (
            <div key={i.label}>
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-0.5">{i.label}</div>
              <div className="text-sm text-foreground truncate">{i.val}</div>
            </div>
          ))}
        </div>

        {patient.injuries.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2">Injuries</div>
            <div className="flex flex-wrap gap-1.5">
              {patient.injuries.map(inj => (
                <span key={inj} className="text-xs px-2 py-0.5 rounded-lg border border-border text-muted-foreground">{inj}</span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Care Plans */}
      <div className="bg-card border border-border rounded-2xl p-5">
        <h3 className="font-bold text-sm text-foreground mb-4 flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-[#ff6b1a]" /> Care Plans
          {detail && <span className="text-xs text-muted-foreground font-normal ml-1">({detail.care_plans.length})</span>}
        </h3>
        {!detail ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-4"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>
        ) : detail.care_plans.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <ClipboardList className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No care plans yet.</p>
            <button onClick={() => onGeneratePlan(patient)}
              className="mt-3 text-sm text-[#ff6b1a] hover:underline font-semibold flex items-center gap-1 mx-auto">
              <Sparkles className="w-3.5 h-3.5" /> Generate AI Care Plan
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {detail.care_plans.map(plan => (
              <div key={plan.id} className="border border-border rounded-xl p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-foreground">{plan.title}</span>
                      {plan.ai_generated && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#ff6b1a]/10 text-[#ff6b1a] dark:bg-[#ff6b1a]/10 dark:text-[#ff6b1a] font-bold flex items-center gap-0.5">
                          <Sparkles className="w-2.5 h-2.5" /> AI
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{plan.condition} · {plan.frequency_per_week}×/wk · {plan.duration_weeks} weeks</p>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${plan.status === "active" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"}`}>{plan.status}</span>
                </div>
                {plan.goals.length > 0 && (
                  <div className="mt-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">Goals</p>
                    <div className="space-y-1">
                      {plan.goals.map((g, i) => (
                        <div key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                          <CheckCircle2 className="w-3 h-3 text-green-500 mt-0.5 flex-shrink-0" /> {g}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {Array.isArray(plan.exercises) && plan.exercises.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-border">
                    {plan.exercises.map((phase: any, pi: number) => (
                      <div key={pi} className="mb-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#ff6b1a] mb-1">{phase.week_range} — {phase.phase}</p>
                        {(phase.exercises || []).map((ex: any, ei: number) => (
                          <div key={ei} className="flex items-start gap-2 text-xs text-muted-foreground py-0.5">
                            <Dumbbell className="w-3 h-3 mt-0.5 flex-shrink-0 text-muted-foreground/60" />
                            <span><span className="text-foreground font-medium">{ex.name}</span> — {ex.sets}×{ex.reps} {ex.notes ? `· ${ex.notes}` : ""}</span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Progress Notes */}
      <div className="bg-card border border-border rounded-2xl p-5">
        <h3 className="font-bold text-sm text-foreground mb-4 flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#ff6b1a]" /> Session History
        </h3>
        {!detail ? null : detail.progress_notes.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No sessions logged yet.</p>
        ) : (
          <div className="space-y-3">
            {detail.progress_notes.map(n => (
              <div key={n.id} className="border border-border rounded-xl p-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-foreground">{new Date(n.session_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-muted-foreground">Pain:</span>
                    <span className={`text-xs font-bold ${n.pain_level <= 3 ? "text-green-600" : n.pain_level <= 6 ? "text-yellow-600" : "text-red-600"}`}>{n.pain_level}/10</span>
                  </div>
                </div>
                {n.exercises_completed.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-1">
                    {n.exercises_completed.map(e => <span key={e} className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">{e}</span>)}
                  </div>
                )}
                {n.notes && <p className="text-xs text-muted-foreground">{n.notes}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Log Session Modal */}
      {showNote && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-background border border-border rounded-2xl w-full max-w-md p-6">
            <h3 className="font-bold text-lg text-foreground mb-4">Log Session — {patient.name}</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Pain Level (0–10)</label>
                <div className="flex items-center gap-3">
                  <input type="range" min={0} max={10} value={note.pain_level} onChange={e => setNote(n => ({ ...n, pain_level: +e.target.value }))} className="flex-1" />
                  <span className={`w-8 text-center font-bold text-sm ${note.pain_level <= 3 ? "text-green-600" : note.pain_level <= 6 ? "text-yellow-600" : "text-red-600"}`}>{note.pain_level}</span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Exercises Completed (comma-separated)</label>
                <input value={note.exercises_completed} onChange={e => setNote(n => ({ ...n, exercises_completed: e.target.value }))}
                  placeholder="Quad sets, Hip bridges, Gait training"
                  className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a]" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Clinical Notes</label>
                <textarea value={note.notes} onChange={e => setNote(n => ({ ...n, notes: e.target.value }))}
                  rows={3} placeholder="Patient progress, observations, next steps…"
                  className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a] resize-none" />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setShowNote(false)} className="flex-1 border border-border rounded-xl py-2.5 text-sm font-semibold text-foreground hover:bg-accent/50 transition-colors">Cancel</button>
              <button onClick={saveNote} disabled={savingNote}
                className="flex-1 bg-[#ff6b1a] hover:bg-[#e55e10] text-white font-bold rounded-xl py-2.5 text-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
                {savingNote ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Save Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   AI CARE PLAN GENERATOR
══════════════════════════════════════════════════════════════════ */
function AIGeneratorPanel({ patients }: { patients: Patient[] }) {
  const [selectedId, setSelectedId] = useState("");
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<CarePlan | null>(null);
  const [error, setError] = useState("");

  async function generate() {
    if (!selectedId) { setError("Select a patient first"); return; }
    setGenerating(true); setResult(null); setError("");
    try {
      const r = await apiFetch("/api/rehab/care-plans/generate", {
        method: "POST",
        body: JSON.stringify({ patient_id: selectedId, gym_id: localStorage.getItem("p2p_gym_id") || "default" })
      });
      if (r.error) { setError(r.error); setGenerating(false); return; }
      setResult(r.care_plan);
    } catch { setError("Network error — try again"); }
    setGenerating(false);
  }

  const selected = patients.find(p => p.id === +selectedId);

  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-br from-[#ff6b1a]/10 via-[#ff6b1a]/5 to-transparent border border-[#ff6b1a]/20 rounded-2xl p-5">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-9 h-9 rounded-xl bg-[#ff6b1a]/15 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-[#ff6b1a]" />
          </div>
          <div>
            <h3 className="font-bold text-foreground">AI Care Plan Generator</h3>
            <p className="text-xs text-muted-foreground">Claude analyzes patient data and generates a structured 8-week PT protocol</p>
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-foreground mb-2">Select Patient</label>
          <select value={selectedId} onChange={e => { setSelectedId(e.target.value); setResult(null); setError(""); }}
            className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a]">
            <option value="">Choose a patient…</option>
            {patients.map(p => (
              <option key={p.id} value={p.id}>{p.name} — {p.mrn} {p.conditions.length ? `(${p.conditions[0]})` : ""}</option>
            ))}
          </select>
        </div>

        {selected && (
          <div className="bg-secondary/40 border border-border rounded-xl p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2">Patient Summary</p>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-muted-foreground text-xs">Name: </span><span className="font-medium">{selected.name}</span></div>
              <div><span className="text-muted-foreground text-xs">MRN: </span><span className="font-medium">{selected.mrn}</span></div>
              <div className="col-span-2"><span className="text-muted-foreground text-xs">Conditions: </span>
                <span className="font-medium">{selected.conditions.join(", ") || "None listed"}</span></div>
              <div className="col-span-2"><span className="text-muted-foreground text-xs">Injuries: </span>
                <span className="font-medium">{selected.injuries.join(", ") || "None listed"}</span></div>
            </div>
          </div>
        )}

        {error && <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700/30 rounded-xl px-4 py-2.5 text-sm text-red-700 dark:text-red-400">{error}</div>}

        <button onClick={generate} disabled={generating || !selectedId}
          className="w-full bg-gradient-to-r from-[#ff6b1a] to-[#e55e10] hover:from-[#e55e10] hover:to-[#d45000] text-white font-bold rounded-xl py-3 text-sm transition-all disabled:opacity-50 flex items-center justify-center gap-2">
          {generating ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating care plan…</> : <><Sparkles className="w-4 h-4" /> Generate AI Care Plan</>}
        </button>

        {generating && (
          <div className="bg-[#ff6b1a]/5 dark:bg-[#ff6b1a]/10 border border-[#ff6b1a]/20 rounded-xl p-4 text-sm text-[#ff6b1a] flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
            Claude is analyzing patient history and generating a personalized 8-week PT protocol…
          </div>
        )}
      </div>

      {result && (
        <div className="bg-card border border-[#ff6b1a]/30 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 mb-1">
            <CheckCircle2 className="w-5 h-5 text-green-500" />
            <h3 className="font-bold text-foreground">{result.title}</h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#ff6b1a]/10 text-[#ff6b1a] dark:bg-[#ff6b1a]/10 dark:text-[#ff6b1a] font-bold flex items-center gap-0.5">
              <Sparkles className="w-2.5 h-2.5" /> AI Generated · Saved
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{result.condition} · {result.frequency_per_week}×/week · {result.duration_weeks} weeks</p>

          {result.goals.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2">Treatment Goals</p>
              <div className="space-y-1.5">
                {result.goals.map((g, i) => (
                  <div key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="w-3.5 h-3.5 text-green-500 mt-0.5 flex-shrink-0" /> {g}
                  </div>
                ))}
              </div>
            </div>
          )}

          {Array.isArray(result.exercises) && result.exercises.length > 0 && (
            <div className="space-y-3">
              {result.exercises.map((phase: any, pi: number) => (
                <div key={pi} className="bg-secondary/30 border border-border rounded-xl p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#ff6b1a] mb-2">{phase.week_range} — {phase.phase}</p>
                  <div className="space-y-2">
                    {(phase.exercises || []).map((ex: any, ei: number) => (
                      <div key={ei} className="flex items-start gap-2 text-xs">
                        <Dumbbell className="w-3.5 h-3.5 mt-0.5 text-muted-foreground flex-shrink-0" />
                        <span>
                          <span className="font-semibold text-foreground">{ex.name}</span>
                          <span className="text-muted-foreground"> — {ex.sets} sets × {ex.reps}</span>
                          {ex.notes && <span className="text-muted-foreground/70"> · {ex.notes}</span>}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   PT VIDEO LIBRARY
══════════════════════════════════════════════════════════════════ */
function PTLibraryPanel() {
  const [videos, setVideos] = useState<PTVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [difficulty, setDifficulty] = useState("");
  const [playing, setPlaying] = useState<PTVideo | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.append("search", search);
    if (category !== "all") params.append("category", category);
    if (difficulty) params.append("difficulty", difficulty);
    const r = await apiFetch(`/api/rehab/videos?${params}`);
    setVideos(r.videos || []);
    setLoading(false);
  }, [search, category, difficulty]);

  useEffect(() => { load(); }, [load]);

  const grouped = videos.reduce((acc, v) => {
    const cat = CATEGORIES.find(c => c.value === v.category)?.label || v.category;
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(v);
    return acc;
  }, {} as Record<string, PTVideo[]>);

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} type="text"
            placeholder="Search videos…"
            className="w-full pl-9 pr-4 py-2 border border-border rounded-xl bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a]" />
        </div>
        <select value={difficulty} onChange={e => setDifficulty(e.target.value)}
          className="border border-border rounded-xl px-3 py-2 bg-background text-sm text-foreground focus:outline-none">
          <option value="">All Levels</option>
          {["beginner","intermediate","advanced"].map(d => <option key={d} value={d}>{d.charAt(0).toUpperCase()+d.slice(1)}</option>)}
        </select>
      </div>

      {/* Category Tabs */}
      <div className="flex gap-2 flex-wrap">
        {CATEGORIES.map(c => (
          <button key={c.value} onClick={() => setCategory(c.value)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${category === c.value ? "bg-[#ff6b1a] border-[#ff6b1a] text-white" : "bg-card border-border text-muted-foreground hover:text-foreground"}`}>
            {c.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-8 justify-center"><Loader2 className="w-4 h-4 animate-spin" /> Loading library…</div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([cat, vids]) => (
            <div key={cat}>
              <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-2">
                <Video className="w-3.5 h-3.5" /> {cat}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {vids.map(v => (
                  <div key={v.id} className="bg-card border border-border rounded-2xl overflow-hidden hover:border-[#ff6b1a]/40 transition-all group">
                    {/* Thumbnail */}
                    <div className="aspect-video bg-gradient-to-br from-[#ff6b1a]/10 to-[#ff6b1a]/10 flex items-center justify-center relative">
                      <Play className="w-10 h-10 text-[#ff6b1a]/60 group-hover:text-[#ff6b1a] group-hover:scale-110 transition-all" />
                      <button onClick={() => setPlaying(v)}
                        className="absolute inset-0 w-full h-full opacity-0 group-hover:opacity-100 bg-black/20 flex items-center justify-center transition-all">
                        <span className="bg-[#ff6b1a] text-white text-xs font-bold px-3 py-1.5 rounded-xl">Watch Now</span>
                      </button>
                    </div>
                    {/* Info */}
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <h4 className="font-semibold text-sm text-foreground leading-tight">{v.title}</h4>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${DIFFICULTY_COLOR[v.difficulty] || ""}`}>{v.difficulty}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{v.description}</p>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] text-muted-foreground flex items-center gap-0.5"><Clock className="w-3 h-3" /> {v.duration_minutes} min</span>
                        <span className="text-[10px] text-muted-foreground">{v.body_part}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {videos.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <Video className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No videos match your filters.</p>
            </div>
          )}
        </div>
      )}

      {/* Video Player Modal */}
      {playing && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-background border border-border rounded-2xl w-full max-w-3xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <div>
                <h3 className="font-bold text-foreground">{playing.title}</h3>
                <p className="text-xs text-muted-foreground">{playing.body_part} · {playing.duration_minutes} min · {playing.difficulty}</p>
              </div>
              <button onClick={() => setPlaying(null)} className="w-8 h-8 rounded-lg border border-border hover:bg-accent/50 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-video bg-black">
              <iframe src={playing.video_url} className="w-full h-full" allowFullScreen title={playing.title} />
            </div>
            <div className="p-4">
              <p className="text-sm text-muted-foreground">{playing.description}</p>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {playing.condition_tags.map(t => (
                  <span key={t} className="text-[10px] px-2 py-0.5 rounded-full bg-[#ff6b1a]/10 text-[#ff6b1a] font-semibold">{t}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   MAIN PATIENTS PAGE
══════════════════════════════════════════════════════════════════ */
export default function PatientsPage({ defaultTab }: { defaultTab?: "patients" | "care-plans" | "pt-library" | "ai-generator" }) {
  const [tab, setTab] = useState<"patients" | "care-plans" | "pt-library" | "ai-generator">(defaultTab || "patients");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [conditionFilter, setConditionFilter] = useState("");
  const [showIntake, setShowIntake] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [aiTarget, setAiTarget] = useState<Patient | null>(null);
  const gymId = localStorage.getItem("p2p_gym_id") || "default";

  const loadPatients = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ gym_id: gymId });
    if (search) params.append("search", search);
    if (statusFilter !== "all") params.append("status", statusFilter);
    if (conditionFilter) params.append("condition", conditionFilter);
    const [pRes, sRes] = await Promise.all([
      apiFetch(`/api/rehab/patients?${params}`),
      apiFetch(`/api/rehab/stats?gym_id=${gymId}`),
    ]);
    setPatients(pRes.patients || []);
    setTotal(pRes.total || 0);
    setStats(sRes);
    setLoading(false);
  }, [gymId, search, statusFilter, conditionFilter]);

  useEffect(() => { loadPatients(); }, [loadPatients]);

  function handleGeneratePlan(p: Patient) {
    setAiTarget(p);
    setSelectedPatient(null);
    setTab("ai-generator");
  }

  const TABS = [
    { id: "patients", label: "Patients", icon: <Users className="w-4 h-4" /> },
    { id: "care-plans", label: "Care Plans", icon: <ClipboardList className="w-4 h-4" /> },
    { id: "pt-library", label: "Digital PT Library", icon: <Video className="w-4 h-4" /> },
    { id: "ai-generator", label: "AI Generator", icon: <Sparkles className="w-4 h-4" /> },
  ] as const;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Rehab Management</p>
          <h1 className="text-2xl font-bold text-foreground">Patient Portal</h1>
        </div>
        <button onClick={() => setShowIntake(true)}
          className="flex items-center gap-2 bg-[#ff6b1a] hover:bg-[#e55e10] text-white font-bold text-sm px-4 py-2.5 rounded-xl transition-colors">
          <Plus className="w-4 h-4" /> New Patient Intake
        </button>
      </div>

      {/* KPI Bar */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: "Total Patients", val: stats.total_patients, icon: <Users className="w-4 h-4" />, color: "text-blue-500" },
            { label: "Active", val: stats.active_patients, icon: <CheckCircle2 className="w-4 h-4" />, color: "text-green-500" },
            { label: "At Risk", val: stats.at_risk_patients, icon: <AlertCircle className="w-4 h-4" />, color: "text-red-500" },
            { label: "Care Plans", val: stats.total_care_plans, icon: <ClipboardList className="w-4 h-4" />, color: "text-[#ff6b1a]" },
            { label: "Sessions Today", val: stats.sessions_today, icon: <Activity className="w-4 h-4" />, color: "text-[#ff6b1a]" },
          ].map(k => (
            <div key={k.label} className="bg-card border border-border rounded-2xl px-4 py-3">
              <div className={`flex items-center gap-1.5 ${k.color} mb-1`}>{k.icon}<span className="text-[10px] font-bold uppercase tracking-wider">{k.label}</span></div>
              <div className="text-2xl font-black text-foreground">{k.val}</div>
            </div>
          ))}
        </div>
      )}

      {/* Tab Bar */}
      <div className="flex gap-1 bg-secondary/40 rounded-2xl p-1 w-fit flex-wrap">
        {TABS.map(t => (
          <button key={t.id} onClick={() => { setTab(t.id as any); setSelectedPatient(null); setAiTarget(null); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === t.id ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* ── PATIENTS TAB ── */}
      {tab === "patients" && !selectedPatient && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input value={search} onChange={e => setSearch(e.target.value)} type="text"
                placeholder="Name, MRN, or condition…"
                className="w-full pl-9 pr-4 py-2 border border-border rounded-xl bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a]" />
            </div>
            <div className="flex gap-1.5 flex-wrap">
              {["all","active","at-risk","pending","discharged"].map(s => (
                <button key={s} onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${statusFilter === s ? "bg-[#ff6b1a] border-[#ff6b1a] text-white" : "bg-card border-border text-muted-foreground hover:text-foreground"}`}>
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </button>
              ))}
            </div>
            <select value={conditionFilter} onChange={e => setConditionFilter(e.target.value)}
              className="border border-border rounded-xl px-3 py-2 bg-background text-sm text-foreground focus:outline-none">
              <option value="">All Conditions</option>
              {CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Patient Table */}
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="px-5 py-3 border-b border-border bg-secondary/30">
              <div className="grid grid-cols-12 gap-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <div className="col-span-3">Patient</div>
                <div className="col-span-3">Conditions</div>
                <div className="col-span-2">Injuries</div>
                <div className="col-span-2 text-center">Status</div>
                <div className="col-span-1 text-center">Enrolled</div>
                <div className="col-span-1" />
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading patients…
              </div>
            ) : patients.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm font-medium">No patients yet.</p>
                <button onClick={() => setShowIntake(true)}
                  className="mt-3 text-sm text-[#ff6b1a] hover:underline font-semibold flex items-center gap-1 mx-auto">
                  <Plus className="w-3.5 h-3.5" /> Register first patient
                </button>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {patients.map(p => (
                  <div key={p.id} className="grid grid-cols-12 gap-4 px-5 py-4 items-center hover:bg-accent/20 transition-colors cursor-pointer"
                    onClick={() => setSelectedPatient(p)}>
                    <div className="col-span-3 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-[#ff6b1a]/10 flex items-center justify-center flex-shrink-0">
                        <span className="text-[#ff6b1a] font-bold text-xs">{p.name.charAt(0)}</span>
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-foreground truncate">{p.name}</div>
                        <div className="text-[10px] text-muted-foreground">{p.mrn}{p.dob ? ` · ${Math.floor((Date.now() - new Date(p.dob).getTime()) / (365.25 * 24 * 60 * 60 * 1000))}y` : ""}</div>
                      </div>
                    </div>
                    <div className="col-span-3">
                      <div className="flex flex-wrap gap-1">
                        {p.conditions.slice(0, 2).map(c => (
                          <span key={c} className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#ff6b1a]/10 text-[#ff6b1a] font-semibold">{c}</span>
                        ))}
                        {p.conditions.length > 2 && <span className="text-[10px] text-muted-foreground">+{p.conditions.length - 2}</span>}
                        {p.conditions.length === 0 && <span className="text-[10px] text-muted-foreground">None listed</span>}
                      </div>
                    </div>
                    <div className="col-span-2 text-xs text-muted-foreground truncate">
                      {p.injuries.slice(0, 1).join("") || "—"}
                      {p.injuries.length > 1 && <span className="text-[10px] ml-1">+{p.injuries.length - 1}</span>}
                    </div>
                    <div className="col-span-2 text-center">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_COLOR[p.status] || ""}`}>{p.status}</span>
                    </div>
                    <div className="col-span-1 text-center text-[10px] text-muted-foreground">
                      {new Date(p.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </div>
                    <div className="col-span-1 flex items-center justify-end gap-1">
                      <button onClick={e => { e.stopPropagation(); handleGeneratePlan(p); }}
                        className="w-7 h-7 rounded-lg border border-border hover:bg-accent/50 flex items-center justify-center transition-colors" title="AI Care Plan">
                        <Sparkles className="w-3.5 h-3.5 text-[#ff6b1a]" />
                      </button>
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="px-5 py-3 border-t border-border bg-secondary/20">
              <span className="text-xs text-muted-foreground">{total} patient{total !== 1 ? "s" : ""} total</span>
            </div>
          </div>
        </div>
      )}

      {tab === "patients" && selectedPatient && (
        <PatientDetailPanel
          patient={selectedPatient}
          onBack={() => setSelectedPatient(null)}
          onGeneratePlan={handleGeneratePlan}
        />
      )}

      {/* ── CARE PLANS TAB ── */}
      {tab === "care-plans" && <CarePlansTab gymId={gymId} patients={patients} onGeneratePlan={handleGeneratePlan} />}

      {/* ── PT LIBRARY TAB ── */}
      {tab === "pt-library" && <PTLibraryPanel />}

      {/* ── AI GENERATOR TAB ── */}
      {tab === "ai-generator" && (
        <AIGeneratorPanel patients={patients} />
      )}

      {/* Patient Intake Modal */}
      {showIntake && (
        <PatientIntakeModal
          onClose={() => setShowIntake(false)}
          onSaved={() => { setShowIntake(false); loadPatients(); }}
        />
      )}
    </div>
  );
}

/* ─── Care Plans Tab ────────────────────────────────────────────── */
function CarePlansTab({ gymId, patients, onGeneratePlan }: { gymId: string; patients: Patient[]; onGeneratePlan: (p: Patient) => void }) {
  const [plans, setPlans] = useState<CarePlan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch(`/api/rehab/care-plans?gym_id=${gymId}`).then(r => {
      setPlans(r.care_plans || []);
      setLoading(false);
    });
  }, [gymId]);

  if (loading) return <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Loading care plans…</div>;

  if (plans.length === 0) return (
    <div className="text-center py-16 text-muted-foreground">
      <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-30" />
      <p className="font-medium text-sm mb-1">No care plans yet</p>
      <p className="text-xs">Generate AI care plans from patient profiles or add patients first.</p>
    </div>
  );

  return (
    <div className="space-y-4">
      {plans.map(plan => (
        <div key={plan.id} className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-bold text-foreground">{plan.title}</span>
                {plan.ai_generated && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#ff6b1a]/10 text-[#ff6b1a] dark:bg-[#ff6b1a]/10 dark:text-[#ff6b1a] font-bold flex items-center gap-0.5">
                    <Sparkles className="w-2.5 h-2.5" /> AI
                  </span>
                )}
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${plan.status === "active" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"}`}>{plan.status}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Patient: <span className="text-foreground font-medium">{plan.patient_name}</span> ({plan.mrn}) · {plan.condition} · {plan.frequency_per_week}×/wk · {plan.duration_weeks} weeks
              </p>
            </div>
            <span className="text-[10px] text-muted-foreground whitespace-nowrap">{new Date(plan.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
          </div>
          {plan.goals.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {plan.goals.map((g, i) => (
                <span key={i} className="text-[10px] px-2 py-0.5 rounded-lg border border-border text-muted-foreground flex items-center gap-1">
                  <CheckCircle2 className="w-2.5 h-2.5 text-green-500" /> {g}
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
