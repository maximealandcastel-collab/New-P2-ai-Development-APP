import { useState, ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useAuth, Role } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useGym } from "@/context/GymContext";
import {
  LayoutDashboard, Users, Brain, UserCheck, BarChart3, Building2,
  Dumbbell, MessageSquare, DollarSign, HeartPulse, CalendarCheck,
  Sun, Moon, LogOut, Menu, X, Shield, Activity, ChevronRight,
  Bell, CalendarRange, ClipboardCheck, TrendingUp, Crown, Settings2,
  Zap, Send, QrCode, Tag, Smartphone, Layers
} from "lucide-react";

/** Emits a custom event so Overview.tsx can switch to the users tab */
function emitViewSwitch(side: "user" | "admin") {
  window.dispatchEvent(new CustomEvent("p2p:viewSwitch", { detail: { side } }));
}

interface NavItem {
  label: string;
  path: string;
  icon: ReactNode;
  dividerBefore?: boolean;
}

const NAV: Record<Role, NavItem[]> = {
  admin: [
    { label: "Platform Overview", path: "/", icon: <LayoutDashboard className="w-4 h-4" /> },
    { label: "Facilities", path: "/facilities", icon: <Building2 className="w-4 h-4" /> },
    { label: "Analytics", path: "/analytics", icon: <Smartphone className="w-4 h-4" /> },
  ],
  superadmin: [
    { label: "Platform Overview", path: "/", icon: <LayoutDashboard className="w-4 h-4" /> },
    { label: "Facilities", path: "/facilities", icon: <Building2 className="w-4 h-4" /> },
    { label: "Lead Magnet Engine", path: "/lead-magnet", icon: <Zap className="w-4 h-4" />, dividerBefore: true },
    { label: "Mobile App Users", path: "/analytics", icon: <Smartphone className="w-4 h-4" /> },
    { label: "Billing", path: "/billing", icon: <DollarSign className="w-4 h-4" />, dividerBefore: true },
    { label: "Audit Logs", path: "/audit", icon: <Shield className="w-4 h-4" /> },
  ],
  director: [
    { label: "Lead Magnet Engine", path: "/lead-magnet", icon: <Zap className="w-4 h-4" /> },
    { label: "Campaigns", path: "/campaigns", icon: <Send className="w-4 h-4" /> },
  ],
  facilityadmin: [
    { label: "Dashboard", path: "/", icon: <LayoutDashboard className="w-4 h-4" /> },
    { label: "Patients", path: "/patients", icon: <Users className="w-4 h-4" /> },
    { label: "Care Plans", path: "/care-plans", icon: <ClipboardCheck className="w-4 h-4" /> },
    { label: "PT Library", path: "/pt-library", icon: <HeartPulse className="w-4 h-4" /> },
    { label: "Scheduling", path: "/scheduling", icon: <CalendarRange className="w-4 h-4" />, dividerBefore: true },
    { label: "AI Analysis", path: "/ai-analysis", icon: <Brain className="w-4 h-4" /> },
    { label: "Staff", path: "/staff", icon: <UserCheck className="w-4 h-4" /> },
    { label: "Reports", path: "/reports", icon: <TrendingUp className="w-4 h-4" /> },
  ],
  trainer: [
    { label: "Dashboard", path: "/", icon: <LayoutDashboard className="w-4 h-4" /> },
    { label: "My Clients", path: "/clients", icon: <Users className="w-4 h-4" /> },
    { label: "Sessions", path: "/sessions", icon: <CalendarCheck className="w-4 h-4" /> },
    { label: "Revenue", path: "/revenue", icon: <DollarSign className="w-4 h-4" />, dividerBefore: true },
    { label: "Messages", path: "/messages", icon: <MessageSquare className="w-4 h-4" /> },
  ],
  patient: [
    { label: "My Dashboard", path: "/", icon: <LayoutDashboard className="w-4 h-4" /> },
    { label: "Workout Plan", path: "/workout", icon: <Dumbbell className="w-4 h-4" /> },
    { label: "Progress", path: "/progress", icon: <Activity className="w-4 h-4" /> },
    { label: "Meal Plan", path: "/meals", icon: <HeartPulse className="w-4 h-4" />, dividerBefore: true },
    { label: "Messages", path: "/messages", icon: <MessageSquare className="w-4 h-4" /> },
  ],
  gymowner: [
    { label: "Dashboard", path: "/", icon: <LayoutDashboard className="w-4 h-4" /> },
    { label: "Members", path: "/members", icon: <Users className="w-4 h-4" /> },
    { label: "Access Codes", path: "/codes", icon: <QrCode className="w-4 h-4" /> },
    { label: "Analytics", path: "/analytics", icon: <BarChart3 className="w-4 h-4" />, dividerBefore: true },
    { label: "Support", path: "/messages", icon: <MessageSquare className="w-4 h-4" /> },
  ],
};

