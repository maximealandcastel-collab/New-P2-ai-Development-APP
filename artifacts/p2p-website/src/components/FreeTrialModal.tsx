import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Zap, ShieldCheck, CreditCard, ArrowRight } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
}

const API_BASE = "/api";

export default function FreeTrialModal({ open, onClose }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus("loading");
    setErrorMsg("");

    try {
      const res = await fetch(`${API_BASE}/free-trial/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), name: name.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || "Something went wrong. Try again.");
        setStatus("error");
        return;
      }

      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
      setStatus("error");
    }
  };

  const handleClose = () => {
    if (status === "loading") return;
    setName("");
    setEmail("");
    setStatus("idle");
    setErrorMsg("");
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[9998]"
            onClick={handleClose}
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 28 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="fixed inset-0 flex items-center justify-center z-[9999] px-4 pointer-events-none"
          >
            <div className="pointer-events-auto w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl"
              style={{ background: "#fff", border: "2px solid rgba(255,107,0,0.25)" }}
            >
              {/* Header */}
              <div className="relative px-9 pt-10 pb-8"
                style={{ background: "linear-gradient(135deg, #1a1a1a 0%, #0f0f0f 100%)" }}
              >
                <button
                  onClick={handleClose}
                  className="absolute top-5 right-5 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                  aria-label="Close"
                >
                  <X className="w-4 h-4 text-white" />
                </button>

                {/* Live badge */}
                <div className="flex items-center gap-2 mb-5">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF6B00] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#FF6B00]" />
                  </span>
                  <span className="text-[#FF6B00] text-xs font-black tracking-widest uppercase">Limited Availability</span>
                </div>

                <h2 className="text-4xl font-black text-white leading-[1.1] mb-3">
                  Try free for 7 days.
                </h2>
                <p className="text-white/60 text-base leading-relaxed">
                  Enter your details — you won't be charged until after your free trial ends. Cancel anytime before day 7 and pay nothing.
                </p>

                {/* Value props */}
                <div className="flex flex-wrap gap-3 mt-6">
                  {["AI-matched trainer", "Goal-based workouts", "Real-time tracking"].map(v => (
                    <span key={v} className="text-white/70 text-xs font-semibold flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF6B00] inline-block" />
                      {v}
                    </span>
                  ))}
                </div>
              </div>

              {/* Body */}
              <div className="px-9 py-8">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1.5">First Name</label>
                    <input
                      type="text"
                      placeholder="Your first name"
                      value={name}
                      onChange={e => setName(e.target.value)}
                      className="w-full h-[58px] px-5 rounded-xl border border-gray-200 bg-white text-[15px] font-medium placeholder:text-gray-400 hover:border-gray-300 focus:outline-none focus:border-[#FF6B00] focus:ring-2 focus:ring-[#FF6B00]/[0.12] transition-all duration-200"
                      disabled={status === "loading"}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1.5">Email Address <span className="text-[#FF6B00]">*</span></label>
                    <input
                      type="email"
                      placeholder="redacted-97af051a28d9@example.invalid"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      required
                      className="w-full h-[58px] px-5 rounded-xl border border-gray-200 bg-white text-[15px] font-medium placeholder:text-gray-400 hover:border-gray-300 focus:outline-none focus:border-[#FF6B00] focus:ring-2 focus:ring-[#FF6B00]/[0.12] transition-all duration-200"
                      disabled={status === "loading"}
                    />
                  </div>

                  {/* Clover onboarding note */}
                  <div className="flex items-start gap-3 px-4 py-3.5 bg-orange-50 border border-orange-100 rounded-xl">
                    <CreditCard className="w-5 h-5 text-[#FF6B00] shrink-0 mt-0.5" />
                    <p className="text-sm text-gray-600 leading-snug">
                      Start your free trial with no payment collected in this form. Our team will provide Clover onboarding details if you continue after the trial.
                    </p>
                  </div>

                  {status === "error" && (
                    <p className="text-red-500 text-sm font-medium">{errorMsg}</p>
                  )}

                  <button
                    type="submit"
                    disabled={status === "loading" || !email.trim()}
                    className="w-full py-5 rounded-xl text-white font-black text-lg flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] disabled:opacity-60"
                    style={{ background: "linear-gradient(135deg, #FF6B00 0%, #ff8c00 100%)", boxShadow: "0 8px 32px rgba(255,107,0,0.40)" }}
                  >
                    <Zap className="w-5 h-5" fill="currentColor" />
                    {status === "loading" ? "Setting up your trial…" : "Start Free Trial"}
                    {status !== "loading" && <ArrowRight className="w-5 h-5" />}
                  </button>

                  <div className="flex items-center justify-center gap-2 text-gray-400 text-sm">
                    <ShieldCheck className="w-4 h-4 text-green-500" />
                    <span>Clover onboarding available · Cancel any time before day 7</span>
                  </div>

                  <button
                    type="button"
                    onClick={handleClose}
                    className="w-full text-center text-sm text-gray-400 hover:text-gray-600 transition-colors py-1"
                  >
                    No thanks, I'll skip the free trial
                  </button>
                </form>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
