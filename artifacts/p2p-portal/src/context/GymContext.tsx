import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export interface Trainer {
  id: string;
  name: string;
  email: string;
  username: string;
}

export interface GymBranding {
  primaryColor: string;
  accentColor: string;
  tagline: string;
  symbol: string;
}

export interface GymData {
  gymName: string;
  managerName: string;
  managerEmail: string;
  trainers: Trainer[];
  branding: GymBranding | null;
  setupComplete: boolean;
  accountType?: string;
  facilitySize?: string;
  deliveryMode?: string;
  specialty?: string;
}

interface GymContextType {
  gymData: GymData | null;
  isSetupComplete: boolean;
  saveGymData: (data: GymData) => void;
  clearGymData: () => void;
  applyBranding: (branding: GymBranding) => void;
}

const STORAGE_KEY = "p2p_gym_setup";

const GymContext = createContext<GymContextType | null>(null);

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? { r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16) }
    : null;
}

// Only accept orange/amber family — reject purple, blue, etc.
// Orange: high red (>170), red dominates blue by 80+, low blue (<130)
function isOrangeFamilyColor(hex: string): boolean {
  const rgb = hexToRgb(hex);
  if (!rgb) return false;
  return rgb.r > 170 && rgb.r > rgb.b + 80 && rgb.b < 130;
}

function removeBrandCSS() {
  const el = document.getElementById("gym-brand-overrides");
  if (el) el.remove();
}

function injectBrandCSS(color: string) {
  const rgb = hexToRgb(color);
  if (!rgb) return;
  const { r, g, b } = rgb;

  let el = document.getElementById("gym-brand-overrides");
  if (!el) {
    el = document.createElement("style");
    el.id = "gym-brand-overrides";
    document.head.appendChild(el);
  }

  el.textContent = `
    /* ── solid color ── */
    .text-\\[\\#ff6b1a\\]                          { color: ${color} !important; }
    .hover\\:text-\\[\\#ff6b1a\\]:hover            { color: ${color} !important; }
    .bg-\\[\\#ff6b1a\\]                            { background-color: ${color} !important; }
    .hover\\:bg-\\[\\#ff6b1a\\]:hover              { background-color: ${color} !important; }
    .hover\\:bg-\\[\\#e55e10\\]:hover              { background-color: ${color} !important; }
    .active\\:bg-\\[\\#ff6b1a\\]:active            { background-color: ${color} !important; }
    .border-\\[\\#ff6b1a\\]                        { border-color: ${color} !important; }
    .hover\\:border-\\[\\#ff6b1a\\]:hover          { border-color: ${color} !important; }
    .focus\\:border-\\[\\#ff6b1a\\]:focus          { border-color: ${color} !important; }
    .from-\\[\\#ff6b1a\\]                          { --tw-gradient-from: ${color} !important; }

    /* ── opacity variants ── */
    .bg-\\[\\#ff6b1a\\]\\/5                        { background-color: rgba(${r},${g},${b},0.05) !important; }
    .bg-\\[\\#ff6b1a\\]\\/8                        { background-color: rgba(${r},${g},${b},0.08) !important; }
    .bg-\\[\\#ff6b1a\\]\\/10                       { background-color: rgba(${r},${g},${b},0.10) !important; }
    .bg-\\[\\#ff6b1a\\]\\/15                       { background-color: rgba(${r},${g},${b},0.15) !important; }
    .bg-\\[\\#ff6b1a\\]\\/20                       { background-color: rgba(${r},${g},${b},0.20) !important; }
    .bg-\\[\\#ff6b1a\\]\\/25                       { background-color: rgba(${r},${g},${b},0.25) !important; }
    .bg-\\[\\#ff6b1a\\]\\/30                       { background-color: rgba(${r},${g},${b},0.30) !important; }
    .dark\\:bg-\\[\\#ff6b1a\\]\\/15               { background-color: rgba(${r},${g},${b},0.15) !important; }
    .dark\\:bg-\\[\\#ff6b1a\\]\\/20               { background-color: rgba(${r},${g},${b},0.20) !important; }
    .hover\\:bg-\\[\\#ff6b1a\\]\\/5:hover          { background-color: rgba(${r},${g},${b},0.05) !important; }

    /* ── border opacity variants ── */
    .border-\\[\\#ff6b1a\\]\\/20                   { border-color: rgba(${r},${g},${b},0.20) !important; }
    .border-\\[\\#ff6b1a\\]\\/25                   { border-color: rgba(${r},${g},${b},0.25) !important; }
    .border-\\[\\#ff6b1a\\]\\/30                   { border-color: rgba(${r},${g},${b},0.30) !important; }
    .border-\\[\\#ff6b1a\\]\\/40                   { border-color: rgba(${r},${g},${b},0.40) !important; }
    .hover\\:border-\\[\\#ff6b1a\\]\\/40:hover     { border-color: rgba(${r},${g},${b},0.40) !important; }
    .dark\\:border-\\[\\#ff6b1a\\]\\/25            { border-color: rgba(${r},${g},${b},0.25) !important; }
    .dark\\:border-\\[\\#ff6b1a\\]\\/30            { border-color: rgba(${r},${g},${b},0.30) !important; }

    /* ── shadow / ring ── */
    .shadow-\\[\\#ff6b1a\\]\\/20                   { --tw-shadow-color: rgba(${r},${g},${b},0.20); }
    .focus\\:ring-\\[\\#ff6b1a\\]\\/30:focus       { --tw-ring-color: rgba(${r},${g},${b},0.30) !important; }

    /* ── text opacity variants ── */
    .text-\\[\\#ff6b1a\\]\\/10                     { color: rgba(${r},${g},${b},0.10) !important; }

    /* ── gradient ── */
    .dark\\:from-\\[\\#ff6b1a\\]\\/30             { --tw-gradient-from: rgba(${r},${g},${b},0.30) !important; }
    .dark\\:via-\\[\\#e85d04\\]\\/15              { --tw-gradient-via: rgba(${r},${g},${b},0.15) !important; }
    .from-\\[\\#ff6b1a\\]\\/20                    { --tw-gradient-from: rgba(${r},${g},${b},0.20) !important; }
    .via-\\[\\#ff6b1a\\]\\/8                      { --tw-gradient-via: rgba(${r},${g},${b},0.08) !important; }
    .from-\\[\\#f48c06\\]                         { --tw-gradient-from: ${color} !important; }
    .to-\\[\\#f48c06\\]                           { --tw-gradient-to: ${color} !important; }

    /* ── notification dot ── */
    .bg-\\[\\#ff6b1a\\].absolute                  { background-color: ${color} !important; }
  `;
}

