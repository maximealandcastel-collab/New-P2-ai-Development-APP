import { useState, useEffect, useCallback } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import {
  Users, TrendingUp, MousePointer, ShoppingCart, DollarSign,
  Plus, Copy, ExternalLink, Trash2, Check, Loader2, AlertCircle,
  Download, RefreshCw, ChevronLeft, X, ToggleLeft, ToggleRight,
} from "lucide-react";

const API = "/api";

const BASE_WEBSITE = (() => {
  const d = window.location.hostname;
  const proto = window.location.protocol;
  return `${proto}//${d}/p2p-website`;
})();

interface Affiliate {
  id: number;
  code: string;
  name: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  active: boolean;
  created_at: string;
  total_clicks: number;
  total_conversions: number;
  total_revenue_cents: number;
}

interface TrendDay { day: string; clicks: number; }

function fmt(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}
function convRate(aff: Affiliate) {
  if (!aff.total_clicks) return "0.0%";
  return `${((aff.total_conversions / aff.total_clicks) * 100).toFixed(1)}%`;
}

function CopyBtn({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }
  return (
    <button
      onClick={copy}
      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors"
      style={{
        borderColor: copied ? "#16a34a" : "#e5e7eb",
        color: copied ? "#16a34a" : "#6b7280",
        background: copied ? "#f0fdf4" : "#fff",
      }}
    >
      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      {copied ? "Copied!" : label}
    </button>
  );
}

