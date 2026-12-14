import { useState, useEffect, useCallback } from "react";
import {
  Tag, Search, Download, Plus, RefreshCw, ChevronLeft, ChevronRight,
  CheckCircle2, XCircle, Clock, Ban, Filter, Loader2, AlertCircle, Copy, Check,
} from "lucide-react";

const API = import.meta.env.BASE_URL?.replace(/\/p2p-portal\/?$/, "") || "";

interface PromoCode {
  id: number;
  code: string;
  type: string;
  price_cents: number;
  access_months: number;
  batch_id: string;
  status: "active" | "redeemed" | "disabled" | "expired";
  redeemed_by_email: string | null;
  redeemed_by_name: string | null;
  redeemed_at: string | null;
  created_at: string;
}

interface Stats {
  active: string;
  redeemed: string;
  disabled: string;
  expired: string;
  total: string;
}

const STATUS_META: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  active:   { label: "Active",   color: "#16a34a", bg: "#dcfce7", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  redeemed: { label: "Redeemed", color: "#2563eb", bg: "#dbeafe", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  disabled: { label: "Disabled", color: "#dc2626", bg: "#fee2e2", icon: <Ban className="w-3.5 h-3.5" /> },
  expired:  { label: "Expired",  color: "#9ca3af", bg: "#f3f4f6", icon: <Clock className="w-3.5 h-3.5" /> },
};

function StatusBadge({ status }: { status: string }) {
  const m = STATUS_META[status] || STATUS_META.expired;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold"
      style={{ color: m.color, background: m.bg }}>
      {m.icon}{m.label}
    </span>
  );
}

