/** Canonical P2P backend origin. API-server calls must not use this value. */
export const P2P_API_BASE =
  import.meta.env.VITE_P2P_API_BASE_URL ||
  import.meta.env.VITE_P2P_BACKEND_URL ||
  "https://fit-tech-ai.replit.app/api/v1";