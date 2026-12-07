import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { lazy, Suspense, useEffect } from "react";
import { track } from "@/hooks/useAnalytics";

const P2BotWidget = lazy(() => import("@/components/P2BotWidget"));
const EmailCapturePopup = lazy(() => import("@/components/EmailCapturePopup"));

const Home = lazy(() => import("@/pages/Home"));
const PlatformPage = lazy(() => import("@/pages/PlatformPage"));
const FeaturesPage = lazy(() => import("@/pages/FeaturesPage"));
const CoachAppPage = lazy(() => import("@/pages/CoachAppPage"));
const ClientAppPage = lazy(() => import("@/pages/ClientAppPage"));
const SignInPage = lazy(() => import("@/pages/SignInPage"));
const ApiDocsPage = lazy(() => import("@/pages/ApiDocsPage"));
const AboutPage = lazy(() => import("@/pages/AboutPage"));
const PrivacyPage = lazy(() => import("@/pages/PrivacyPage"));
const TermsPage = lazy(() => import("@/pages/TermsPage"));
const ContactPage = lazy(() => import("@/pages/ContactPage"));
const NotFound = lazy(() => import("@/pages/not-found"));
const AffiliateStatsPage = lazy(() => import("@/pages/AffiliateStatsPage"));
const EnrollPage = lazy(() => import("@/pages/EnrollPage"));
const TrialDashboardPage = lazy(() => import("@/pages/TrialDashboardPage"));
const TrainersPage = lazy(() => import("@/pages/TrainersPage"));

const queryClient = new QueryClient();

const API = import.meta.env.BASE_URL?.replace(/\/p2p-website\/?$/, "") || "";

function PageTracker() {
  const [location] = useLocation();
  useEffect(() => { track("page_view", { path: location }); }, [location]);
  return null;
}

// Fires on mount — detects ?ref=AFFCODE in URL, stores in sessionStorage, tracks click
function AffiliateRefTracker() {
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get("ref")?.trim().toUpperCase();
      if (!ref) return;
      // Store for onboarding passthrough
      sessionStorage.setItem("affiliate_ref", ref);
      // Fire click tracking (fire-and-forget)
      fetch(`${API}/api/affiliates/track-click`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: ref }),
      }).catch(() => {});
    } catch {}
  }, []);
  return null;
}

function RedirectToFounderConsole() {
  useEffect(() => {
    window.location.replace(`${import.meta.env.BASE_URL}sign-in`);
  }, []);
  return null;
}

function Router() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <PageTracker />
      <AffiliateRefTracker />
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/pricing" component={Home} />
        <Route path="/platform" component={PlatformPage} />
        <Route path="/features" component={FeaturesPage} />
        <Route path="/coach-app" component={CoachAppPage} />
        <Route path="/client-app" component={ClientAppPage} />
        <Route path="/sign-in" component={SignInPage} />
        <Route path="/developers" component={ApiDocsPage} />
        <Route path="/about" component={AboutPage} />
        <Route path="/privacy" component={PrivacyPage} />
        <Route path="/terms" component={TermsPage} />
        <Route path="/contact" component={ContactPage} />
        <Route path="/affiliate-stats" component={AffiliateStatsPage} />
        <Route path="/enroll" component={() => <EnrollPage />} />
        <Route path="/enroll/monthly" component={() => <EnrollPage defaultPlan="three_months" />} />
        <Route path="/enroll/annual" component={() => <EnrollPage defaultPlan="annual" />} />
        <Route path="/enroll/trial" component={() => <EnrollPage defaultPlan="trial_access" />} />
        <Route path="/enroll/enterprise-core" component={() => <EnrollPage defaultPlan="enterprise_core" />} />
        <Route path="/enroll/enterprise-elite" component={() => <EnrollPage defaultPlan="enterprise_elite" />} />
        <Route path="/trial" component={TrialDashboardPage} />
        <Route path="/trainers" component={TrainersPage} />
        <Route path="/admin" component={RedirectToFounderConsole} />
        <Route path="/founder-admin" component={RedirectToFounderConsole} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
          <Suspense fallback={null}>
            <P2BotWidget />
            <EmailCapturePopup />
          </Suspense>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
