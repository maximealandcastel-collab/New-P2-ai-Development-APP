import { createContext, useContext, useState, ReactNode } from "react";
import { P2P_API_BASE } from "@/lib/p2pApi";

export type Role = "admin" | "superadmin" | "facilityadmin" | "trainer" | "patient" | "director" | "gymowner";

export interface User {
  id: string;
  name: string;
  role: Role;
  roleLabel: string;
  facility?: string;
  gymId?: string;
  gymName?: string;
  email: string;
  isFounder?: boolean;
  accessExpiresAt?: string;
}

interface AuthContextType {
  user: User | null;
  login: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  requestFounderCode: () => Promise<{ ok: boolean; error?: string }>;
  loginFounder: (code: string) => Promise<{ ok: boolean; error?: string }>;
  loginDirect: (user: User) => void;
  logout: () => void;
}

const GYMOWNER_SESSION_KEY = "p2p_gymowner_session";
const P2P_TOKEN_KEY = "p2p_backend_jwt";
const API_ADMIN_TOKEN_KEY = "p2p_admin_token";

const AuthContext = createContext<AuthContextType | null>(null);

const getApiBase = () => "/api";

function saveGymOwnerSession(u: User) {
  if (u.role === "gymowner") {
    localStorage.setItem(GYMOWNER_SESSION_KEY, JSON.stringify(u));
  }
}

function clearGymOwnerSession() {
  localStorage.removeItem(GYMOWNER_SESSION_KEY);
}

function loadGymOwnerSession(): User | null {
  try {
    const stored = JSON.parse(localStorage.getItem(GYMOWNER_SESSION_KEY) || "null") as User | null;
    if (!stored || stored.role !== "gymowner") return null;
    if (stored.accessExpiresAt && new Date(stored.accessExpiresAt) <= new Date()) {
      clearGymOwnerSession();
      return null;
    }
    return stored;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    try {
      clearGymOwnerSession();
      if (
        !sessionStorage.getItem(P2P_TOKEN_KEY) &&
        !sessionStorage.getItem(API_ADMIN_TOKEN_KEY)
      ) return null;
      const sessionUser = JSON.parse(sessionStorage.getItem("p2p_user") || "null") as User | null;
      return sessionUser ?? null;
    } catch {
      return null;
    }
  });

  const login = async (username: string, password: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`${P2P_API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: username.trim(), password }),
      });
      const data = await res.json();
      const loginData = data.data;
      if (res.ok && data.success !== false && loginData?.token && loginData?.user) {
        const role = loginData.user.role as Role;
        const p2pUser: User = {
          id: String(loginData.user._id || loginData.user.id),
          name: [loginData.user.firstName, loginData.user.lastName].filter(Boolean).join(" ") || loginData.user.email,
          role,
          roleLabel: role === "admin" ? "Admin" : role === "trainer" ? "Trainer / Staff" : role,
          email: loginData.user.email,
          isFounder: role === "admin",
        };
        sessionStorage.setItem(P2P_TOKEN_KEY, loginData.token);
        setUser(p2pUser);
        sessionStorage.setItem("p2p_user", JSON.stringify(p2pUser));
        return { ok: true };
      }
      return { ok: false, error: data.message || data.error || "P2P backend rejected these credentials." };
    } catch {
      return { ok: false, error: "P2P backend is unavailable. Please try again." };
    }
  };

  const requestFounderCode = async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`${getApiBase()}/admin/request-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      return res.ok && data.success
        ? { ok: true }
        : { ok: false, error: data.error || "Could not send a sign-in code." };
    } catch {
      return { ok: false, error: "Founder Console is unavailable. Please try again." };
    }
  };

  const loginFounder = async (code: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`${getApiBase()}/admin/verify-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.token) {
        const founderUser: User = {
          id: "founder",
          name: "Founder",
          role: "admin",
          roleLabel: "Founder",
          email: "",
          isFounder: true,
        };
        sessionStorage.removeItem(P2P_TOKEN_KEY);
        sessionStorage.setItem(API_ADMIN_TOKEN_KEY, data.token);
        sessionStorage.setItem("p2p_user", JSON.stringify(founderUser));
        setUser(founderUser);
        return { ok: true };
      }
      return { ok: false, error: data.error || "Founder Console rejected these credentials." };
    } catch {
      return { ok: false, error: "Founder Console is unavailable. Please try again." };
    }
  };

  const loginDirect = (u: User) => {
    setUser(u);
    sessionStorage.setItem("p2p_user", JSON.stringify(u));
    // Do NOT persist to localStorage here — only the explicit "Save my login"
    // checkbox on the gym owner sign-in tab triggers a 14-day session.
    // This prevents auto-login on next visit after demo account creation.
  };

  const logout = () => {
    setUser(null);
    sessionStorage.removeItem("p2p_user");
    sessionStorage.removeItem(P2P_TOKEN_KEY);
    sessionStorage.removeItem(API_ADMIN_TOKEN_KEY);
    clearGymOwnerSession();
  };

  return <AuthContext.Provider value={{ user, login, requestFounderCode, loginFounder, loginDirect, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}