export function GymProvider({ children }: { children: ReactNode }) {
  const [gymData, setGymData] = useState<GymData | null>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return null;
       const parsed: GymData = JSON.parse(stored);
       // Migrate older setup records without retaining legacy plaintext
       // trainer passwords in browser storage.
       parsed.trainers = (parsed.trainers || []).map(({ password: _legacyPassword, ...trainer }: Trainer & { password?: string }) => trainer);
       localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));

      // Boot-time guard: if stored branding is NOT orange-family (e.g. purple from AI test),
      // strip it immediately so the entry screen always shows P2P orange.
      if (parsed.branding && !isOrangeFamilyColor(parsed.branding.primaryColor)) {
        parsed.branding = null;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        removeBrandCSS();
      }

      return parsed;
    } catch {
      return null;
    }
  });

  const isSetupComplete = gymData?.setupComplete === true;

  const saveGymData = (data: GymData) => {
    setGymData(data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  };

  const clearGymData = () => {
    setGymData(null);
    localStorage.removeItem(STORAGE_KEY);
    const el = document.getElementById("gym-brand-overrides");
    if (el) el.remove();
  };

  const applyBranding = (branding: GymBranding) => {
    injectBrandCSS(branding.primaryColor);
    if (gymData) {
      const updated = { ...gymData, branding };
      saveGymData(updated);
    }
  };

  useEffect(() => {
    const color = gymData?.branding?.primaryColor;
    if (gymData?.setupComplete && color && isOrangeFamilyColor(color)) {
      // Only apply custom branding after full setup is complete AND it's orange-family
      injectBrandCSS(color);
    } else {
      // Pre-login, onboarding, or non-orange branding: always restore default orange
      removeBrandCSS();
    }
  }, [gymData?.branding?.primaryColor, gymData?.setupComplete]);

  return (
    <GymContext.Provider value={{ gymData, isSetupComplete, saveGymData, clearGymData, applyBranding }}>
      {children}
    </GymContext.Provider>
  );
}

export function useGym() {
  const ctx = useContext(GymContext);
  if (!ctx) throw new Error("useGym must be inside GymProvider");
  return ctx;
}
