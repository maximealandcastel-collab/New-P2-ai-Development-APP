import { useState } from "react";
import { useGym, Trainer, GymBranding, GymData } from "@/context/GymContext";
import { useAuth } from "@/context/AuthContext";
import {
  Dumbbell, UserPlus, Sparkles, ChevronRight, ChevronLeft, Plus, Trash2,
  Check, RefreshCw, Crown, Video, Bot, Stethoscope, Users, Building2,
  Zap, BarChart3, Calendar, Shield, ArrowRight, Star, Lock, Key, CheckCircle2
} from "lucide-react";

const API_BASE = "/api";
const BASE = import.meta.env.BASE_URL;

/* ─── STEP 1 — Facility Profile ──────────────────────────────────── */
function Step1({
  gymName, setGymName, managerName, setManagerName, managerEmail, setManagerEmail,
  accountType, setAccountType, facilitySize, setFacilitySize, onNext
}: {
  gymName: string; setGymName: (v: string) => void;
  managerName: string; setManagerName: (v: string) => void;
  managerEmail: string; setManagerEmail: (v: string) => void;
  accountType: string; setAccountType: (v: string) => void;
  facilitySize: string; setFacilitySize: (v: string) => void;
  onNext: () => void;
}) {
  const isMedical = accountType === "MEDICAL_REHAB_MODE";
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-black text-foreground mb-1">Set up your facility</h2>
        <p className="text-sm text-muted-foreground">This is how your business appears across the platform.</p>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">Facility Type</label>
        <div className="grid grid-cols-2 gap-3">
          {[
            { key: "FITNESS_MODE", icon: <Dumbbell className="w-5 h-5" />, title: "Fitness", desc: "Gym, studio, CrossFit, personal training" },
            { key: "MEDICAL_REHAB_MODE", icon: <Stethoscope className="w-5 h-5" />, title: "Medical / Rehab", desc: "PT clinic, rehab center, health system" },
          ].map(opt => (
            <button key={opt.key} onClick={() => setAccountType(opt.key)}
              className={`p-4 rounded-xl border-2 text-left transition-all ${accountType === opt.key ? "border-[#ff6b1a] bg-[#ff6b1a]/10" : "border-border bg-background hover:border-[#ff6b1a]/40"}`}>
              <div className={`mb-2 ${accountType === opt.key ? "text-[#ff6b1a]" : "text-muted-foreground"}`}>{opt.icon}</div>
              <div className="font-bold text-sm text-foreground">{opt.title}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{opt.desc}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1.5">
            {isMedical ? "Facility Name" : "Gym / Studio Name"}
          </label>
          <input value={gymName} onChange={e => setGymName(e.target.value)} type="text"
            placeholder={isMedical ? "e.g. Summit Rehab & Sports Medicine" : "e.g. Iron Forge Performance"}
            className="w-full h-[58px] border border-gray-200 rounded-xl px-4 bg-white text-[15px] font-medium text-gray-900 placeholder:text-gray-400 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/[0.12] focus:border-[#ff6b1a] transition-all duration-200" />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">
            {isMedical ? "Patient Volume" : "Facility Size"}
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(isMedical
              ? [
                  { key: "small", label: "Small", sub: "Under 50 patients" },
                  { key: "medium", label: "Medium", sub: "50 – 200 patients" },
                  { key: "large", label: "Large", sub: "200 – 500 patients" },
                  { key: "enterprise", label: "Enterprise", sub: "500+ patients" },
                ]
              : [
                  { key: "small", label: "Small", sub: "Under 50 members" },
                  { key: "medium", label: "Medium", sub: "50 – 200 members" },
                  { key: "large", label: "Large", sub: "200 – 500 members" },
                  { key: "enterprise", label: "Enterprise", sub: "500+ members" },
                ]
            ).map(s => (
              <button key={s.key} onClick={() => setFacilitySize(s.key)}
                className={`p-3 rounded-xl border text-left transition-all ${facilitySize === s.key ? "border-[#ff6b1a] bg-[#ff6b1a]/10" : "border-border bg-background hover:border-[#ff6b1a]/40"}`}>
                <div className={`text-xs font-bold ${facilitySize === s.key ? "text-[#ff6b1a]" : "text-foreground"}`}>{s.label}</div>
                <div className="text-[10px] text-muted-foreground">{s.sub}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1.5">
              {isMedical ? "Director Name" : "Manager Name"}
            </label>
            <input value={managerName} onChange={e => setManagerName(e.target.value)} type="text"
              placeholder="Full name"
              className="w-full h-[58px] border border-gray-200 rounded-xl px-4 bg-white text-[15px] font-medium text-gray-900 placeholder:text-gray-400 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/[0.12] focus:border-[#ff6b1a] transition-all duration-200" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1.5">Work Email</label>
            <input value={managerEmail} onChange={e => setManagerEmail(e.target.value)} type="email"
              placeholder="redacted-b7fa593764f8@example.invalid"
              className="w-full h-[58px] border border-gray-200 rounded-xl px-4 bg-white text-[15px] font-medium text-gray-900 placeholder:text-gray-400 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/[0.12] focus:border-[#ff6b1a] transition-all duration-200" />
          </div>
        </div>
      </div>

      <button onClick={onNext}
        disabled={!gymName.trim() || !managerName.trim() || !managerEmail.trim() || !facilitySize}
        className="w-full bg-[#ff6b1a] hover:bg-[#e55e10] disabled:opacity-40 text-white font-bold py-3.5 rounded-xl text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#ff6b1a]/20">
        Continue <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

/* ─── STEP 2 — Staff / Trainers ──────────────────────────────────── */
function Step2({
  trainers, setTrainers, accountType, onNext, onBack
}: {
  trainers: Trainer[]; setTrainers: (t: Trainer[]) => void;
  accountType: string; onNext: () => void; onBack: () => void;
}) {
  const isMedical = accountType === "MEDICAL_REHAB_MODE";
  const addTrainer = () => {
    if (trainers.length >= 8) return;
    setTrainers([...trainers, { id: crypto.randomUUID(), name: "", email: "", username: "" }]);
  };
  const updateTrainer = (id: string, field: keyof Trainer, value: string) =>
    setTrainers(trainers.map(t => t.id === id ? { ...t, [field]: value } : t));
  const removeTrainer = (id: string) => setTrainers(trainers.filter(t => t.id !== id));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-black text-foreground mb-1">
          {isMedical ? "Add your clinical staff" : "Add your trainers"}
        </h2>
        <p className="text-sm text-muted-foreground">
          Each {isMedical ? "practitioner" : "trainer"} gets their own secure login. Up to 8 staff members.
        </p>
      </div>

      <div className="space-y-4 max-h-[340px] overflow-y-auto pr-1">
        {trainers.length === 0 && (
          <div className="text-center py-10 text-muted-foreground text-sm border border-dashed border-border rounded-xl">
            No staff added yet. Click below to add {isMedical ? "a practitioner" : "a trainer"}.
          </div>
        )}
        {trainers.map((trainer, idx) => (
          <div key={trainer.id} className="border border-border rounded-2xl p-4 space-y-3 bg-card">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                {isMedical ? "Practitioner" : "Trainer"} {idx + 1}
              </span>
              <button onClick={() => removeTrainer(trainer.id)}
                className="w-7 h-7 rounded-lg hover:bg-destructive/10 flex items-center justify-center text-muted-foreground hover:text-destructive transition-colors">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { field: "name" as keyof Trainer, label: "Full Name", placeholder: "Full name", type: "text" },
                { field: "email" as keyof Trainer, label: "Email", placeholder: "redacted-198eece1e683@example.invalid", type: "email" },
                { field: "username" as keyof Trainer, label: "Username", placeholder: "login username", type: "text" },
              ].map(f => (
                <div key={f.field}>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">{f.label}</label>
                  <input value={trainer[f.field]} onChange={e => updateTrainer(trainer.id, f.field, e.target.value)}
                    placeholder={f.placeholder} type={f.type}
                    className="w-full border border-border rounded-lg px-3 py-2 bg-background text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a] transition-all placeholder:text-muted-foreground/40" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {trainers.length < 8 && (
        <button onClick={addTrainer}
          className="w-full border border-dashed border-[#ff6b1a]/40 hover:border-[#ff6b1a] text-[#ff6b1a] rounded-xl py-3 text-sm font-bold flex items-center justify-center gap-2 transition-all hover:bg-[#ff6b1a]/5">
          <Plus className="w-4 h-4" /> Add {isMedical ? "Practitioner" : "Trainer"}
        </button>
      )}

      <div className="flex gap-3">
        <button onClick={onBack}
          className="flex items-center gap-1.5 px-4 py-3 rounded-xl border border-border text-sm font-bold text-muted-foreground hover:text-foreground hover:bg-accent transition-all">
          <ChevronLeft className="w-4 h-4" /> Back
        </button>
        <button onClick={onNext}
          className="flex-1 bg-[#ff6b1a] hover:bg-[#e55e10] text-white font-bold py-3 rounded-xl text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#ff6b1a]/20">
          Continue <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

/* ─── STEP 3A — Fitness Delivery Mode ────────────────────────────── */
function Step3Fitness({
  deliveryMode, setDeliveryMode, onNext, onBack
}: {
  deliveryMode: string; setDeliveryMode: (v: string) => void; onNext: () => void; onBack: () => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-black text-foreground mb-1">How do you deliver training?</h2>
        <p className="text-sm text-muted-foreground">This shapes how your AI coach operates and how programs are delivered to clients.</p>
      </div>

      <div className="space-y-3">
        {[
          {
            key: "LIVE_VIDEO",
            icon: <Video className="w-6 h-6" />,
            title: "Live Video Sessions",
            desc: "Real trainers coach clients via live video. AI assists with real-time feedback, form analysis, and programming between sessions.",
            tags: ["Real-time coaching", "Form analysis", "Video scheduling"],
          },
          {
            key: "DIGITAL_AI",
            icon: <Bot className="w-6 h-6" />,
            title: "Digital AI Creation",
            desc: "AI generates fully personalized programs. Clients train on their own schedule using their app. Trainers review and adjust remotely.",
            tags: ["AI-generated programs", "Async coaching", "Scalable delivery"],
          },
          {
            key: "HYBRID",
            icon: <Zap className="w-6 h-6" />,
            title: "Hybrid (Both)",
            desc: "Some clients get live video coaching, others train digitally. The platform manages both workflows from one dashboard.",
            tags: ["Maximum flexibility", "Mixed client base", "Unified dashboard"],
          },
        ].map(opt => (
          <button key={opt.key} onClick={() => setDeliveryMode(opt.key)}
            className={`w-full p-4 rounded-2xl border-2 text-left transition-all ${deliveryMode === opt.key ? "border-[#ff6b1a] bg-[#ff6b1a]/8" : "border-border bg-background hover:border-[#ff6b1a]/40"}`}>
            <div className="flex items-start gap-4">
              <div className={`mt-0.5 flex-shrink-0 ${deliveryMode === opt.key ? "text-[#ff6b1a]" : "text-muted-foreground"}`}>{opt.icon}</div>
              <div className="flex-1">
                <div className={`font-bold text-sm mb-1 ${deliveryMode === opt.key ? "text-[#ff6b1a]" : "text-foreground"}`}>{opt.title}</div>
                <div className="text-xs text-muted-foreground leading-relaxed mb-2">{opt.desc}</div>
                <div className="flex flex-wrap gap-1.5">
                  {opt.tags.map(tag => (
                    <span key={tag} className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${deliveryMode === opt.key ? "border-[#ff6b1a]/30 bg-[#ff6b1a]/10 text-[#ff6b1a]" : "border-border text-muted-foreground"}`}>{tag}</span>
                  ))}
                </div>
              </div>
              {deliveryMode === opt.key && <Check className="w-4 h-4 text-[#ff6b1a] flex-shrink-0 mt-0.5" />}
            </div>
          </button>
        ))}
      </div>

      <div className="flex gap-3">
        <button onClick={onBack}
          className="flex items-center gap-1.5 px-4 py-3 rounded-xl border border-border text-sm font-bold text-muted-foreground hover:text-foreground hover:bg-accent transition-all">
          <ChevronLeft className="w-4 h-4" /> Back
        </button>
        <button onClick={onNext} disabled={!deliveryMode}
          className="flex-1 bg-[#ff6b1a] hover:bg-[#e55e10] disabled:opacity-40 text-white font-bold py-3 rounded-xl text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#ff6b1a]/20">
          Continue <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

/* ─── STEP 3B — Medical Specialty ────────────────────────────────── */
function Step3Medical({
  specialty, setSpecialty, hipaaAck, setHipaaAck, onNext, onBack
}: {
  specialty: string; setSpecialty: (v: string) => void;
  hipaaAck: boolean; setHipaaAck: (v: boolean) => void;
  onNext: () => void; onBack: () => void;
}) {
  const specialties = [
    "Physical Therapy", "Occupational Therapy", "Sports Medicine",
    "Orthopedic Rehab", "Neurological Rehab", "Cardiac Rehab",
    "Post-Surgical Rehab", "Pain Management", "Pediatric Therapy",
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-black text-foreground mb-1">Clinical configuration</h2>
        <p className="text-sm text-muted-foreground">This ensures your AI is calibrated for your clinical scope and compliance requirements.</p>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">Primary Specialty</label>
        <div className="grid grid-cols-2 gap-2 max-h-[220px] overflow-y-auto pr-1">
          {specialties.map(s => (
            <button key={s} onClick={() => setSpecialty(s)}
              className={`p-3 rounded-xl border text-left text-xs font-semibold transition-all ${specialty === s ? "border-[#ff6b1a] bg-[#ff6b1a]/10 text-[#ff6b1a]" : "border-border bg-background text-foreground hover:border-[#ff6b1a]/40"}`}>
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="border border-border rounded-2xl p-4 bg-card">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-blue-500/10 flex items-center justify-center flex-shrink-0">
            <Shield className="w-4 h-4 text-blue-500" />
          </div>
          <div className="flex-1">
            <div className="font-bold text-sm text-foreground mb-1">HIPAA Compliance & Data Security</div>
            <p className="text-xs text-muted-foreground leading-relaxed mb-3">
              Your portal operates under HIPAA-compliant infrastructure — AES-256 encryption, audit logs, role-based access, and BAA coverage. All PHI is isolated to your account.
            </p>
            <label className="flex items-center gap-3 cursor-pointer">
              <div onClick={() => setHipaaAck(!hipaaAck)}
                className={`w-5 h-5 rounded flex items-center justify-center border-2 transition-all flex-shrink-0 ${hipaaAck ? "bg-[#ff6b1a] border-[#ff6b1a]" : "border-border"}`}>
                {hipaaAck && <Check className="w-3 h-3 text-white" />}
              </div>
              <span className="text-xs text-muted-foreground">I confirm I have authority to manage this facility's patient data under HIPAA</span>
            </label>
          </div>
        </div>
      </div>

      <div className="flex gap-3">
        <button onClick={onBack}
          className="flex items-center gap-1.5 px-4 py-3 rounded-xl border border-border text-sm font-bold text-muted-foreground hover:text-foreground hover:bg-accent transition-all">
          <ChevronLeft className="w-4 h-4" /> Back
        </button>
        <button onClick={onNext} disabled={!specialty || !hipaaAck}
          className="flex-1 bg-[#ff6b1a] hover:bg-[#e55e10] disabled:opacity-40 text-white font-bold py-3 rounded-xl text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#ff6b1a]/20">
          Continue <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

/* ─── STEP 4 — AI Branding ───────────────────────────────────────── */
function Step4Branding({
  onBack, onComplete, onSkip
}: {
  onBack: () => void;
  onComplete: (branding: GymBranding) => void;
  onSkip: () => void;
}) {
  const [desc, setDesc] = useState("");
  const [loading, setLoading] = useState(false);
  const [branding, setBranding] = useState<GymBranding | null>(null);
  const [error, setError] = useState("");

  const generate = async () => {
    if (!desc.trim()) { setError("Describe your facility first."); return; }
    setError(""); setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/portal/gym-branding`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: desc }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setBranding(data);
    } catch (err: any) {
      setError(err?.message || "Generation failed. Try again.");
    } finally { setLoading(false); }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-black text-foreground mb-1">AI-generated branding</h2>
        <p className="text-sm text-muted-foreground">Describe your facility and our AI will generate a custom color palette and tagline.</p>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">Describe your brand</label>
        <textarea value={desc} onChange={e => setDesc(e.target.value)} rows={3}
          placeholder="e.g. High-performance training gym in Miami. Bold, aggressive. Results-driven culture. Signature color: electric blue."
          className="w-full min-h-[120px] border border-gray-200 rounded-xl px-4 py-3.5 bg-white text-[15px] font-medium text-gray-900 placeholder:text-gray-400 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/[0.12] focus:border-[#ff6b1a] transition-all duration-200 resize-none leading-relaxed" />
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <button onClick={generate} disabled={loading || !desc.trim()}
        className="w-full border border-[#ff6b1a] text-[#ff6b1a] hover:bg-[#ff6b1a] hover:text-white font-bold py-3 rounded-xl text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50">
        {loading
          ? <><div className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" /> Generating…</>
          : <><Sparkles className="w-4 h-4" /> Generate Branding</>}
      </button>

      {branding && (
        <div className="border border-border rounded-2xl p-5 space-y-4 bg-card">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl flex-shrink-0" style={{ backgroundColor: branding.primaryColor }} />
            <div className="w-8 h-8 rounded-xl flex-shrink-0" style={{ backgroundColor: branding.accentColor }} />
            <div className="flex-1">
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Brand Colors</div>
              <div className="text-xs text-foreground font-mono">{branding.primaryColor} · {branding.accentColor}</div>
            </div>
            <button onClick={generate} className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center text-muted-foreground hover:text-foreground">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="border-t border-border pt-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Tagline</div>
            <p className="text-sm font-bold text-foreground">{branding.tagline}</p>
          </div>
          <button onClick={() => onComplete(branding)}
            className="w-full font-bold py-3 rounded-xl text-sm text-white transition-all flex items-center justify-center gap-2 shadow-lg"
            style={{ backgroundColor: branding.primaryColor }}>
            <Check className="w-4 h-4" /> Accept Branding
          </button>
        </div>
      )}

      <div className="flex gap-3">
        <button onClick={onBack}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border text-sm font-bold text-muted-foreground hover:text-foreground hover:bg-accent transition-all">
          <ChevronLeft className="w-4 h-4" /> Back
        </button>
        <button onClick={onSkip}
          className="flex-1 text-sm text-muted-foreground hover:text-foreground font-medium py-2.5 rounded-xl hover:bg-accent transition-all">
          Skip for now →
        </button>
      </div>
    </div>
  );
}

/* ─── STEP 5 — Demo Preview ──────────────────────────────────────── */
function Step5Demo({
  gymName, accountType, facilitySize, trainers, deliveryMode, specialty, onNext, onBack
}: {
  gymName: string; accountType: string; facilitySize: string;
  trainers: Trainer[]; deliveryMode: string; specialty: string;
  onNext: () => void; onBack: () => void;
}) {
  const isMedical = accountType === "MEDICAL_REHAB_MODE";
  const sizeLabel: Record<string, string> = { small: "Small", medium: "Medium", large: "Large", enterprise: "Enterprise" };
  const deliveryLabel: Record<string, string> = {
    LIVE_VIDEO: "Live Video Coaching", DIGITAL_AI: "Digital AI Programs", HYBRID: "Hybrid Delivery"
  };

  const features = isMedical
    ? [
        { icon: <Stethoscope className="w-4 h-4" />, label: "Clinical AI Coach", desc: "Evidence-based programs per patient" },
        { icon: <Shield className="w-4 h-4" />, label: "HIPAA Compliance", desc: "Audit logs, encryption, BAA" },
        { icon: <BarChart3 className="w-4 h-4" />, label: "Outcomes Tracking", desc: "ROM, pain score, functional tests" },
        { icon: <Calendar className="w-4 h-4" />, label: "Scheduling & Notes", desc: "SOAP notes, session calendar" },
        { icon: <Users className="w-4 h-4" />, label: "Staff Portal", desc: `${trainers.length || "Multi"}-practitioner access` },
        { icon: <BarChart3 className="w-4 h-4" />, label: "PAC Scoring", desc: "Reimbursement optimization" },
      ]
    : [
        { icon: <Dumbbell className="w-4 h-4" />, label: "AI Programming", desc: "Personalized plans per client" },
        { icon: <Video className="w-4 h-4" />, label: deliveryLabel[deliveryMode] || "Training Delivery", desc: "AI-powered session delivery" },
        { icon: <BarChart3 className="w-4 h-4" />, label: "Performance Analytics", desc: "Client progress dashboard" },
        { icon: <Calendar className="w-4 h-4" />, label: "Smart Scheduling", desc: "Automated booking & reminders" },
        { icon: <Users className="w-4 h-4" />, label: "Trainer Portal", desc: `${trainers.length || "Multi"}-trainer access` },
        { icon: <Zap className="w-4 h-4" />, label: "Culture Engine", desc: "Brand identity & content AI" },
      ];

  return (
    <div className="space-y-5">
      <div className="text-center">
        <div className="inline-flex items-center gap-2 bg-green-500/10 border border-green-500/30 rounded-full px-3 py-1 mb-4">
          <Check className="w-3.5 h-3.5 text-green-500" />
          <span className="text-green-600 text-xs font-bold">Setup Complete — Here's your portal preview</span>
        </div>
        <h2 className="text-2xl font-black text-foreground mb-1">Your Enterprise Dashboard</h2>
        <p className="text-sm text-muted-foreground">This is exactly what your team will see after activation.</p>
      </div>

      {/* Mock Portal Preview */}
      <div className="rounded-2xl overflow-hidden border border-border bg-background shadow-xl">
        {/* Mock header */}
        <div className="bg-[#ff6b1a] px-4 py-3 flex items-center gap-3">
          <img src={`${BASE}p2p-logo.png`} className="w-7 h-7 rounded-lg object-cover" alt="logo" />
          <div className="flex-1">
            <div className="font-black text-white text-sm">{gymName || "Your Facility"}</div>
            <div className="text-[10px] text-white/70">{isMedical ? specialty || "Medical / Rehab" : "Fitness — " + (deliveryLabel[deliveryMode] || "AI Coaching")}</div>
          </div>
          <div className="bg-white/20 rounded-full px-2 py-0.5 text-[10px] text-white font-bold">ENTERPRISE</div>
        </div>

        {/* Mock KPI row */}
        <div className="grid grid-cols-3 gap-px bg-border">
          {[
            { label: isMedical ? "Patients" : "Clients", value: facilitySize === "small" ? "~40" : facilitySize === "medium" ? "~120" : facilitySize === "large" ? "~350" : "500+", color: "#ff6b1a" },
            { label: isMedical ? "Practitioners" : "Trainers", value: trainers.length > 0 ? String(trainers.length) : "—", color: "#22c55e" },
            { label: "AI Score", value: "98%", color: "#3b82f6" },
          ].map(kpi => (
            <div key={kpi.label} className="bg-card px-3 py-3 text-center">
              <div className="text-lg font-black" style={{ color: kpi.color }}>{kpi.value}</div>
              <div className="text-[9px] text-muted-foreground font-bold uppercase tracking-wide">{kpi.label}</div>
            </div>
          ))}
        </div>

        {/* Mock feature grid */}
        <div className="p-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Everything included</div>
          <div className="grid grid-cols-2 gap-2">
            {features.map(f => (
              <div key={f.label} className="flex items-start gap-2 p-2.5 rounded-xl bg-accent/40 border border-border">
                <div className="text-[#ff6b1a] flex-shrink-0 mt-0.5">{f.icon}</div>
                <div>
                  <div className="text-xs font-bold text-foreground">{f.label}</div>
                  <div className="text-[10px] text-muted-foreground">{f.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Mock activity */}
        <div className="px-4 pb-4">
          <div className="bg-[#ff6b1a]/5 border border-[#ff6b1a]/20 rounded-xl p-3">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse flex-shrink-0" />
              <span className="text-xs text-muted-foreground">AI is ready to generate your first {isMedical ? "patient" : "client"} programs on day one</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-3">
        <button onClick={onBack}
          className="flex items-center gap-1.5 px-4 py-3 rounded-xl border border-border text-sm font-bold text-muted-foreground hover:text-foreground hover:bg-accent transition-all">
          <ChevronLeft className="w-4 h-4" /> Back
        </button>
        <button onClick={onNext}
          className="flex-1 bg-[#ff6b1a] hover:bg-[#e55e10] text-white font-bold py-3 rounded-xl text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#ff6b1a]/20">
          Activate Portal <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

/* ─── STEP 6 — Checkout ───────────────────────────────────────────── */
function Step6Checkout({
  gymName, managerEmail, accountType, onBack
}: {
  gymName: string; managerEmail: string; accountType: string; onBack: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [codeApplied, setCodeApplied] = useState(false);
  const isMedical = accountType === "MEDICAL_REHAB_MODE";

  const handleCheckout = async () => {
    if (!managerEmail.trim()) { setError("Email is required to continue."); return; }
    setError(""); setLoading(true);
    // Payment processor is being configured — save interest and notify team
    try {
      const apiBase = import.meta.env.VITE_API_BASE || "/api";
      await fetch(`${apiBase}/enterprise/demo-interest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: managerEmail, facilityName: gymName, accountType, accessCode: accessCode.trim() || undefined }),
      }).catch(() => {});
      setError("Thank you! Our team will reach out within 24 hours to complete your enterprise setup.");
    } finally {
      setLoading(false);
    }
  };

  const included = isMedical
    ? ["Clinical AI coach per patient", "HIPAA-compliant infrastructure", "Outcomes & ROM tracking", "SOAP notes & scheduling", "Multi-practitioner access", "PAC reimbursement scoring", "Dedicated onboarding support"]
    : ["AI programming for every client", "Live video & digital delivery tools", "Performance analytics dashboard", "Smart scheduling & reminders", "Multi-trainer access", "Culture & brand AI engine", "Dedicated onboarding support"];

  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="inline-flex items-center gap-2 bg-[#ff6b1a]/10 border border-[#ff6b1a]/30 rounded-full px-3 py-1 mb-4">
          <Crown className="w-3.5 h-3.5 text-[#ff6b1a]" />
          <span className="text-[#ff6b1a] text-xs font-bold">Enterprise Plan</span>
        </div>
        <h2 className="text-2xl font-black text-foreground mb-1">Activate your portal</h2>
        <p className="text-sm text-muted-foreground">Full access to P2P FitTech AI Enterprise for {gymName || "your facility"}.</p>
      </div>

      {/* Pricing card */}
      <div className="border-2 border-[#ff6b1a] rounded-2xl overflow-hidden">
        <div className="bg-[#ff6b1a] px-5 py-4 flex items-center justify-between">
          <div>
            <div className="text-white font-black text-xl">$77.77</div>
            <div className="text-white/80 text-xs">per month · cancel anytime</div>
          </div>
          <div className="text-right">
            <div className="flex items-center gap-1.5">
              {[...Array(5)].map((_, i) => <Star key={i} className="w-3 h-3 text-white fill-white" />)}
            </div>
            <div className="text-white/70 text-[10px] mt-0.5">Trusted by 2,000+ facilities</div>
          </div>
        </div>
        <div className="p-5 bg-card space-y-2">
          {included.map(item => (
            <div key={item} className="flex items-center gap-3">
              <div className="w-5 h-5 rounded-full bg-green-500/10 flex items-center justify-center flex-shrink-0">
                <Check className="w-3 h-3 text-green-500" />
              </div>
              <span className="text-sm text-foreground">{item}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Access Code */}
      <div className="border border-border rounded-xl overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3 bg-accent/30 border-b border-border">
          <Key className="w-3.5 h-3.5 text-[#ff6b1a]" />
          <span className="text-xs font-bold text-foreground">Have an Access Code?</span>
          <span className="text-[10px] text-muted-foreground ml-1">(optional)</span>
        </div>
        <div className="p-4 flex gap-2">
          <input
            type="text"
            value={accessCode}
            onChange={e => { setAccessCode(e.target.value.toUpperCase()); setCodeApplied(false); }}
            placeholder="Enter promo or access code"
            className="flex-1 px-3 py-2 text-sm border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 focus:border-[#ff6b1a]/50 uppercase tracking-wider"
          />
          <button
            type="button"
            onClick={() => { if (accessCode.trim()) setCodeApplied(true); }}
            className="px-4 py-2 text-xs font-bold rounded-lg bg-[#ff6b1a]/10 border border-[#ff6b1a]/30 text-[#ff6b1a] hover:bg-[#ff6b1a]/20 transition-all"
          >
            Apply
          </button>
        </div>
        {codeApplied && accessCode.trim() && (
          <div className="px-4 pb-3 flex items-center gap-2 text-xs text-green-600 dark:text-green-400 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" /> Code applied — will be validated at checkout
          </div>
        )}
      </div>

      <div className="bg-accent/50 rounded-xl p-4 flex items-start gap-3">
        <Lock className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
        <div>
          <div className="text-xs font-bold text-foreground mb-0.5">Secure enterprise onboarding</div>
          <div className="text-xs text-muted-foreground">Submit your request and our team will contact you within 24 hours to complete setup.</div>
        </div>
      </div>

      {error && <p className="text-sm text-red-500 text-center">{error}</p>}

      <button onClick={handleCheckout} disabled={loading}
        className="w-full bg-[#ff6b1a] hover:bg-[#e55e10] disabled:opacity-50 text-white font-black py-4 rounded-xl text-base transition-all flex items-center justify-center gap-3 shadow-xl shadow-[#ff6b1a]/25 active:scale-[0.98]">
        {loading
          ? <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Processing…</>
          : <><Zap className="w-5 h-5" /> Start My Enterprise Portal — $77.77/mo</>}
      </button>

      <button onClick={onBack}
        className="w-full text-sm text-muted-foreground hover:text-foreground font-medium py-2 transition-all">
        ← Back to preview
      </button>
    </div>
  );
}

/* ─── MAIN WIZARD ────────────────────────────────────────────────── */
interface GymOnboardingWizardProps {
  onComplete?: () => void;
  isSettings?: boolean;
  initialAccountType?: string;
}

export default function GymOnboardingWizard({ onComplete, isSettings = false, initialAccountType }: GymOnboardingWizardProps) {
  const { gymData, saveGymData, applyBranding } = useGym();
  const { user } = useAuth();

  const [step, setStep] = useState(1);
  const [gymName, setGymName] = useState(gymData?.gymName ?? "");
  const [managerName, setManagerName] = useState(gymData?.managerName ?? "");
  const [managerEmail, setManagerEmail] = useState(gymData?.managerEmail ?? "");
  const [accountType, setAccountType] = useState(initialAccountType ?? gymData?.accountType ?? "FITNESS_MODE");
  const [facilitySize, setFacilitySize] = useState((gymData as any)?.facilitySize ?? "");
  const [trainers, setTrainers] = useState<Trainer[]>(gymData?.trainers ?? []);
  const [deliveryMode, setDeliveryMode] = useState((gymData as any)?.deliveryMode ?? "");
  const [specialty, setSpecialty] = useState((gymData as any)?.specialty ?? "");
  const [hipaaAck, setHipaaAck] = useState(false);
  const [pendingBranding, setPendingBranding] = useState<GymBranding | null>(null);

  const isMedical = accountType === "MEDICAL_REHAB_MODE";

  const STEPS = [
    { num: 1, label: "Profile", icon: <Building2 className="w-4 h-4" /> },
    { num: 2, label: "Staff", icon: <UserPlus className="w-4 h-4" /> },
    { num: 3, label: isMedical ? "Clinical" : "Delivery", icon: isMedical ? <Stethoscope className="w-4 h-4" /> : <Video className="w-4 h-4" /> },
    { num: 4, label: "Branding", icon: <Sparkles className="w-4 h-4" /> },
    { num: 5, label: "Preview", icon: <BarChart3 className="w-4 h-4" /> },
    { num: 6, label: "Launch", icon: <Zap className="w-4 h-4" /> },
  ];

  const saveAndFinish = async (branding: GymBranding | null = null) => {
    const usedBranding = branding ?? pendingBranding;
    const data: GymData = {
      gymName: gymName.trim(),
      managerName: managerName.trim(),
      managerEmail: managerEmail.trim(),
      trainers,
      branding: usedBranding,
      setupComplete: true,
    };
    saveGymData(data);
    if (usedBranding) applyBranding(usedBranding);

    const gymId = (gymData as any)?.gymId || crypto.randomUUID();
    fetch(`${API_BASE}/enterprise/gym-profiles`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        gym_id: gymId, gym_name: gymName.trim(),
        manager_name: managerName.trim(), manager_email: managerEmail.trim(),
        account_type: accountType, facility_size: facilitySize,
        delivery_mode: deliveryMode, specialty,
      }),
    }).catch(() => {});

    onComplete?.();
  };

  return (
    <div className={`${isSettings ? "" : "fixed inset-0 z-40 bg-background/95 backdrop-blur-sm overflow-y-auto"} flex items-start justify-center p-4 py-10`}>
      <div className="w-full max-w-lg">
        {!isSettings && (
          <div className="text-center mb-6">
            <img src={`${BASE}p2p-logo.png`} alt="P2P FitTech AI" className="w-14 h-14 mx-auto rounded-2xl object-cover mb-3 shadow-lg" />
            <div className="inline-flex items-center gap-2 bg-[#ff6b1a]/10 border border-[#ff6b1a]/20 rounded-full px-3.5 py-1.5">
              <Crown className="w-3.5 h-3.5 text-[#ff6b1a]" />
              <span className="text-[#ff6b1a] text-xs font-bold">
                {user?.name ? `Welcome, ${user.name}` : "Enterprise Setup"} — Let's build your portal
              </span>
            </div>
          </div>
        )}

        {/* Step indicators */}
        <div className="flex items-center justify-center gap-1 mb-6 overflow-x-auto pb-1">
          {STEPS.map((s, i) => (
            <div key={s.num} className="flex items-center gap-1">
              <div className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10px] font-bold transition-all whitespace-nowrap ${
                step === s.num ? "bg-[#ff6b1a] text-white shadow-sm" :
                step > s.num ? "bg-green-500 text-white" : "bg-muted text-muted-foreground"
              }`}>
                {step > s.num ? <Check className="w-3 h-3" /> : s.icon}
                <span className="hidden sm:inline">{s.label}</span>
                <span className="sm:hidden">{s.num}</span>
              </div>
              {i < STEPS.length - 1 && <div className={`w-4 h-0.5 flex-shrink-0 ${step > s.num ? "bg-green-500" : "bg-border"}`} />}
            </div>
          ))}
        </div>

        {/* Step card */}
        <div className="bg-card border border-border rounded-3xl p-6 shadow-xl">
          {step === 1 && (
            <Step1
              gymName={gymName} setGymName={setGymName}
              managerName={managerName} setManagerName={setManagerName}
              managerEmail={managerEmail} setManagerEmail={setManagerEmail}
              accountType={accountType} setAccountType={setAccountType}
              facilitySize={facilitySize} setFacilitySize={setFacilitySize}
              onNext={() => setStep(2)}
            />
          )}
          {step === 2 && (
            <Step2
              trainers={trainers} setTrainers={setTrainers}
              accountType={accountType}
              onNext={() => setStep(3)} onBack={() => setStep(1)}
            />
          )}
          {step === 3 && !isMedical && (
            <Step3Fitness
              deliveryMode={deliveryMode} setDeliveryMode={setDeliveryMode}
              onNext={() => setStep(4)} onBack={() => setStep(2)}
            />
          )}
          {step === 3 && isMedical && (
            <Step3Medical
              specialty={specialty} setSpecialty={setSpecialty}
              hipaaAck={hipaaAck} setHipaaAck={setHipaaAck}
              onNext={() => setStep(4)} onBack={() => setStep(2)}
            />
          )}
          {step === 4 && (
            <Step4Branding
              onBack={() => setStep(3)}
              onComplete={(b) => { setPendingBranding(b); setStep(5); }}
              onSkip={() => setStep(5)}
            />
          )}
          {step === 5 && (
            <Step5Demo
              gymName={gymName} accountType={accountType}
              facilitySize={facilitySize} trainers={trainers}
              deliveryMode={deliveryMode} specialty={specialty}
              onNext={() => setStep(6)} onBack={() => setStep(4)}
            />
          )}
          {step === 6 && (
            <Step6Checkout
              gymName={gymName} managerEmail={managerEmail}
              accountType={accountType}
              onBack={() => setStep(5)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
