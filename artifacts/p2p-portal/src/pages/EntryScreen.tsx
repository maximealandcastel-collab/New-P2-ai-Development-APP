import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { Sun, Moon, Eye, EyeOff, Lock, ArrowRight } from "lucide-react";
import GymOnboardingWizard from "@/pages/GymOnboardingWizard";

type Tab = "trainer" | "admin" | "enterprise" | "gymowner";

const BASE = import.meta.env.BASE_URL;

const TAB_CONFIG: Record<Tab, { label: string; subtitle: string; btnText: string; applyText: string }> = {
  trainer: {
    label: "TRAINER",
    subtitle: "PERSONAL TRAINER LOGIN",
    btnText: "SIGN IN TO MY DASHBOARD",
    applyText: "Not a trainer / gym owner? Apply to join →",
  },
  admin: {
    label: "ADMIN",
    subtitle: "ADMIN PANEL LOGIN",
    btnText: "SIGN IN TO ADMIN PANEL",
    applyText: "Need admin access? Contact us →",
  },
  enterprise: {
    label: "ENTERPRISE",
    subtitle: "ENTERPRISE PORTAL LOGIN",
    btnText: "ACCESS ENTERPRISE PORTAL",
    applyText: "Schedule an enterprise demo →",
  },
  gymowner: {
    label: "GYM OWNER",
    subtitle: "GYM OWNER PORTAL LOGIN",
    btnText: "ENTER GYM OWNER PORTAL",
    applyText: "Get gym owner access — $77 demo →",
  },
};

