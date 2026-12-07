import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Shield, Lock, ChevronRight } from "lucide-react";

export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    await new Promise(r => setTimeout(r, 800));
    const result = await login(username.trim(), password);
    if (!result.ok) setError(result.error ?? "Invalid credentials. Please contact your system administrator.");
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col lg:flex-row">
      {/* Left branding panel */}
      <div className="hidden lg:flex lg:w-[480px] flex-shrink-0 flex-col bg-[#111110] relative overflow-hidden">
        {/* Background texture */}
        <div className="absolute inset-0 opacity-5"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.3) 1px, transparent 0)`,
            backgroundSize: "32px 32px"
          }}
        />
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#ff6b1a]/8 rounded-full -translate-y-32 translate-x-32 blur-3xl" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-[#ff6b1a]/5 rounded-full translate-y-32 -translate-x-16 blur-3xl" />

        <div className="relative z-10 flex flex-col h-full p-10">
          {/* Logo */}
          <div className="flex items-center gap-3 mb-auto">
            <img src={`${import.meta.env.BASE_URL}p2p-logo.png`} alt="P2P FitTech AI" className="w-12 h-12 rounded-xl object-cover" />
            <div>
              <div className="text-white font-bold text-lg leading-tight">P2P FitTech AI</div>
              <div className="text-white/40 text-xs tracking-wide">Enterprise Platform</div>
            </div>
          </div>

          <div className="mb-auto pt-16">
            <div className="inline-flex items-center gap-2 bg-[#ff6b1a]/15 border border-[#ff6b1a]/30 rounded-full px-3 py-1.5 mb-8">
              <div className="w-1.5 h-1.5 rounded-full bg-[#ff6b1a]" />
              <span className="text-[#ff6b1a] text-xs font-semibold tracking-wide">HIPAA Compliant · SOC 2 Type II</span>
            </div>

            <h1 className="text-white text-4xl font-black leading-tight mb-4">
              AI-Powered<br />Rehabilitation<br />Management
            </h1>
            <p className="text-white/50 text-sm leading-relaxed max-w-xs">
              Integrated scheduling, compliance tracking, clinical documentation, and evidence-based AI programming for inpatient and outpatient care settings.
            </p>
          </div>

          {/* Feature list */}
          <div className="space-y-3 mb-10">
            {[
              "CMS 60% Rule & 3-Hour Rule Compliance Tracking",
              "AI Rehab Protocol Generation — 12 condition types",
              "Whiteboard Scheduling with Therapist Productivity",
              "Interdisciplinary Team Conference View",
              "PAC Payment Scoring & Reimbursement Optimization",
            ].map(f => (
              <div key={f} className="flex items-start gap-2.5">
                <ChevronRight className="w-3.5 h-3.5 text-[#ff6b1a] flex-shrink-0 mt-0.5" />
                <span className="text-white/60 text-xs leading-relaxed">{f}</span>
              </div>
            ))}
          </div>

          {/* Trust badges */}
          <div className="flex items-center gap-4 border-t border-white/10 pt-6">
            {[
              { icon: <Shield className="w-3.5 h-3.5" />, label: "AES-256 Encrypted" },
              { icon: <Lock className="w-3.5 h-3.5" />, label: "TLS 1.3" },
              { icon: <span className="text-[10px] font-black">ISO</span>, label: "27001 Certified" },
            ].map(b => (
              <div key={b.label} className="flex items-center gap-1.5 text-white/30 text-[10px]">
                {b.icon}
                <span>{b.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right login panel */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 bg-background">
        <div className="w-full max-w-[380px]">
          {/* Mobile logo */}
          <div className="flex items-center gap-3 mb-10 lg:hidden">
            <img src={`${import.meta.env.BASE_URL}p2p-logo.png`} alt="P2P" className="w-9 h-9 rounded-lg object-cover" />
            <div>
              <div className="font-bold text-foreground">P2P FitTech AI</div>
              <div className="text-[10px] text-muted-foreground">Enterprise Portal</div>
            </div>
          </div>

          <div className="mb-8">
            <h2 className="text-2xl font-bold text-foreground mb-1.5">Sign in to your portal</h2>
            <p className="text-sm text-muted-foreground">Access is restricted to authorized personnel only. All sessions are encrypted and audit-logged.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5 uppercase tracking-widest">Username</label>
              <input
                value={username}
                onChange={e => setUsername(e.target.value)}
                type="text" required autoComplete="username"
                className="w-full h-[58px] border border-gray-200 rounded-xl px-4 bg-white text-[15px] font-medium text-gray-900 placeholder:text-gray-400 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/[0.12] focus:border-[#ff6b1a] transition-all duration-200"
                placeholder="Enter your username"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5 uppercase tracking-widest">Password</label>
              <input
                value={password}
                onChange={e => setPassword(e.target.value)}
                type="password" required autoComplete="current-password"
                className="w-full h-[58px] border border-gray-200 rounded-xl px-4 bg-white text-[15px] font-medium text-gray-900 placeholder:text-gray-400 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/[0.12] focus:border-[#ff6b1a] transition-all duration-200"
                placeholder="Enter your password"
              />
            </div>

            {error && (
              <div className="flex items-start gap-2.5 bg-destructive/8 border border-destructive/20 rounded-lg px-3.5 py-3">
                <Shield className="w-4 h-4 text-destructive flex-shrink-0 mt-0.5" />
                <p className="text-sm text-destructive leading-relaxed">{error}</p>
              </div>
            )}

            <button type="submit" disabled={loading}
              className="w-full bg-[#ff6b1a] hover:bg-[#e55e10] active:bg-[#d45510] text-white font-bold py-3 rounded-lg text-sm transition-all disabled:opacity-60 flex items-center justify-center gap-2 shadow-sm mt-1">
              {loading ? (
                <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Authenticating…</>
              ) : (
                <>Sign In <ChevronRight className="w-4 h-4" /></>
              )}
            </button>
          </form>

          <div className="mt-10 pt-6 border-t border-border">
            <p className="text-xs text-muted-foreground text-center leading-relaxed">
              Having trouble signing in? Contact your facility administrator or reach us at{" "}
              <a href="mailto:redacted-95d92daaf7b6@example.invalid" className="text-[#ff6b1a] hover:underline">redacted-95d92daaf7b6@example.invalid</a>
            </p>
          </div>

          <p className="mt-6 text-center text-[10px] text-muted-foreground/50 tracking-wide">
            © 2025 P2P FitTech AI · HIPAA Compliant · All rights reserved
          </p>
        </div>
      </div>
    </div>
  );
}
