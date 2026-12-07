import { useState, useEffect } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { TrendingUp, MousePointer, ShoppingCart, DollarSign, Loader2, AlertCircle, ExternalLink } from "lucide-react";

const API = import.meta.env.BASE_URL?.replace(/\/p2p-website\/?$/, "") || "";
const BASE_URL = import.meta.env.BASE_URL || "/p2p-website/";

interface Stats {
  total_clicks: number;
  total_conversions: number;
  total_revenue_cents: number;
}

interface TrendDay { day: string; clicks: number; }

interface Data {
  affiliate: { code: string; name: string };
  stats: Stats;
  clickTrend: TrendDay[];
}

export default function AffiliateStatsPage() {
  const code = new URLSearchParams(window.location.search).get("code") || "";
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!code) { setError("No affiliate code provided."); setLoading(false); return; }
    fetch(`${API}/api/affiliates/stats/${encodeURIComponent(code.toUpperCase())}`)
      .then(r => r.json())
      .then(d => {
        if (d.error) { setError(d.error); }
        else { setData(d); }
      })
      .catch(() => setError("Could not load stats. Please try again."))
      .finally(() => setLoading(false));
  }, [code]);

  const convRate = data && data.stats.total_clicks > 0
    ? ((data.stats.total_conversions / data.stats.total_clicks) * 100).toFixed(1)
    : "0.0";

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      {/* Header */}
      <div className="border-b border-white/10 px-6 py-4 flex items-center gap-3">
        <img src={`${BASE_URL}images/p2p-logo.jpeg`} alt="P2P FitTech" className="w-9 h-9 rounded-full object-cover" style={{ border: "1.5px solid rgba(255,140,60,0.7)" }} />
        <div>
          <span className="font-black text-white text-sm">P2P FitTech AI</span>
          <span className="text-white/40 text-xs ml-2">Affiliate Portal</span>
        </div>
      </div>

      <div className="flex-1 max-w-3xl mx-auto w-full px-6 py-10">
        {loading && (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <Loader2 className="w-10 h-10 text-[#FF6B00] animate-spin" />
            <p className="text-white/50 text-sm">Loading your stats…</p>
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-col items-center justify-center py-24 gap-3 text-center">
            <AlertCircle className="w-10 h-10 text-red-400" />
            <p className="text-white font-bold">{error}</p>
            <p className="text-white/40 text-sm">Make sure your link is correct or contact your P2P representative.</p>
          </div>
        )}

        {!loading && data && (
          <div className="space-y-8">
            {/* Greeting */}
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-widest mb-4"
                style={{ background: "linear-gradient(90deg,#FF6B00,#ff8c30)", boxShadow: "0 0 18px rgba(255,107,0,0.5)" }}>
                <TrendingUp className="w-3 h-3" /> Affiliate Dashboard
              </div>
              <h1 className="text-3xl font-black text-white">Hey, {data.affiliate.name}! 👋</h1>
              <p className="text-white/50 text-sm mt-1">Here's your performance overview. Keep sharing — every click counts.</p>
            </div>

            {/* Stats cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                {
                  icon: <MousePointer className="w-5 h-5" />,
                  label: "Total Clicks",
                  value: data.stats.total_clicks.toLocaleString(),
                  color: "#FF6B00",
                },
                {
                  icon: <ShoppingCart className="w-5 h-5" />,
                  label: "Conversions",
                  value: data.stats.total_conversions.toLocaleString(),
                  color: "#22c55e",
                },
                {
                  icon: <TrendingUp className="w-5 h-5" />,
                  label: "Conv. Rate",
                  value: `${convRate}%`,
                  color: "#3b82f6",
                },
                {
                  icon: <DollarSign className="w-5 h-5" />,
                  label: "Revenue Generated",
                  value: `$${(data.stats.total_revenue_cents / 100).toFixed(2)}`,
                  color: "#a855f7",
                },
              ].map(({ icon, label, value, color }) => (
                <div key={label}
                  className="rounded-2xl p-5 border border-white/10"
                  style={{ background: "rgba(255,255,255,0.03)" }}
                >
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3"
                    style={{ background: `${color}20`, color }}>
                    {icon}
                  </div>
                  <p className="text-2xl font-black text-white">{value}</p>
                  <p className="text-xs text-white/40 mt-0.5 font-semibold">{label}</p>
                </div>
              ))}
            </div>

            {/* Click trend chart */}
            <div className="rounded-2xl border border-white/10 p-6" style={{ background: "rgba(255,255,255,0.03)" }}>
              <h3 className="font-black text-white mb-5 flex items-center gap-2">
                <MousePointer className="w-4 h-4 text-[#FF6B00]" />
                Clicks — Last 30 Days
              </h3>
              {data.clickTrend.length === 0 ? (
                <div className="flex items-center justify-center h-32 text-white/30 text-sm">
                  No click data yet — start sharing your link!
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={data.clickTrend} barSize={10}>
                    <XAxis dataKey="day" tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }} tickLine={false} axisLine={false}
                      tickFormatter={d => d.slice(5)} />
                    <YAxis tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{ background: "#111", border: "1px solid rgba(255,107,0,0.3)", borderRadius: 10, color: "#fff", fontSize: 12 }}
                      cursor={{ fill: "rgba(255,107,0,0.08)" }}
                    />
                    <Bar dataKey="clicks" fill="#FF6B00" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Your affiliate link */}
            <div className="rounded-2xl border border-[#FF6B00]/30 p-6"
              style={{ background: "linear-gradient(135deg,rgba(255,107,0,0.06),rgba(255,107,0,0.02))" }}>
              <h3 className="font-black text-white mb-2 flex items-center gap-2">
                <ExternalLink className="w-4 h-4 text-[#FF6B00]" />
                Your Affiliate Link
              </h3>
              <p className="text-white/40 text-xs mb-3">Share this link to track your clicks and conversions.</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-[#FF8A30] text-sm font-mono truncate">
                  {window.location.origin}{BASE_URL}?ref={data.affiliate.code}
                </code>
                <button
                  onClick={() => {
                    const link = `${window.location.origin}${BASE_URL}?ref=${data.affiliate.code}`;
                    navigator.clipboard.writeText(link).catch(() => {});
                  }}
                  className="px-4 py-2.5 rounded-xl text-sm font-black text-white flex-shrink-0"
                  style={{ background: "linear-gradient(180deg,#FF7A1A,#E55C00)" }}
                >
                  Copy
                </button>
              </div>
            </div>

            <p className="text-white/20 text-center text-xs">
              Powered by P2P FitTech AI · Questions? Contact your representative.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