export default function EntryScreen() {
  const { login, requestFounderCode, loginFounder } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [tab, setTab] = useState<Tab>("trainer");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [founderCodeSent, setFounderCodeSent] = useState(false);
  const [founderCode, setFounderCode] = useState("");

  useEffect(() => {
    setUsername("");
    setPassword("");
    setFounderCode("");
    setFounderCodeSent(false);
  }, [tab]);

  const cfg = TAB_CONFIG[tab];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (tab === "admin" && !founderCodeSent) {
      const result = await requestFounderCode();
      if (result.ok) {
        setFounderCodeSent(true);
      } else {
        setError(result.error || "Could not send a sign-in code.");
      }
      setLoading(false);
      return;
    }

    const result = tab === "admin"
      ? await loginFounder(founderCode)
      : await login(username.trim(), password);

    if (result.ok) {
      if (tab === "admin") {
        setLoading(false);
        return;
      }
      try {
        const storedUser = JSON.parse(sessionStorage.getItem("p2p_user") || "null");

        // Authorization is based on the role returned by the P2P backend, never
        // a browser-side name or a tab override.
        const expectedRole = tab === "trainer" ? "trainer" : tab === "admin" ? "admin" : null;
        if (expectedRole && storedUser?.role !== expectedRole) {
          sessionStorage.removeItem("p2p_user");
          sessionStorage.removeItem("p2p_backend_jwt");
          setError(`This account is not authorized for the ${tab} portal.`);
          setLoading(false);
          return;
        }

      } catch {}
      setLoading(false);
      return;
    }

    setError(result.error || "Invalid credentials. Contact your administrator.");
    setLoading(false);
  };

  if (showOnboarding) {
    return (
      <GymOnboardingWizard
        initialAccountType="FITNESS_MODE"
        onComplete={() => setShowOnboarding(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center relative overflow-hidden">

      {/* Grid background */}
      <div className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: "linear-gradient(rgba(0,0,0,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.04) 1px, transparent 1px)",
          backgroundSize: "32px 32px"
        }}
      />

      {/* Orange glows */}
      <div className="absolute -top-24 -left-24 w-96 h-96 bg-[#ff6b1a]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-[#ff6b1a]/7 rounded-full blur-3xl pointer-events-none" />

      {/* Theme toggle */}
      <div className="absolute top-5 right-5 z-10">
        <button onClick={toggleTheme} className="w-9 h-9 rounded-xl border border-gray-200 bg-white flex items-center justify-center text-gray-500 hover:bg-gray-50 transition-colors shadow-sm">
          {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      {/* Login card */}
      <div className="relative z-10 w-full max-w-sm px-6">

        {/* Logo + brand */}
        <div className="flex flex-col items-center mb-6">
          <a
            href="/p2p-website/"
            title="Back to main website"
            className="relative block w-20 h-20 rounded-full overflow-hidden border-2 border-gray-100 shadow-lg mb-3 hover:ring-4 hover:ring-[#ff6b1a]/30 transition-all group"
          >
            <img src={`${BASE}p2p-logo.png`} alt="P2P FitTech AI — go to website" className="w-full h-full object-contain" />
            <div className="absolute bottom-0 left-0 right-0 flex justify-center pb-1 pointer-events-none">
              <span className="bg-[#ff6b1a] text-white text-[8px] font-black tracking-widest uppercase px-2 py-0.5 rounded-full shadow-sm">
                HOME
              </span>
            </div>
          </a>
          <div className="text-[#ff6b1a] font-black text-lg tracking-widest uppercase">P2P FITTECH AI</div>
          <a
            href="/p2p-website/"
            className="mt-1.5 flex items-center gap-1 text-[11px] text-gray-400 hover:text-[#ff6b1a] transition-colors font-medium"
          >
            ← Back to main website
          </a>
        </div>

        {/* Welcome badge */}
        <div className="flex justify-center mb-5">
          <div className="inline-flex items-center gap-2 bg-gradient-to-r from-[#ff6b1a]/15 to-[#f48c06]/10 border border-[#ff6b1a]/25 rounded-full px-4 py-1.5">
            <span className="text-sm">👋</span>
            <span className="text-sm font-semibold text-[#cc5500]">
          {"Welcome back! Good to see you again."}
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 rounded-xl border border-gray-200 bg-gray-50 p-1 mb-1 gap-1">
          {(["trainer", "admin", "enterprise", "gymowner"] as Tab[]).map(t => (
            <button
              key={t}
              onClick={() => { setTab(t); setError(""); }}
              className={`py-2.5 rounded-lg text-[10px] font-black tracking-wide uppercase transition-all leading-none ${
                tab === t
                  ? "bg-[#ff6b1a] text-white shadow-md shadow-[#ff6b1a]/30"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {TAB_CONFIG[t].label}
            </button>
          ))}
        </div>

        {/* Role subtitle */}
        <div className="text-center mb-5">
          <span className="text-[10px] font-bold tracking-[0.2em] text-gray-400 uppercase">{cfg.subtitle}</span>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          {tab !== "admin" && <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1.5">Username</label>
            <input
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={e => setUsername(e.target.value)}
              className="w-full h-[58px] border border-gray-200 rounded-xl px-4 bg-white text-[15px] font-medium text-gray-900 placeholder:text-gray-400 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/[0.12] focus:border-[#ff6b1a] transition-all duration-200"
              placeholder="Enter your username"
            />
          </div>}

          {tab !== "admin" && <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1.5">Password</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300">
                <Lock className="w-4 h-4" />
              </span>
              <input
                type={showPw ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full h-[58px] border border-gray-200 rounded-xl pl-9 pr-11 bg-white text-[15px] font-medium text-gray-900 placeholder:text-gray-400 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/[0.12] focus:border-[#ff6b1a] transition-all duration-200"
                placeholder="Enter your password"
              />
              <button
                type="button"
                onClick={() => setShowPw(s => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>}

          {tab === "admin" && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1.5">
                {founderCodeSent ? "One-time code" : "Passwordless sign-in"}
              </label>
              {founderCodeSent ? (
                <>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={founderCode}
                    onChange={e => setFounderCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="w-full h-[58px] border border-gray-200 rounded-xl px-4 bg-white text-center text-xl tracking-[0.45em] font-bold text-gray-900 placeholder:text-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/[0.12] focus:border-[#ff6b1a]"
                    placeholder="000000"
                  />
                  <p className="mt-2 text-center text-[11px] text-gray-400">
                    Check your verified Founder email. The code expires in 10 minutes.
                  </p>
                </>
              ) : (
                <div className="rounded-xl border border-[#ff6b1a]/20 bg-[#ff6b1a]/5 px-4 py-4 text-center text-sm text-gray-600">
                  We will email a one-time code to the verified Founder address.
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              <p className="text-xs text-red-600 text-center">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#ff6b1a] hover:bg-[#e55e10] active:bg-[#d45510] text-white font-black py-3.5 rounded-xl text-xs tracking-widest uppercase transition-all disabled:opacity-60 flex items-center justify-center gap-2 shadow-lg shadow-[#ff6b1a]/25 mt-2"
          >
            {loading ? (
              <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Authenticating…</>
            ) : (
              <>
                {tab === "admin"
                  ? founderCodeSent ? "VERIFY CODE" : "EMAIL ME A SIGN-IN CODE"
                  : cfg.btnText}
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
          {tab === "admin" && founderCodeSent && (
            <button
              type="button"
              onClick={() => { setFounderCodeSent(false); setFounderCode(""); setError(""); }}
              className="w-full text-xs text-[#ff6b1a] hover:underline font-semibold"
            >
              Request a new code
            </button>
          )}
        </form>

        {/* Secondary link */}
        <div className="mt-4 text-center">
          <button
            onClick={() => setShowOnboarding(true)}
            className="text-xs text-[#ff6b1a] hover:underline font-semibold transition-colors"
          >
            {cfg.applyText}
          </button>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center">
          <p className="text-[10px] font-bold tracking-[0.15em] text-gray-300 uppercase">
            Restricted Access · Authorized Personnel Only
          </p>
        </div>
      </div>
    </div>
  );
}
