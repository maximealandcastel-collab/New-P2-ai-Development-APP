import { Component, ErrorInfo, ReactNode, useEffect, useRef, useState } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { GymProvider, useGym } from "@/context/GymContext";
import AppShell from "@/components/layout/AppShell";
import EntryScreen from "@/pages/EntryScreen";
import P2BotWidget from "@/components/P2BotWidget";
import GymOnboardingWizard from "@/pages/GymOnboardingWizard";
import EnterpriseLicenseConfirm from "@/pages/EnterpriseLicenseConfirm";
import Overview from "@/pages/superadmin/Overview";
import AppUsersDashboard from "@/pages/superadmin/AppUsersDashboard";
import FacilitiesPage from "@/pages/superadmin/FacilitiesPage";
import LeadMagnetEngine from "@/pages/superadmin/LeadMagnetEngine";
import FacilityDashboard from "@/pages/facilityadmin/FacilityDashboard";
import AIAnalysis from "@/pages/facilityadmin/AIAnalysis";
import PatientsPage from "@/pages/facilityadmin/PatientsPage";
import StaffPage from "@/pages/facilityadmin/StaffPage";
import ReportsPage from "@/pages/facilityadmin/ReportsPage";
import SchedulingPage from "@/pages/facilityadmin/SchedulingPage";
import CompliancePage from "@/pages/facilityadmin/CompliancePage";
import TrainerDashboard from "@/pages/trainer/TrainerDashboard";
import EmployeeDashboard from "@/pages/trainer/EmployeeDashboard";
import KeithDashboard from "@/pages/superadmin/KeithDashboard";
import NDAGate, { hasAcceptedNDA } from "@/components/NDAGate";
import PromoCodesAdmin from "@/pages/superadmin/PromoCodesAdmin";
import AffiliatesModule from "@/pages/superadmin/AffiliatesModule";
import GymOwnerDashboard from "@/pages/gymowner/GymOwnerDashboard";
import PatientDashboard from "@/pages/patient/PatientDashboard";
import PlaceholderPage from "@/pages/PlaceholderPage";
import AppHomePreview from "@/pages/AppHomePreview";


const queryClient = new QueryClient();

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  retryKey: number;
}

/**
 * A render error in a dashboard module should never leave the portal as a
 * blank white page. Keep this boundary above the providers so errors from
 * authentication, routing, or a page are all diagnosable and recoverable.
 */
class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null, retryKey: 0 };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[P2P portal] unrecoverable render error", {
      error,
      componentStack: info.componentStack,
      path: window.location.pathname,
    });
  }

  private retry = () => {
    this.setState(prev => ({
      hasError: false,
      error: null,
      retryKey: prev.retryKey + 1,
    }));
  };

  private reload = () => window.location.reload();

  render() {
    if (this.state.hasError) {
      const message = this.state.error?.message || "An unexpected dashboard error occurred.";
      return (
        <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
          <section className="w-full max-w-lg rounded-2xl border border-red-200 dark:border-red-900 bg-card p-8 text-center shadow-lg">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400">
              <span className="text-xl font-black">!</span>
            </div>
            <h1 className="text-xl font-black">The portal could not load this view</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Your session and data are safe. Try the view again or reload the portal.
            </p>
            <p className="mt-4 rounded-lg bg-muted/50 px-3 py-2 text-left text-xs text-muted-foreground break-words">
              {message}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={this.retry}
                className="rounded-lg bg-[#ff6b1a] px-4 py-2 text-sm font-bold text-white hover:bg-[#e85e10]"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={this.reload}
                className="rounded-lg border border-border px-4 py-2 text-sm font-bold hover:bg-muted"
              >
                Reload portal
              </button>
            </div>
          </section>
        </main>
      );
    }

    return <div key={this.state.retryKey}>{this.props.children}</div>;
  }
}

function RedirectTo({ path }: { path: string }) {
  const [, setLocation] = useLocation();
  useEffect(() => { setLocation(path); }, [path, setLocation]);
  return null;
}

interface DemoInfo { accountType: string; facilityName: string; }