function StatCard({ icon, label, value, sub, color }: {
  icon: React.ReactNode; label: string; value: string; sub?: string; color: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3"
        style={{ background: `${color}15`, color }}>
        {icon}
      </div>
      <p className="text-2xl font-black text-gray-900">{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      <p className="text-xs font-semibold text-gray-400 mt-1">{label}</p>
    </div>
  );
}

export default function AffiliatesModule() {
  const [affiliates, setAffiliates] = useState<Affiliate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Affiliate | null>(null);
  const [trend, setTrend] = useState<TrendDay[]>([]);
  const [trendLoading, setTrendLoading] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ name: "", email: "", phone: "", notes: "" });
  const [creating, setCreating] = useState(false);
  const [createErr, setCreateErr] = useState("");
  const [deletingCode, setDeletingCode] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const r = await fetch(`${API}/affiliates/admin/list`);
      const d = await r.json();
      setAffiliates(d.affiliates || []);
    } catch {
      setError("Failed to load affiliates");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchTrend = useCallback(async (code: string) => {
    setTrendLoading(true);
    try {
      const r = await fetch(`${API}/affiliates/admin/${encodeURIComponent(code)}`);
      const d = await r.json();
      setTrend(d.clickTrend || []);
    } catch {}
    finally { setTrendLoading(false); }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);
  useEffect(() => {
    if (selected) fetchTrend(selected.code);
    else setTrend([]);
  }, [selected, fetchTrend]);

  async function createAffiliate() {
    if (!createForm.name.trim()) { setCreateErr("Name is required"); return; }
    setCreating(true); setCreateErr("");
    try {
      const r = await fetch(`${API}/affiliates/admin/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      });
      const d = await r.json();
      if (d.error) { setCreateErr(d.error); return; }
      setAffiliates(prev => [{ ...d.affiliate, total_clicks: 0, total_conversions: 0, total_revenue_cents: 0 }, ...prev]);
      setCreateForm({ name: "", email: "", phone: "", notes: "" });
      setShowCreate(false);
    } catch {
      setCreateErr("Server error. Please try again.");
    } finally { setCreating(false); }
  }

  async function toggleActive(aff: Affiliate) {
    try {
      const r = await fetch(`${API}/affiliates/admin/${encodeURIComponent(aff.code)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: aff.name, email: aff.email, phone: aff.phone, notes: aff.notes, active: !aff.active }),
      });
      const d = await r.json();
      if (d.affiliate) {
        setAffiliates(prev => prev.map(a => a.code === aff.code
          ? { ...a, active: d.affiliate.active } : a));
        if (selected?.code === aff.code) setSelected(s => s ? { ...s, active: d.affiliate.active } : s);
      }
    } catch {}
  }

  async function deleteAffiliate(code: string) {
    if (!confirm(`Delete affiliate ${code}? This cannot be undone.`)) return;
    setDeletingCode(code);
    try {
      await fetch(`${API}/affiliates/admin/${encodeURIComponent(code)}`, { method: "DELETE" });
      setAffiliates(prev => prev.filter(a => a.code !== code));
      if (selected?.code === code) setSelected(null);
    } catch {}
    finally { setDeletingCode(null); }
  }

  const totals = affiliates.reduce(
    (acc, a) => ({
      clicks: acc.clicks + a.total_clicks,
      conversions: acc.conversions + a.total_conversions,
      revenue: acc.revenue + a.total_revenue_cents,
    }),
    { clicks: 0, conversions: 0, revenue: 0 }
  );

  const trackingLink = (code: string) => `${BASE_WEBSITE}?ref=${code}`;
  const statsLink    = (code: string) => `${BASE_WEBSITE}/affiliate-stats?code=${code}`;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2">
              <Users className="w-6 h-6 text-[#FF6B00]" />
              Affiliates
            </h1>
            <p className="text-sm text-gray-400 mt-0.5">Real-time clicks, conversions &amp; revenue — full view</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={fetchAll}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-gray-200 text-sm text-gray-600 hover:bg-gray-50">
              <RefreshCw className="w-4 h-4" /> Refresh
            </button>
            <a href={`${API}/affiliates/admin/export/csv`} target="_blank"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-gray-200 text-sm text-gray-600 hover:bg-gray-50">
              <Download className="w-4 h-4" /> Export
            </a>
            <button onClick={() => setShowCreate(!showCreate)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-black text-white"
              style={{ background: "linear-gradient(180deg,#FF7A1A,#E55C00)" }}>
              <Plus className="w-4 h-4" /> New Affiliate
            </button>
          </div>
        </div>

        {/* Create form */}
        {showCreate && (
          <div className="bg-white rounded-2xl border border-orange-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-gray-900">Add New Affiliate</h3>
              <button onClick={() => setShowCreate(false)}><X className="w-4 h-4 text-gray-400" /></button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {(["name", "email", "phone", "notes"] as const).map(f => (
                <div key={f} className={f === "notes" ? "col-span-2" : ""}>
                  <label className="text-xs font-bold text-gray-500 mb-1 block capitalize">{f}</label>
                  <input
                    type="text"
                    placeholder={f === "name" ? "Full name *" : f}
                    value={createForm[f]}
                    onChange={e => setCreateForm(p => ({ ...p, [f]: e.target.value }))}
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#FF6B00]"
                  />
                </div>
              ))}
            </div>
            {createErr && (
              <p className="flex items-center gap-1.5 text-red-500 text-sm">
                <AlertCircle className="w-4 h-4" />{createErr}
              </p>
            )}
            <div className="flex gap-2">
              <button onClick={createAffiliate} disabled={creating}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black text-white disabled:opacity-50"
                style={{ background: "linear-gradient(180deg,#FF7A1A,#E55C00)" }}>
                {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                Create &amp; Generate Code
              </button>
              <button onClick={() => setShowCreate(false)}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200">
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Platform totals */}
        {!loading && affiliates.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <StatCard icon={<Users className="w-5 h-5" />}      label="Total Affiliates"   value={String(affiliates.length)}         color="#FF6B00" />
            <StatCard icon={<MousePointer className="w-5 h-5" />} label="Total Clicks"     value={totals.clicks.toLocaleString()}    color="#3b82f6" />
            <StatCard icon={<ShoppingCart className="w-5 h-5" />} label="Total Conversions" value={totals.conversions.toLocaleString()} color="#22c55e" />
            <StatCard icon={<DollarSign className="w-5 h-5" />}  label="Total Revenue"     value={fmt(totals.revenue)}               color="#a855f7" />
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-2xl px-4 py-3 text-red-600 text-sm">
            <AlertCircle className="w-4 h-4" />{error}
          </div>
        )}

        <div className="flex gap-6">
          {/* Affiliate list */}
          <div className="flex-1 bg-white rounded-2xl border border-gray-100 overflow-hidden">
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="w-8 h-8 text-[#FF6B00] animate-spin" />
              </div>
            ) : affiliates.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                <Users className="w-10 h-10 opacity-30 mb-3" />
                <p className="font-semibold">No affiliates yet</p>
                <p className="text-sm mt-1">Click "New Affiliate" to add your first one</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {/* Table header */}
                <div className="grid grid-cols-[1fr_80px_80px_100px_80px_120px] px-4 py-3 bg-gray-50 text-xs font-black text-gray-400 uppercase tracking-wide">
                  <span>Affiliate</span>
                  <span>Clicks</span>
                  <span>Conv.</span>
                  <span>Revenue</span>
                  <span>Rate</span>
                  <span>Actions</span>
                </div>
                {affiliates.map(aff => (
                  <div
                    key={aff.id}
                    onClick={() => setSelected(selected?.code === aff.code ? null : aff)}
                    className="grid grid-cols-[1fr_80px_80px_100px_80px_120px] px-4 py-3 items-center cursor-pointer hover:bg-orange-50/40 transition-colors"
                    style={selected?.code === aff.code ? { background: "rgba(255,107,0,0.05)" } : {}}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-black text-white"
                          style={{ background: aff.active ? "linear-gradient(135deg,#FF7A1A,#E55C00)" : "#9ca3af" }}>
                          {aff.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-black text-gray-900 leading-tight">{aff.name}</p>
                          <div className="flex items-center gap-1.5 mt-0.5" onClick={e => e.stopPropagation()}>
                            <p className="text-[11px] text-gray-400 font-mono">{aff.code}</p>
                            <CopyBtn text={aff.code} label="" />
                          </div>
                        </div>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-gray-700">{aff.total_clicks.toLocaleString()}</span>
                    <span className="text-sm font-semibold text-gray-700">{aff.total_conversions.toLocaleString()}</span>
                    <span className="text-sm font-black text-gray-900">{fmt(aff.total_revenue_cents)}</span>
                    <span className="text-sm font-semibold text-gray-500">{convRate(aff)}</span>
                    <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                      <button onClick={() => toggleActive(aff)} title={aff.active ? "Deactivate" : "Activate"}
                        className="w-7 h-7 rounded-lg flex items-center justify-center border border-gray-200 hover:bg-gray-50">
                        {aff.active
                          ? <ToggleRight className="w-4 h-4 text-green-500" />
                          : <ToggleLeft className="w-4 h-4 text-gray-400" />}
                      </button>
                      <button onClick={() => deleteAffiliate(aff.code)} disabled={deletingCode === aff.code}
                        className="w-7 h-7 rounded-lg flex items-center justify-center border border-gray-200 hover:bg-red-50 hover:border-red-200 hover:text-red-500 disabled:opacity-40">
                        {deletingCode === aff.code
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <Trash2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Detail panel */}
          {selected && (
            <div className="w-72 flex-shrink-0 space-y-4">
              {/* Header */}
              <div className="bg-white rounded-2xl border border-gray-100 p-5">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <p className="font-black text-gray-900">{selected.name}</p>
                    <p className="text-xs font-mono text-gray-400 mt-0.5">{selected.code}</p>
                    {selected.email && <p className="text-xs text-gray-400 mt-1">{selected.email}</p>}
                    {selected.phone && <p className="text-xs text-gray-400">{selected.phone}</p>}
                  </div>
                  <button onClick={() => setSelected(null)} className="text-gray-300 hover:text-gray-500">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3">
                  {/* Tracking link (what affiliate shares) */}
                  <div>
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">Affiliate Tracking Link</p>
                    <p className="text-[10px] text-gray-400 mb-1.5">Share with affiliate — they give this to their audience</p>
                    <div className="flex items-center gap-1.5">
                      <code className="flex-1 text-[10px] font-mono bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 text-[#FF6B00] truncate">
                        {trackingLink(selected.code)}
                      </code>
                      <CopyBtn text={trackingLink(selected.code)} />
                    </div>
                  </div>

                  {/* Stats link (send to affiliate to see their own dashboard) */}
                  <div>
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">Stats Page Link</p>
                    <p className="text-[10px] text-gray-400 mb-1.5">Send to affiliate — shows their results (revenue shown lower)</p>
                    <div className="flex items-center gap-1.5">
                      <code className="flex-1 text-[10px] font-mono bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 text-blue-500 truncate">
                        {statsLink(selected.code)}
                      </code>
                      <CopyBtn text={statsLink(selected.code)} />
                    </div>
                    <a href={statsLink(selected.code)} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] text-blue-500 hover:underline mt-1">
                      <ExternalLink className="w-3 h-3" /> Preview affiliate view
                    </a>
                  </div>
                </div>
              </div>

              {/* Mini stats */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Clicks",      value: selected.total_clicks.toLocaleString(),      color: "#3b82f6" },
                  { label: "Conversions", value: selected.total_conversions.toLocaleString(),  color: "#22c55e" },
                  { label: "Revenue",     value: fmt(selected.total_revenue_cents),            color: "#a855f7" },
                  { label: "Conv. Rate",  value: convRate(selected),                           color: "#FF6B00" },
                ].map(({ label, value, color }) => (
                  <div key={label} className="bg-white rounded-xl border border-gray-100 p-3">
                    <p className="text-lg font-black" style={{ color }}>{value}</p>
                    <p className="text-[10px] text-gray-400 font-semibold mt-0.5">{label}</p>
                  </div>
                ))}
              </div>

              {/* 30-day click chart */}
              <div className="bg-white rounded-2xl border border-gray-100 p-4">
                <p className="text-xs font-black text-gray-500 mb-3 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-[#FF6B00]" />
                  Clicks — 30 Days
                </p>
                {trendLoading ? (
                  <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 text-[#FF6B00] animate-spin" /></div>
                ) : trend.length === 0 ? (
                  <p className="text-xs text-gray-300 text-center py-6">No data yet</p>
                ) : (
                  <ResponsiveContainer width="100%" height={100}>
                    <BarChart data={trend} barSize={6}>
                      <XAxis dataKey="day" hide />
                      <YAxis hide />
                      <Tooltip
                        contentStyle={{ background: "#111", border: "none", borderRadius: 8, color: "#fff", fontSize: 11 }}
                        cursor={{ fill: "rgba(255,107,0,0.08)" }}
                        labelFormatter={l => l}
                      />
                      <Bar dataKey="clicks" fill="#FF6B00" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