const ROLE_PILL: Record<Role, string> = {
  admin: "bg-[#FF6B00]/10 text-[#FF6B00] border border-[#FF6B00]/20",
  superadmin: "bg-[#FF6B00]/10 text-[#FF6B00] border border-[#FF6B00]/20",
  director: "bg-orange-500/10 text-orange-400 border border-orange-500/20",
  facilityadmin: "bg-[#ff6b1a]/10 text-[#ff6b1a] border border-[#ff6b1a]/20",
  trainer: "bg-green-500/10 text-green-400 border border-green-500/20",
  patient: "bg-[#ff6b1a]/10 text-[#ff6b1a] border border-[#ff6b1a]/20",
  gymowner: "bg-[#ff6b1a]/10 text-[#ff6b1a] border border-[#ff6b1a]/20",
};

const BASE = import.meta.env.BASE_URL;

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const { gymData } = useGym();
  const [location] = useLocation();
  if (!user) return null;

  const moduleType = localStorage.getItem("p2p_module_type") ?? "medical";

  const founderNav: NavItem[] = [
    { label: "Platform Overview", path: "/", icon: <LayoutDashboard className="w-4 h-4" /> },
    { label: "Facilities", path: "/facilities", icon: <Building2 className="w-4 h-4" /> },
    { label: "Lead Magnet Engine", path: "/lead-magnet", icon: <Zap className="w-4 h-4" />, dividerBefore: true },
    { label: "Analytics", path: "/analytics", icon: <BarChart3 className="w-4 h-4" /> },
    { label: "Promo Codes", path: "/promo-codes", icon: <Tag className="w-4 h-4" />, dividerBefore: true },
    { label: "Affiliates", path: "/affiliates", icon: <Users className="w-4 h-4" /> },
    { label: "Billing", path: "/billing", icon: <DollarSign className="w-4 h-4" /> },
    { label: "Audit Logs", path: "/audit", icon: <Shield className="w-4 h-4" /> },
    { label: "Messages", path: "/messages", icon: <MessageSquare className="w-4 h-4" />, dividerBefore: true },
  ];

  const navItems = (user.isFounder ? founderNav : NAV[user.role]).map(item =>
    user.role === "facilityadmin" && item.label === "Patients" && moduleType === "fitness"
      ? { ...item, label: "Clients" }
      : item
  );

  return (
    <div className="flex flex-col h-full">
      {/* Branding */}
      <div className="px-4 py-5 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <button
            onClick={logout}
            title="Sign out"
            className="flex-shrink-0 rounded-lg hover:ring-2 hover:ring-[#ff6b1a]/40 transition-all focus:outline-none"
          >
            {gymData?.branding?.symbol ? (
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center text-lg leading-none"
                style={{ backgroundColor: gymData.branding.primaryColor }}
              >
                {gymData.branding.symbol}
              </div>
            ) : (
              <img src={`${BASE}p2p-logo.png`} alt="P2P FitTech AI — click to sign out" className="w-8 h-8 rounded-lg object-cover" />
            )}
          </button>
          <div className="min-w-0">
            <div className="font-bold text-[13px] text-sidebar-foreground leading-tight truncate">
              {(user.isFounder || user.role === "superadmin") ? "P2P Enterprises" : (gymData?.gymName || "P2P FitTech AI")}
            </div>
            {(user.isFounder || user.role === "superadmin") ? (
              <div className="text-[10px] text-[#ff6b1a] font-semibold truncate">Admin Panel</div>
            ) : gymData?.branding?.tagline ? (
              <div className="text-[10px] font-semibold truncate" style={{ color: gymData.branding.primaryColor }}>
                {gymData.branding.tagline.split("\n")[0]}
              </div>
            ) : gymData?.gymName ? (
              <div className="text-[10px] text-[#ff6b1a] font-semibold truncate">{gymData.gymName}</div>
            ) : (
              <div className="text-[10px] text-muted-foreground truncate">Enterprise Portal</div>
            )}
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-2.5 overflow-y-auto space-y-0.5">
        {navItems.map((item, i) => {
          const active = location === item.path;
          return (
            <div key={item.path}>
              {item.dividerBefore && i > 0 && <div className="border-t border-sidebar-border mx-1 my-2" />}
              <Link href={item.path} onClick={onNavigate}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-all group ${
                  active
                    ? "bg-[#ff6b1a] text-white shadow-sm"
                    : "text-muted-foreground hover:text-sidebar-foreground hover:bg-white/5 dark:hover:bg-white/5"
                }`}>
                <span className={active ? "text-white" : "text-muted-foreground group-hover:text-sidebar-foreground transition-colors"}>{item.icon}</span>
                <span className="flex-1 leading-none">{item.label}</span>
                {active && <ChevronRight className="w-3.5 h-3.5 opacity-60 flex-shrink-0" />}
              </Link>
            </div>
          );
        })}
      </nav>

      {/* Back to main website */}
      <div className="px-2.5 pb-1">
        <a
          href="/p2p-website/"
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-medium text-muted-foreground hover:text-[#ff6b1a] hover:bg-[#ff6b1a]/5 transition-all group"
        >
          <span className="text-base leading-none">🏠</span>
          <span className="flex-1 leading-none">Back to Website</span>
        </a>
      </div>

      {/* Gym Settings — non-founder only */}
      {!user.isFounder && (
        <div className="px-2.5 pb-1">
          <Link href="/gym-settings" onClick={onNavigate}
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-all group ${
              location === "/gym-settings"
                ? "bg-[#ff6b1a] text-white shadow-sm"
                : "text-muted-foreground hover:text-sidebar-foreground hover:bg-white/5 dark:hover:bg-white/5"
            }`}>
            <Settings2 className={`w-4 h-4 ${location === "/gym-settings" ? "text-white" : "text-muted-foreground group-hover:text-sidebar-foreground"}`} />
            <span className="flex-1 leading-none">Gym Settings</span>
          </Link>
        </div>
      )}

      {/* User section */}
      <div className="border-t border-sidebar-border p-3">
        <div className="flex items-center gap-2.5 px-2 py-2 mb-1">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
            user.isFounder
              ? "bg-amber-500/20 border border-amber-400/40"
              : "bg-[#ff6b1a]/15 border border-[#ff6b1a]/20"
          }`}>
            {user.isFounder
              ? <Crown className="w-4 h-4 text-amber-500" />
              : <span className="text-[#ff6b1a] font-bold text-xs">{user.name.charAt(0)}</span>
            }
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold text-sidebar-foreground truncate leading-tight">{user.name}</div>
            {user.isFounder
              ? <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-400/30">
                  <Crown className="w-2.5 h-2.5" /> FOUNDER
                </span>
              : <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${ROLE_PILL[user.role]}`}>{user.roleLabel.toUpperCase()}</span>
            }
          </div>
        </div>
        <button onClick={logout}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] text-muted-foreground hover:text-destructive hover:bg-destructive/8 transition-all">
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"admin" | "user">("user");

  function switchView(side: "admin" | "user") {
    setViewMode(side);
    emitViewSwitch(side);
  }

  if (!user) return null;

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-[220px] flex-col bg-sidebar border-r border-sidebar-border flex-shrink-0 sticky top-0 h-screen overflow-y-auto">
        <SidebarContent />
      </aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 bg-sidebar flex flex-col z-10 shadow-2xl">
            <button onClick={() => setSidebarOpen(false)}
              className="absolute top-4 right-4 w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
            <SidebarContent onNavigate={() => setSidebarOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="h-[52px] border-b border-border bg-background/80 backdrop-blur-sm flex items-center px-4 gap-3 flex-shrink-0 sticky top-0 z-10">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground">
            <Menu className="w-4 h-4" />
          </button>

          {/* Facility breadcrumb */}
          <div className="flex-1 flex items-center gap-2">
            {user.facility && (
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground border border-border rounded-lg px-2.5 py-1">
                <Building2 className="w-3 h-3" />
                <span className="font-medium">{user.facility}</span>
              </div>
            )}
          </div>

          {/* User | Admin view toggle — superadmin / founder only */}
          {(user.isFounder || user.role === "superadmin") && (
            <div
              className="flex rounded-xl p-0.5 gap-0.5"
              style={{ background: "var(--muted)", border: "1px solid var(--border)" }}
            >
              {(["user", "admin"] as const).map(side => (
                <button
                  key={side}
                  onClick={() => switchView(side)}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all"
                  style={viewMode === side
                    ? { background: "#ff6b1a", color: "#fff", boxShadow: "0 1px 8px rgba(255,107,26,0.4)" }
                    : { color: "var(--muted-foreground)" }}
                >
                  {side === "user" ? <><Users className="w-3 h-3" />User</> : <><Layers className="w-3 h-3" />Admin</>}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button className="w-8 h-8 rounded-lg border border-border hover:bg-accent flex items-center justify-center text-muted-foreground transition-colors relative">
              <Bell className="w-4 h-4" />
              <div className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#ff6b1a]" />
            </button>
            <button onClick={toggleTheme}
              className="w-8 h-8 rounded-lg border border-border hover:bg-accent flex items-center justify-center text-muted-foreground transition-colors">
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={logout}
              title="Sign out"
              className="w-8 h-8 rounded-full bg-[#ff6b1a]/10 border border-[#ff6b1a]/20 flex items-center justify-center hover:bg-[#ff6b1a]/25 hover:border-[#ff6b1a]/50 transition-all"
            >
              <span className="text-[#ff6b1a] font-bold text-xs">{user.name.charAt(0)}</span>
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto min-h-0">
          {children}
        </main>
      </div>
    </div>
  );
}
