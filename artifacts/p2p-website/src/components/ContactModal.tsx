import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Send, CheckCircle2, Phone, Mail } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "").replace(/\/p2p-website$/, "");

interface Props {
  onClose: () => void;
}

export default function ContactModal({ onClose }: Props) {
  const { isDark } = useTheme();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const overlayBg = "bg-black/60 backdrop-blur-sm";
  const modalBg = isDark ? "bg-[#0d1117] border-white/8" : "bg-white border-gray-200";
  const headingColor = isDark ? "text-white" : "text-gray-900";
  const subColor = isDark ? "text-gray-400" : "text-gray-600";
  const inputBg = isDark
    ? "bg-white/[0.06] border-white/10 text-white placeholder:text-gray-500 hover:border-white/15 focus:border-[#FF6B00]/70 focus:ring-2 focus:ring-[#FF6B00]/[0.12]"
    : "bg-white border-gray-200 text-gray-900 placeholder:text-gray-400 hover:border-gray-300 focus:border-[#FF6B00] focus:ring-2 focus:ring-[#FF6B00]/[0.12]";
  const labelColor = isDark ? "text-gray-400" : "text-gray-600";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim() || !email.trim() || !message.trim()) {
      setError("Please fill in all fields.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), message: message.trim() }),
      });
      if (!res.ok) throw new Error("Failed to send message.");
      setSent(true);
    } catch {
      setError("Something went wrong. Please try again or email us directly.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className={`fixed inset-0 z-[100] flex items-center justify-center p-4 ${overlayBg}`}
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.2 }}
          className={`relative w-full max-w-lg rounded-2xl border ${modalBg} p-8 shadow-2xl`}
        >
          <button
            onClick={onClose}
            className={`absolute top-4 right-4 p-2 rounded-full transition-colors ${isDark ? "text-gray-500 hover:text-white hover:bg-white/8" : "text-gray-400 hover:text-gray-700 hover:bg-gray-100"}`}
          >
            <X className="w-4 h-4" />
          </button>

          {sent ? (
            <div className="text-center py-6">
              <div className="w-14 h-14 bg-[#FF6B00]/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-7 h-7 text-[#FF6B00]" />
              </div>
              <h3 className={`text-xl font-bold ${headingColor} mb-2`}>Message Received</h3>
              <p className={`${subColor} text-sm leading-relaxed`}>
                We'll be in touch shortly. You can also reach us at 000-712-3770.
              </p>
              <button
                onClick={onClose}
                className="mt-6 gradient-btn text-white px-8 py-2.5 rounded-full text-sm font-semibold"
              >
                Close
              </button>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <h3 className={`text-xl font-bold ${headingColor} mb-1`}>Contact Us</h3>
                <p className={`text-sm ${subColor}`}>Send a message, feedback, or inquiry — we'll respond promptly.</p>
              </div>

              <div className={`flex flex-col sm:flex-row gap-3 mb-6 text-xs ${subColor}`}>
                <a href="tel:9142242558" className="flex items-center gap-1.5 hover:text-[#FF6B00] transition-colors">
                  <Phone className="w-3.5 h-3.5 text-[#FF6B00]" /> 000-712-3770
                </a>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className={`block text-xs font-medium ${labelColor} mb-1.5`}>Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className={`w-full h-[58px] px-4 rounded-xl border text-[15px] font-medium outline-none transition-all duration-200 ${inputBg}`}
                  />
                </div>
                <div>
                  <label className={`block text-xs font-medium ${labelColor} mb-1.5`}>Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="redacted-97af051a28d9@example.invalid"
                    className={`w-full h-[58px] px-4 rounded-xl border text-[15px] font-medium outline-none transition-all duration-200 ${inputBg}`}
                  />
                </div>
                <div>
                  <label className={`block text-xs font-medium ${labelColor} mb-1.5`}>Message</label>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Your message, feedback, or question..."
                    rows={4}
                    className={`w-full px-4 py-3.5 rounded-xl border text-[15px] font-medium outline-none transition-all duration-200 resize-none ${inputBg}`}
                  />
                </div>

                {error && (
                  <p className="text-sm text-red-400">{error}</p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full gradient-btn text-white px-6 py-3 rounded-full text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {loading ? (
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <><Send className="w-4 h-4" /> Send Message</>
                  )}
                </button>
              </form>
            </>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
