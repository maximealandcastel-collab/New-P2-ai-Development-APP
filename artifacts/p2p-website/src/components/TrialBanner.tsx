import { useState } from "react";
import FreeTrialModal from "./FreeTrialModal";

const TICKER_ITEMS = [
  "STOP LEAVING YOUR FITNESS IN OTHER PEOPLE'S HANDS",
  "GET 7 DAYS FREE — NO CARD NEEDED",
  "FITBIT & APPLE WATCH CONNECTED TRACKING",
  "REAL CERTIFIED TRAINERS · AI INTELLIGENCE",
  "STOP LEAVING YOUR FITNESS IN OTHER PEOPLE'S HANDS",
  "YOUR TRAINER IS WAITING — START TODAY",
  "APPLE WATCH · FITBIT · REAL-TIME DATA SYNC",
  "7 DAY FREE TRIAL — ZERO RISK",
  "STOP LEAVING YOUR FITNESS IN OTHER PEOPLE'S HANDS",
  "AI-MATCHED TO YOUR EXACT GOALS",
  "REAL HUMANS. REAL RESULTS.",
  "NO CHARGE TODAY · CANCEL ANYTIME",
];

export default function TrialBanner() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed top-0 left-0 right-0 z-[60] overflow-hidden group cursor-pointer"
        style={{
          background: "linear-gradient(90deg, #cc5500 0%, #FF6B00 25%, #ff8c00 50%, #FF6B00 75%, #cc5500 100%)",
          height: "52px",
        }}
        aria-label="Start your 7-day free trial"
      >
        {/* Shimmer overlay */}
        <div className="absolute inset-0 bg-white/0 group-hover:bg-white/10 transition-colors duration-300 pointer-events-none z-10" />

        {/* Scrolling ticker */}
        <div className="flex overflow-hidden h-full items-center">
          <div className="flex animate-marquee whitespace-nowrap shrink-0 items-center">
            {TICKER_ITEMS.map((item, i) => (
              <span key={i} className="inline-flex items-center gap-4 mx-8">
                <span className="text-white font-black text-base tracking-[0.18em] uppercase">
                  {item}
                </span>
                <span className="text-white/40 text-sm">◆</span>
              </span>
            ))}
          </div>
          <div className="flex animate-marquee whitespace-nowrap shrink-0 items-center" aria-hidden>
            {TICKER_ITEMS.map((item, i) => (
              <span key={i} className="inline-flex items-center gap-4 mx-8">
                <span className="text-white font-black text-base tracking-[0.18em] uppercase">
                  {item}
                </span>
                <span className="text-white/40 text-sm">◆</span>
              </span>
            ))}
          </div>
        </div>

        {/* Right CTA pill */}
        <div className="absolute right-0 top-0 h-full flex items-center pr-4 pl-20 z-20"
          style={{ background: "linear-gradient(to right, transparent, rgba(204,85,0,0.95) 35%)" }}
        >
          <span
            className="text-white text-xs font-black uppercase tracking-widest px-4 py-2 rounded-full transition-all duration-200 group-hover:scale-105"
            style={{ background: "rgba(255,255,255,0.18)", border: "1px solid rgba(255,255,255,0.35)" }}
          >
            Get 7 Days Free →
          </span>
        </div>
      </button>

      <FreeTrialModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
