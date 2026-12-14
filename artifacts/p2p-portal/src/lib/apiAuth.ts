/**
 * Return the server-issued session token used by the portal.
 * Never fall back to a shared key or fabricate credentials.
 */
export function requireApiAuth(): Record<string, string> {
  const token =
    sessionStorage.getItem("p2p_admin_token") ||
    sessionStorage.getItem("p2p_backend_jwt");
  if (!token) {
    throw new Error("Your authenticated session has expired. Please sign in again.");
  }
  return { Authorization: `Bearer ${token}` };
}