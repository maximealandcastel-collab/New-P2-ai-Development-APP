import { useState, useEffect, useCallback, useRef } from "react";
import { requireApiAuth } from "@/lib/apiAuth";

export type Range = "day" | "week" | "month" | "year";

export interface MetricsOverview {
  totalUsers: number;
  todaySignups: number;
  weekSignups: number;
  monthSignups: number;
  verifiedUsers: number;
  unverifiedUsers: number;
  activeSubscriptions: number;
  adminBypassUsers: number;
}

export interface RoleBreakdown {
  role: string;
  count: number;
}

export interface SubscriptionBreakdown {
  tier: string;
  count: number;
}

export interface DailySignup {
  date: string;
  count: number;
}

export interface RecentUser {
  _id: string;
  email: string;
  role: string;
  isVerified: boolean;
  subscriptionTier: string;
  createdAt: string;
  subscriptionEndDate?: string;
}

export interface V1MetricsData {
  overview: MetricsOverview;
  roleBreakdown: RoleBreakdown[];
  subscriptionBreakdown: SubscriptionBreakdown[];
  dailySignups: DailySignup[];
  recentUsers: RecentUser[];
}

export interface DashSummary {
  total_website_events: number;
  total_app_events: number;
  website_events_today: number;
  app_events_today: number;
  total_workouts: number;
  avg_workout_duration_mins: number;
  total_calories_burned: number;
}

export interface EventCount {
  event_type: string;
  count: string;
}

export interface PlatformCount {
  platform: string;
  count: string;
}

export interface RecentWebsiteEvent {
  event_type: string;
  page: string;
  email: string | null;
  created_at: string;
}

export interface RecentAppEvent {
  event_type: string;
  user_id: string;
  platform: string;
  app_version: string | null;
  created_at: string;
}

export interface DailyCount {
  day: string;
  count: string;
}

export interface PurchaseLocation {
  state: string | null;
  city: string | null;
  buyer_type: "user" | "gym";
  purchases: number | string;
  revenue_cents: number | string;
}

export interface DashData {
  summary: DashSummary;
  current?: Record<string, number | string>;
  previous?: Record<string, number | string>;
  website_events: EventCount[];
  app_events: EventCount[];
  platforms: PlatformCount[];
  app_versions: any[];
  recent_website: RecentWebsiteEvent[];
  recent_app: RecentAppEvent[];
  daily_app: DailyCount[];
  daily_saas: DailyCount[];
  purchase_locations?: PurchaseLocation[];
  purchase_location_source?: string;
}

export interface AnalyticsData {
  v1: V1MetricsData | null;
  dash: DashData | null;
}

import { P2P_API_BASE } from "@/lib/p2pApi";
const V1_URL = `${P2P_API_BASE}/admin/metrics`;
const DASH_URL = "/api/analytics/dashboard";

export function useAnalytics() {
  const [range, setRange] = useState<Range>("month");
  const [data, setData] = useState<AnalyticsData>({ v1: null, dash: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchId = useRef(0);

  const loadData = useCallback(async (currentRange: Range) => {
    const id = ++fetchId.current;
    setLoading(true);
    setError(null);

    try {
      const [v1Res, dashRes] = await Promise.allSettled([
        fetch(V1_URL, { headers: requireApiAuth() }),
        fetch(`${DASH_URL}?range=${currentRange}`)
      ]);

      if (id !== fetchId.current) return;

      let v1Data = data.v1;
      let dashData = null;

      if (v1Res.status === "fulfilled" && v1Res.value.ok) {
        const json = await v1Res.value.json();
        if (json.success) {
          v1Data = json.data;
        }
      }

      if (dashRes.status === "fulfilled" && dashRes.value.ok) {
        dashData = await dashRes.value.json();
      }

      if (!v1Data && !dashData) {
        throw new Error("Failed to load analytics data.");
      }

      setData({ v1: v1Data, dash: dashData });
    } catch (err: any) {
      if (id === fetchId.current) {
        setError(err.message || "An error occurred.");
      }
    } finally {
      if (id === fetchId.current) {
        setLoading(false);
      }
    }
  }, [data.v1]);

  useEffect(() => {
    loadData(range);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  return {
    range,
    setRange,
    data,
    loading,
    error,
    refresh: () => loadData(range)
  };
}