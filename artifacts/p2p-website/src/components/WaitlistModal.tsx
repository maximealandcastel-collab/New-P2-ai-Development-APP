import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Zap, ChevronRight, Dumbbell, Crown, Check, AlertCircle, ShieldCheck, Mail } from "lucide-react";

type Plan = "three_months" | "annual" | "affiliate";
interface Props { onClose: () => void; onSuccess?: (plan: string) => void; }

const PLANS = [
  { id: "three_months" as Plan, label: "3-Month Access", price: "$19.99", period: "3 months", tagline: "Start training with AI today — no commitment", icon: Dumbbell, features: ["Full AI Personal Trainer", "AI Chatbot coach available 24/7", "Guided Trainer module", "Goal-based workouts", "Real-time progress tracking"] },
  { id: "annual" as Plan, label: "Annual — Founding Member", price: "$120", period: "per year — just $10/mo", tagline: "Lock in the founding price before it's gone", icon: Crown, features: ["Everything in 3-Month", "Full year of elite AI coaching", "Private Discord Community Channel", "Memory Training", "Priority access to new features"], highlight: "BEST VALUE" },
];

export default function WaitlistModal({ onClose, onSuccess }: Props) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "" });
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const selected = plan === "affiliate"
    ? { label: "Affiliate Access", price: "$10", period: "6 months" }
    : PLANS.find(p => p.id === plan);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!plan) { setError("Please select a plan."); return; }
    if (!form.firstName.trim() || !form.email.trim()) { setError("Please enter your name and email."); return; }
    setError("");
    setSubmitted(true);
  };

  return <AnimatePresence>
    <motion.div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <motion.div className="relative w-full sm:max-w-[520px] rounded-t-3xl sm:rounded-3xl overflow-hidden bg-white" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ maxHeight: "96vh", overflowY: "auto" }}>
        <div className="sticky top-0 z-10 px-5 pt-5 pb-4 flex items-start justify-between bg-white border-b border-gray-100">
          <div><div className="flex items-center gap-1.5 mb-1"><Zap className="w-3 h-3 text-[#FF6B00]" fill="currentColor" /><span className="text-[10px] font-black tracking-widest text-[#FF6B00] uppercase">{submitted ? "Onboarding request" : "Choose your plan"}</span></div><h2 className="text-xl font-black text-gray-900">{submitted ? "Thanks — we'll be in touch" : "Pick your plan"}</h2></div>
          <button onClick={onClose} className="p-2 rounded-xl text-gray-400"><X className="w-5 h-5" /></button>
        </div>
        {submitted ? <div className="px-5 py-12 text-center"><Mail className="w-14 h-14 mx-auto mb-5 text-[#FF6B00]" /><h3 className="text-2xl font-black text-gray-900 mb-2">Clover onboarding requested</h3><p className="text-gray-500 text-sm leading-relaxed mb-6">We received your request for {selected?.label}. Our team will contact <strong>{form.email}</strong> with the next steps for payment and account setup through Clover.</p><button onClick={() => { onSuccess?.(plan || "three_months"); onClose(); }} className="w-full text-white font-black py-4 rounded-xl" style={{ background: "linear-gradient(135deg,#FF6B00,#e55f00)" }}>Done</button></div> :
        <form onSubmit={submit} className="px-5 py-6">
          <div className="rounded-xl px-4 py-3 mb-5 bg-orange-50 border border-orange-100"><p className="text-gray-700 text-xs leading-relaxed"><strong>Payment onboarding via Clover.</strong> This form starts your request; we will provide the real Clover payment instructions directly. No payment is taken here.</p></div>
          <p className="text-[11px] font-black text-gray-400 uppercase tracking-widest mb-3">Choose your plan</p>
          <div className="space-y-3 mb-6">{PLANS.map(p => { const Icon = p.icon; const active = plan === p.id; return <button type="button" key={p.id} onClick={() => setPlan(p.id)} className="w-full text-left rounded-2xl p-4 relative" style={{ background: active ? "#fff7ed" : "#fff", border: active ? "2px solid #FF6B00" : "1.5px solid #e5e7eb" }}><div className="flex items-center gap-3"><Icon className="w-5 h-5 text-[#FF6B00]" /><div className="flex-1"><p className="font-black text-sm text-gray-900">{p.label}</p><p className="text-xs text-gray-500">{p.tagline}</p></div><div className="text-right"><p className="font-black text-lg text-gray-900">{p.price}</p><p className="text-[10px] text-gray-400">{p.period}</p></div></div><div className="flex flex-wrap gap-x-3 gap-y-1 mt-3">{p.features.map(f => <span key={f} className="text-[10px] text-gray-500 flex items-center gap-1"><Check className="w-3 h-3 text-[#FF6B00]" />{f}</span>)}</div></button>; })}</div>
          <div className="space-y-3"><div className="flex gap-3"><input required placeholder="First name" value={form.firstName} onChange={e => setForm({ ...form, firstName: e.target.value })} className="w-full rounded-xl px-4 py-3 text-sm text-gray-900 border border-gray-200" /><input placeholder="Last name" value={form.lastName} onChange={e => setForm({ ...form, lastName: e.target.value })} className="w-full rounded-xl px-4 py-3 text-sm text-gray-900 border border-gray-200" /></div><input required type="email" placeholder="redacted-8d12b7f58c0d@example.invalid" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl px-4 py-3 text-sm text-gray-900 border border-gray-200" /><input type="tel" placeholder="Phone (optional)" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="w-full rounded-xl px-4 py-3 text-sm text-gray-900 border border-gray-200" /></div>
          {error && <p className="text-red-500 text-xs flex items-center gap-1 mt-3"><AlertCircle className="w-3 h-3" />{error}</p>}
          <button type="submit" className="w-full mt-5 text-white font-black py-4 rounded-xl flex items-center justify-center gap-2" style={{ background: "linear-gradient(135deg,#FF6B00,#e55f00)" }}><Mail className="w-4 h-4" />Request Clover onboarding <ChevronRight className="w-4 h-4" /></button>
          <p className="text-center text-[10px] text-gray-400 mt-3 flex items-center justify-center gap-1"><ShieldCheck className="w-3 h-3" /> No payment is collected in this form</p>
        </form>}
      </motion.div>
    </motion.div>
  </AnimatePresence>;
}