function InlineCopy({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  function copy(e: React.MouseEvent) {
    e.stopPropagation();
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }
  return (
    <button
      onClick={copy}
      className="flex items-center justify-center w-5 h-5 rounded text-gray-400 hover:text-orange-500 hover:bg-orange-50 transition-colors"
      title="Copy code"
    >
      {copied ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
    </button>
  );
}

export default function PromoCodesAdmin() {
  const [codes, setCodes] = useState<PromoCode[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [batches, setBatches] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [batchFilter, setBatchFilter] = useState("all");

  // Add batch dialog
  const [showAddBatch, setShowAddBatch] = useState(false);
  const [newBatchId, setNewBatchId] = useState("");
  const [newBatchQty, setNewBatchQty] = useState(1000);
  const [addBatchLoading, setAddBatchLoading] = useState(false);
  const [addBatchMsg, setAddBatchMsg] = useState("");

  const LIMIT = 50;

  const fetchCodes = useCallback(async (p = page) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(p),
        limit: String(LIMIT),
        status: statusFilter,
        batch: batchFilter,
        search,
      });
      const res = await fetch(`${API}/api/promo/admin/codes?${params}`);
      const data = await res.json();
      setCodes(data.codes || []);
      setTotal(data.total || 0);
      setStats(data.stats || null);
    } catch {
      setError("Failed to load codes");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, batchFilter, search]);

  const fetchBatches = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/promo/admin/batches`);
      const data = await res.json();
      setBatches(data.batches || []);
    } catch {}
  }, []);

  useEffect(() => { fetchCodes(1); setPage(1); }, [statusFilter, batchFilter]);
  useEffect(() => { fetchBatches(); }, [fetchBatches]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    fetchCodes(1);
  }

  async function disableCode(code: string) {
    if (!confirm(`Disable code ${code}? Users will no longer be able to use it.`)) return;
    setActionLoading(code);
    try {
      const res = await fetch(`${API}/api/promo/admin/codes/${encodeURIComponent(code)}/disable`, {
        method: "PATCH",
      });
      if (res.ok) {
        setCodes(prev => prev.map(c => c.code === code ? { ...c, status: "disabled" as const } : c));
        if (stats) setStats({ ...stats, active: String(Math.max(0, parseInt(stats.active) - 1)), disabled: String(parseInt(stats.disabled) + 1) });
      }
    } catch {
      alert("Failed to disable code");
    } finally {
      setActionLoading(null);
    }
  }

  async function enableCode(code: string) {
    setActionLoading(code);
    try {
      const res = await fetch(`${API}/api/promo/admin/codes/${encodeURIComponent(code)}/enable`, {
        method: "PATCH",
      });
      if (res.ok) {
        setCodes(prev => prev.map(c => c.code === code ? { ...c, status: "active" as const } : c));
        if (stats) setStats({ ...stats, active: String(parseInt(stats.active) + 1), disabled: String(Math.max(0, parseInt(stats.disabled) - 1)) });
      }
    } catch {
      alert("Failed to enable code");
    } finally {
      setActionLoading(null);
    }
  }

  function exportCSV() {
    const params = new URLSearchParams({ status: statusFilter, batch: batchFilter });
    window.open(`${API}/api/promo/admin/export?${params}`, "_blank");
  }

  async function addBatch() {
    if (!newBatchId.trim()) { setAddBatchMsg("Batch ID is required"); return; }
    setAddBatchLoading(true);
    setAddBatchMsg("");
    try {
      const res = await fetch(`${API}/api/promo/admin/batch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchId: newBatchId.trim(), quantity: newBatchQty }),
      });
      const data = await res.json();
      if (data.success) {
        setAddBatchMsg(`✅ Added ${data.inserted} codes to batch ${data.batchId}`);
        setNewBatchId("");
        fetchBatches();
        fetchCodes(1);
      } else {
        setAddBatchMsg(data.error || "Failed to add batch");
      }
    } catch {
      setAddBatchMsg("Server error. Please try again.");
    } finally {
      setAddBatchLoading(false);
    }
  }

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2">
              <Tag className="w-6 h-6 text-[#FF6B00]" />
              Website Promo Codes
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">P2PW codes · $19.99 · 2-month access · WEB_BATCH_001+</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchCodes(page)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
            >
              <RefreshCw className="w-4 h-4" /> Refresh
            </button>
            <button
              onClick={exportCSV}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
            >
              <Download className="w-4 h-4" /> Export CSV
            </button>
            <button
              onClick={() => setShowAddBatch(!showAddBatch)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold text-white transition-all"
              style={{ background: "linear-gradient(180deg,#FF7A1A,#E55C00)" }}
            >
              <Plus className="w-4 h-4" /> New Batch
            </button>
          </div>
        </div>

        {/* Add Batch Panel */}
        {showAddBatch && (
          <div className="bg-white rounded-2xl border border-orange-200 p-5 space-y-4">
            <h3 className="font-black text-gray-900">Add New Code Batch</h3>
            <div className="flex items-end gap-4">
              <div className="flex-1">
                <label className="text-xs font-bold text-gray-500 mb-1 block">Batch ID</label>
                <input
                  type="text"
                  placeholder="e.g. WEB_BATCH_002"
                  value={newBatchId}
                  onChange={e => setNewBatchId(e.target.value.toUpperCase())}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-mono focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 mb-1 block">Quantity</label>
                <input
                  type="number"
                  min={1}
                  max={50000}
                  value={newBatchQty}
                  onChange={e => setNewBatchQty(parseInt(e.target.value) || 1000)}
                  className="w-32 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
              <button
                onClick={addBatch}
                disabled={addBatchLoading}
                className="px-5 py-2.5 rounded-xl text-sm font-black text-white flex items-center gap-2 disabled:opacity-50"
                style={{ background: "linear-gradient(180deg,#FF7A1A,#E55C00)" }}
              >
                {addBatchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                Generate
              </button>
            </div>
            {addBatchMsg && (
              <p className={`text-sm font-semibold ${addBatchMsg.startsWith("✅") ? "text-green-600" : "text-red-500"}`}>
                {addBatchMsg}
              </p>
            )}
          </div>
        )}

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {[
              { label: "Total Codes",  val: stats.total,    color: "#6b7280" },
              { label: "Active",       val: stats.active,   color: "#16a34a" },
              { label: "Redeemed",     val: stats.redeemed, color: "#2563eb" },
              { label: "Disabled",     val: stats.disabled, color: "#dc2626" },
              { label: "Expired",      val: stats.expired,  color: "#9ca3af" },
            ].map(({ label, val, color }) => (
              <div key={label} className="bg-white rounded-2xl border border-gray-100 p-4">
                <p className="text-2xl font-black" style={{ color }}>{parseInt(val).toLocaleString()}</p>
                <p className="text-xs text-gray-500 font-semibold mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Filters */}
        <div className="bg-white rounded-2xl border border-gray-100 p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <form onSubmit={handleSearch} className="flex-1 flex gap-2">
              <div className="flex-1 flex items-center gap-2 border border-gray-200 rounded-xl px-3">
                <Search className="w-4 h-4 text-gray-400 flex-shrink-0" />
                <input
                  type="text"
                  placeholder="Search by code or email…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="flex-1 py-2.5 text-sm focus:outline-none"
                />
              </div>
              <button type="submit" className="px-4 py-2.5 rounded-xl text-sm font-bold text-white"
                style={{ background: "linear-gradient(180deg,#FF7A1A,#E55C00)" }}>
                Search
              </button>
            </form>

            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-400" />
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#FF6B00]"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="redeemed">Redeemed</option>
                <option value="disabled">Disabled</option>
                <option value="expired">Expired</option>
              </select>

              <select
                value={batchFilter}
                onChange={e => setBatchFilter(e.target.value)}
                className="border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#FF6B00]"
              >
                <option value="all">All Batches</option>
                {batches.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          {error && (
            <div className="flex items-center gap-2 p-4 text-red-600 text-sm">
              <AlertCircle className="w-4 h-4" />{error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-8 h-8 text-[#FF6B00] animate-spin" />
            </div>
          ) : codes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400">
              <Tag className="w-10 h-10 mb-3 opacity-30" />
              <p className="font-semibold">No codes found</p>
              <p className="text-sm mt-1">Try adjusting your filters</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left px-4 py-3 text-xs font-black text-gray-500 uppercase tracking-wide">Code</th>
                    <th className="text-left px-4 py-3 text-xs font-black text-gray-500 uppercase tracking-wide">Status</th>
                    <th className="text-left px-4 py-3 text-xs font-black text-gray-500 uppercase tracking-wide">Batch</th>
                    <th className="text-left px-4 py-3 text-xs font-black text-gray-500 uppercase tracking-wide">Price</th>
                    <th className="text-left px-4 py-3 text-xs font-black text-gray-500 uppercase tracking-wide">Redeemed By</th>
                    <th className="text-left px-4 py-3 text-xs font-black text-gray-500 uppercase tracking-wide">Redeemed At</th>
                    <th className="text-left px-4 py-3 text-xs font-black text-gray-500 uppercase tracking-wide">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {codes.map(row => (
                    <tr key={row.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-gray-800">{row.code}</span>
                          <InlineCopy text={row.code} />
                        </div>
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={row.status} /></td>
                      <td className="px-4 py-3 text-xs text-gray-500">{row.batch_id}</td>
                      <td className="px-4 py-3 text-xs font-semibold text-gray-700">
                        ${(row.price_cents / 100).toFixed(2)} / {row.access_months}mo
                      </td>
                      <td className="px-4 py-3">
                        {row.redeemed_by_email ? (
                          <div>
                            <p className="text-xs font-semibold text-gray-800">{row.redeemed_by_name || "—"}</p>
                            <p className="text-[11px] text-gray-400">{row.redeemed_by_email}</p>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-300">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500">
                        {row.redeemed_at
                          ? new Date(row.redeemed_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                          : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        {row.status === "active" && (
                          <button
                            onClick={() => disableCode(row.code)}
                            disabled={actionLoading === row.code}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-red-600 bg-red-50 hover:bg-red-100 transition-colors disabled:opacity-50"
                          >
                            {actionLoading === row.code ? <Loader2 className="w-3 h-3 animate-spin" /> : <XCircle className="w-3 h-3" />}
                            Disable
                          </button>
                        )}
                        {row.status === "disabled" && (
                          <button
                            onClick={() => enableCode(row.code)}
                            disabled={actionLoading === row.code}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-green-600 bg-green-50 hover:bg-green-100 transition-colors disabled:opacity-50"
                          >
                            {actionLoading === row.code ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                            Enable
                          </button>
                        )}
                        {(row.status === "redeemed" || row.status === "expired") && (
                          <span className="text-[11px] text-gray-300">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
              <p className="text-xs text-gray-500">
                Showing {((page - 1) * LIMIT) + 1}–{Math.min(page * LIMIT, total)} of {total.toLocaleString()} codes
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => { const p = Math.max(1, page - 1); setPage(p); fetchCodes(p); }}
                  disabled={page === 1}
                  className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center disabled:opacity-40 hover:bg-gray-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-3 text-sm font-semibold text-gray-700">{page} / {totalPages}</span>
                <button
                  onClick={() => { const p = Math.min(totalPages, page + 1); setPage(p); fetchCodes(p); }}
                  disabled={page === totalPages}
                  className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center disabled:opacity-40 hover:bg-gray-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