function DemoVerifier({ onDemoVerified }: { onDemoVerified: (info: DemoInfo) => void }) {
  const verified = useRef(false);
  useEffect(() => {
    if (verified.current) return;
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    const founderBypass = params.get("founder_bypass");
    const isDemo = params.get("demo") === "success";
    if (!isDemo) return;
    verified.current = true;

    // FOUNDERP2 — free bypass
    if (founderBypass === "FOUNDERP2") {
      const alreadyAccepted = sessionStorage.getItem(`license_accepted_founder_bypass`);
      if (!alreadyAccepted) {
        onDemoVerified({
          accountType: params.get("account_type") || "FITNESS_MODE",
          facilityName: decodeURIComponent(params.get("facility_name") || ""),
        });
      }
      return;
    }

    // Payment verification is handled by Clover on the server.  Do not
    // contact a retired payment provider from the portal.
  }, [onDemoVerified]);
  return null;
}

function AppRoutes() {
  const { user, loginDirect } = useAuth();
  const { isSetupComplete } = useGym();
  const [pendingLicense, setPendingLicense] = useState<DemoInfo | null>(null);
  const [ndaAccepted, setNdaAccepted] = useState(0);

  const handleDemoVerified = (info: DemoInfo) => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    const alreadyAccepted = sessionId && sessionStorage.getItem(`license_accepted_${sessionId}`);
    if (!alreadyAccepted) setPendingLicense(info);
  };

  const handleLicenseAccepted = () => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    const founderBypass = params.get("founder_bypass");
    if (founderBypass === "FOUNDERP2") {
      sessionStorage.setItem(`license_accepted_founder_bypass`, "1");
    } else if (sessionId) {
      sessionStorage.setItem(`license_accepted_${sessionId}`, "1");
    }
    setPendingLicense(null);
    window.history.replaceState({}, "", window.location.pathname);

  };

  if (pendingLicense) {
    return (
      <EnterpriseLicenseConfirm
        accountType={pendingLicense.accountType}
        facilityName={pendingLicense.facilityName}
        onAccept={handleLicenseAccepted}
      />
    );
  }

  // Public page — no login required
  if (window.location.pathname.endsWith("/app-home")) return <AppHomePreview />;


  if (!user) return (
    <>
      <DemoVerifier onDemoVerified={handleDemoVerified} />
      <EntryScreen />
      <P2BotWidget />
    </>
  );

  if (!user.isFounder && user.role !== "director" && user.role !== "superadmin" && user.role !== "gymowner" && user.role !== "trainer" && !isSetupComplete) {
    return <GymOnboardingWizard onComplete={() => {}} />;
  }

  // Keith gets a fully isolated dashboard — no AppShell, no sidebar, no personal info leakage
  if (user.role === "trainer" && user.id === "emp_keith") {
    return <KeithDashboard />;
  }

  // NDA gate — founder and employee accounts must accept before entering.
  // Gym-owner customer accounts are exempt.
  void ndaAccepted;
  if (user.role !== "gymowner" && user.role !== "patient" && !hasAcceptedNDA(user.id)) {
    return <NDAGate onAccepted={() => setNdaAccepted(n => n + 1)} />;
  }

  return (
    <AppShell>
      <Switch>
        {user.isFounder && <>
          <Route path="/" component={Overview} />
          <Route path="/overview" component={Overview} />
          <Route path="/lead-magnet" component={LeadMagnetEngine} />
          <Route path="/facilities" component={FacilitiesPage} />
          <Route path="/promo-codes" component={PromoCodesAdmin} />
          <Route path="/affiliates" component={AffiliatesModule} />
          <Route path="/analytics" component={AppUsersDashboard} />
          <Route path="/billing"><PlaceholderPage title="Billing & Licensing" desc="Facility license management, PMPM billing, and invoicing." /></Route>
          <Route path="/audit"><PlaceholderPage title="Audit Logs" desc="Complete action log — every session timestamped and encrypted." /></Route>
          <Route path="/messages"><PlaceholderPage title="Messages & Support" desc="Direct messaging with facility admins and platform support." /></Route>
          <Route path="/gym-settings"><RedirectTo path="/" /></Route>
        </>}
        {(user.role === "superadmin" || user.role === "admin") && !user.isFounder && <>
          <Route path="/" component={Overview} />
          <Route path="/facilities" component={FacilitiesPage} />
          <Route path="/lead-magnet" component={LeadMagnetEngine} />
          <Route path="/analytics" component={AppUsersDashboard} />
          <Route path="/billing"><PlaceholderPage title="Billing & Licensing" desc="Facility license management, PMPM billing, and invoicing." /></Route>
          <Route path="/audit"><PlaceholderPage title="Audit Logs" desc="Complete action log — every session timestamped and encrypted." /></Route>
          <Route path="/gym-settings"><RedirectTo path="/" /></Route>
        </>}
        {user.role === "director" && <>
          <Route path="/" component={LeadMagnetEngine} />
          <Route path="/lead-magnet" component={LeadMagnetEngine} />
          <Route path="/campaigns"><PlaceholderPage title="Campaigns" desc="Email campaign history and performance." /></Route>
        </>}
        {user.role === "facilityadmin" && <>
          <Route path="/" component={FacilityDashboard} />
          <Route path="/patients" component={PatientsPage} />
          <Route path="/care-plans">{() => <PatientsPage defaultTab="care-plans" />}</Route>
          <Route path="/pt-library">{() => <PatientsPage defaultTab="pt-library" />}</Route>
          <Route path="/scheduling" component={SchedulingPage} />
          <Route path="/ai-analysis" component={AIAnalysis} />
          <Route path="/compliance" component={CompliancePage} />
          <Route path="/staff" component={StaffPage} />
          <Route path="/reports" component={ReportsPage} />
          <Route path="/gym-settings"><GymOnboardingWizard isSettings={true} onComplete={() => {}} /></Route>
        </>}
        {user.role === "trainer" && user.id !== "emp_keith" && <>
          <Route path="/" component={EmployeeDashboard} />
          <Route path="/clients"><PlaceholderPage title="My Clients" desc="Manage assigned client programs, session notes, and progress." /></Route>
          <Route path="/sessions"><PlaceholderPage title="Sessions" desc="Schedule and log therapy sessions." /></Route>
          <Route path="/revenue"><PlaceholderPage title="Revenue Dashboard" desc="Earnings breakdown, payout history, and session rates." /></Route>
          <Route path="/messages"><PlaceholderPage title="Messages" desc="Secure messaging with assigned patients." /></Route>
          <Route path="/gym-settings"><GymOnboardingWizard isSettings={true} onComplete={() => {}} /></Route>
        </>}
        {user.role === "patient" && <>
          <Route path="/" component={PatientDashboard} />
          <Route path="/workout"><PlaceholderPage title="Workout Plan" desc="Your AI-generated rehabilitation program with exercise guides." /></Route>
          <Route path="/progress"><PlaceholderPage title="Progress Tracker" desc="Adherence tracking, pain history, and mobility gains." /></Route>
          <Route path="/meals"><PlaceholderPage title="Nutrition Plan" desc="Condition-aware nutrition guidance aligned with your rehab program." /></Route>
          <Route path="/messages"><PlaceholderPage title="Messages" desc="Secure messaging with your care team." /></Route>
          <Route path="/gym-settings"><GymOnboardingWizard isSettings={true} onComplete={() => {}} /></Route>
        </>}
        {user.role === "gymowner" && <>
          <Route path="/" component={GymOwnerDashboard} />
          <Route path="/members"><PlaceholderPage title="Members" desc="Manage your gym members and their app access codes." /></Route>
          <Route path="/codes"><PlaceholderPage title="Access Codes" desc="Generate and distribute member access codes." /></Route>
          <Route path="/analytics"><PlaceholderPage title="Gym Analytics" desc="Member engagement, completion rates, and retention metrics." /></Route>
          <Route path="/messages"><PlaceholderPage title="Support" desc="Direct line to P2P FitTech AI support team." /></Route>
        </>}
        <Route><PlaceholderPage title="Page Not Found" desc="This page is not available in your access level." /></Route>
      </Switch>
    </AppShell>
  );
}

function App() {
  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <ThemeProvider>
            <AuthProvider>
              <GymProvider>
                <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
                  <AppRoutes />
                  <Toaster />
                </WouterRouter>
              </GymProvider>
            </AuthProvider>
          </ThemeProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}

export default App;
