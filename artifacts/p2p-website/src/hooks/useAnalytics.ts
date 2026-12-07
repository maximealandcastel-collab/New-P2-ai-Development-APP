const API_BASE = import.meta.env.VITE_API_URL ?? "/api";

export function track(event_type: string, props?: Record<string, unknown>) {
  const page = window.location.pathname;
  fetch(`${API_BASE}/analytics/saas`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event_type, page, metadata: props ?? {} }),
  }).catch(() => {});
}

export function useAnalytics() {
  return { track };
}
