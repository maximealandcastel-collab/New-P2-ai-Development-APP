import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Bell, CheckCircle2, Smartphone, Zap, Rocket, User, Mail } from "lucide-react";

const SESSION_KEY = "p2p_email_popup_seen";
const BASE_URL = import.meta.env.BASE_URL || "/p2p-website/";

export default function EmailCapturePopup() {
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (sessionStorage.getItem(SESSION_KEY)) return;
    const t = setTimeout(() => setVisible(true), 2200);
    return () => clearTimeout(t);
  }, []);

  const dismiss = () => {
    sessionStorage.setItem(SESSION_KEY, "1");
    setVisible(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus("loading");
    setErrorMsg("");
    try {
      const res = await fetch("/api/subscribers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), name: name.trim(), source: "website_popup" }),
      });
      if (res.ok) {
        setStatus("success");
        sessionStorage.setItem(SESSION_KEY, "1");
        setTimeout(() => setVisible(false), 2800);
      } else {
        const d = await res.json().catch(() => ({}));
        setErrorMsg(d.error || "Something went wrong. Try again.");
        setStatus("error");
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
      setStatus("error");
    }
  };

  const FEATURES = [
    {
      icon: Smartphone,
      label: "App Update Alerts",
      sub: "Be the first to know when we ship updates.",
    },
    {
      icon: Zap,
      label: "New AI Trainer Drops",
      sub: "Get notified when new AI trainers go live.",
    },
    {
      icon: Rocket,
      label: "Early Access + Beta Invites",
      sub: "Try new features before anyone else.",
    },
  ];

  return (
    <AnimatePresence>
      {visible && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9998]"
            style={{ background: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)" }}
            onClick={dismiss}
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.90, y: 32 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
            className="fixed inset-0 flex items-center justify-center z-[9999] px-4 pointer-events-none"
          >
            <div
              className="pointer-events-auto w-full max-w-2xl rounded-3xl overflow-hidden shadow-2xl bg-white"
              style={{ border: "1px solid rgba(255,107,0,0.15)" }}
            >
              {/* Top orange bar */}
              <div className="h-1 w-full" style={{ background: "linear-gradient(90deg,#FF6B00,#ff9a45,#FF6B00)" }} />

              <div className="px-8 pt-8 pb-7">

                {/* Close */}
                <div className="flex justify-end mb-2">
                  <button
                    onClick={dismiss}
                    className="w-9 h-9 rounded-full flex items-center justify-center bg-gray-100 hover:bg-gray-200 transition-colors"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4 text-gray-500" />
                  </button>
                </div>

                {status === "success" ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center py-10"
                  >
                    <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-[#FF6B00]" />
                    <p className="font-black text-gray-900 text-2xl mb-2">You're locked in!</p>
                    <p className="text-gray-500 text-sm">Every update hits your inbox first. Welcome to the inside.</p>
                  </motion.div>
                ) : (
                  <>
                    {/* Logo + heading */}
                    <div className="text-center mb-7">
                      <img
                        src={`${BASE_URL}images/p2p-logo.jpeg`}
                        alt="P2P FitTech AI"
                        className="w-20 h-20 rounded-full object-cover mx-auto mb-5 shadow-md"
                        style={{ border: "2px solid rgba(255,107,0,0.3)" }}
                      />
                      <h2 className="text-3xl font-black text-gray-900 leading-tight mb-3">
                        Stay Locked In With{" "}
                        <span style={{ color: "#FF6B00" }}>P2P Fit Tech AI</span>
                      </h2>
                      <p className="text-gray-500 text-sm leading-relaxed max-w-md mx-auto">
                        Get app updates, early access drops, trainer releases,<br />
                        and premium feature alerts straight to your inbox.
                      </p>
                    </div>

                    {/* 3-column feature cards */}
                    <div className="grid grid-cols-3 gap-3 mb-6">
                      {FEATURES.map(({ icon: Icon, label, sub }) => (
                        <div
                          key={label}
                          className="flex items-start gap-3 rounded-2xl p-4 border border-gray-100 bg-gray-50"
                        >
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                            style={{ background: "linear-gradient(135deg,#FF6B00,#ff9340)", boxShadow: "0 4px 12px rgba(255,107,0,0.35)" }}
                          >
                            <Icon className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <p className="text-gray-900 text-sm font-black leading-tight mb-1">{label}</p>
                            <p className="text-gray-500 text-xs leading-snug">{sub}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Form */}
                    <form onSubmit={handleSubmit} className="space-y-3">
                      {/* Side-by-side inputs */}
                      <div className="grid grid-cols-2 gap-4">
                        <div className="flex items-center gap-3 rounded-xl h-[58px] px-4 border border-gray-200 bg-white hover:border-gray-300 focus-within:border-[#FF6B00] focus-within:ring-2 focus-within:ring-[#FF6B00]/[0.12] transition-all duration-200">
                          <User className="w-4 h-4 text-gray-400 flex-shrink-0" />
                          <input
                            type="text"
                            placeholder="First name (optional)"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            disabled={status === "loading"}
                            className="flex-1 text-gray-900 text-[15px] font-medium bg-transparent placeholder:text-gray-400 outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-3 rounded-xl h-[58px] px-4 border border-gray-200 bg-white hover:border-gray-300 focus-within:border-[#FF6B00] focus-within:ring-2 focus-within:ring-[#FF6B00]/[0.12] transition-all duration-200">
                          <Mail className="w-4 h-4 text-gray-400 flex-shrink-0" />
                          <input
                            type="email"
                            placeholder="Your email address"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            required
                            disabled={status === "loading"}
                            className="flex-1 text-gray-900 text-[15px] font-medium bg-transparent placeholder:text-gray-400 outline-none"
                          />
                        </div>
                      </div>

                      {status === "error" && (
                        <p className="text-red-500 text-xs font-medium">{errorMsg}</p>
                      )}

                      {/* CTA */}
                      <motion.button
                        type="submit"
                        disabled={status === "loading" || !email.trim()}
                        className="w-full py-4 rounded-2xl text-white font-black text-base flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] disabled:opacity-50"
                        style={{
                          background: "linear-gradient(135deg,#FF6B00,#ff8c30)",
                          boxShadow: "0 8px 32px rgba(255,107,0,0.40)",
                        }}
                        whileHover={{ filter: "brightness(1.06)" }}
                        whileTap={{ scale: 0.985 }}
                      >
                        <Bell className="w-5 h-5" fill="currentColor" />
                        {status === "loading" ? "Saving…" : "Notify Me First"}
                      </motion.button>

                      {/* Dismiss */}
                      <button
                        type="button"
                        onClick={dismiss}
                        className="w-full text-center text-sm py-1 text-gray-400 hover:text-gray-600 transition-colors underline underline-offset-2"
                      >
                        I don't need updates
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
