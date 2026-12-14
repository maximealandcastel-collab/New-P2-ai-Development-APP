import { useState, useEffect, useRef } from "react";
import {
  Bot, Eye, Brain, Activity, Zap, Clock, ChevronDown, ChevronUp,
  Shield, RadioTower, ToggleLeft, ToggleRight, Play, X, Target,
  Sparkles, TrendingUp, Users, CheckCircle, XCircle, RefreshCw,
  Star, AlertTriangle, Cpu, BarChart2, ArrowUpRight,
} from "lucide-react";

const API = "/api/blackops";
const PLATFORM = "p2p_portal";
const ORANGE = "#f97316";

interface LogEntry {
  id: number; platform: string; employee_id: string; employee_name: string;
  action_type: string; action_label: string; payload: any; context: string | null; created_at: string;
}
interface MemoryEntry {
  id: number; memory_key: string; memory_value: string; confidence: number;
  employee_name: string; employee_id: string; updated_at: string;
}
interface Deployment {
  id: number; platform: string; employee_id: string; employee_name: string;
  role: string | null; deployed_at: string; is_active: boolean;
  action_count: string; last_seen: string | null;
}
interface Stats {
  total_actions: number; total_agents: number;
  by_type: Array<{ action_type: string; count: string }>;
  by_employee: Array<{ employee_name: string; employee_id: string; actions: string; last_seen: string }>;
  recent: LogEntry[];
}
interface Fingerprint {
  id: number; employee_id: string; employee_name: string; tone_profile: string;
  work_style: string; top_strengths: string; risk_flags: string;
  automation_stage: string; updated_at: string;
}
interface Suggestion {
  id: number; employee_id: string; employee_name: string; action_label: string;
  action_type: string; better_version: string; high_conv_version: string;
  missed_opp: string; impact_score: number; reviewed: boolean; approved: boolean; created_at: string;
}
interface SubAgent {
  id: string; name: string; specialty: string; description: string; icon: string; stage: string;
  assignments: Array<{ employee_id: string; platform: string }>;
}
interface Score {
  employee_id: string; employee_name: string; performance_score: number;
  improvement_score: number; automation_readiness: number; ai_delta: number;
  stage: string; total_actions: string; last_computed: string;
}
interface Attribution {
  id: number; employee_id: string; employee_name: string; source: string;
  traffic: number; clicks: number; leads: number; warm_leads: number;
  demos: number; closes: number; revenue: number; engagement: number;
  replication_readiness: number; scale_potential: number; automation_fit: number;
  updated_at: string;
}
interface ImpactRow {
  employee_id: string; employee_name: string;
  total_traffic: string; total_clicks: string; total_leads: string;
  total_warm_leads: string; total_demos: string; total_closes: string;
  total_revenue: string; total_engagement: string;
  avg_replication: string; avg_scale_potential: string; avg_automation_fit: string;
  conversion_rate: string; last_updated: string;
}
interface StrategyFP {
  id: number; employee_id: string; employee_name: string; source: string;
  hook_structure: string; cta_patterns: string; follow_up_cadence: string;
  conversion_timing: string; platform_tactics: string; messaging_structure: string;
  enhanced_version: string; scaled_version: string; automation_version: string;
  cross_platform_version: string; updated_at: string;
}

const ACTION_COLORS: Record<string, string> = {
  lead_move: ORANGE, outreach_sent: "#3b82f6", content_created: "#8b5cf6",
  dm_sent: "#10b981", login: "#6b7280", system: "#1e293b",
  template_edit: "#ec4899", campaign_launch: "#ef4444", pipeline_update: "#f59e0b",
  submission_review: "#C9A227", payout_sent: "#22c55e",
};
const STAGE_META: Record<string, { label: string; color: string; pct: number }> = {
  observation:      { label: "Stage 1 — Observation",      color: "#6b7280", pct: 10 },
  pattern_learning: { label: "Stage 2 — Pattern Learning",  color: "#3b82f6", pct: 25 },
  replay:           { label: "Stage 3 — Replay",            color: "#8b5cf6", pct: 45 },
  enhancement:      { label: "Stage 4 — Enhancement",       color: ORANGE,    pct: 65 },
  automation:       { label: "Stage 5 — Automation",        color: "#22c55e", pct: 85 },
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}
function ActionBadge({ type }: { type: string }) {
  const color = ACTION_COLORS[type] || "#6b7280";
  return <span className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded" style={{ background: color + "20", color, border: `1px solid ${color}40` }}>{type.replace(/_/g, " ")}</span>;
}
function ScoreBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="h-1.5 rounded-full bg-muted/50 overflow-hidden">
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(value, 100)}%`, background: color }} />
    </div>
  );
}

export default function AgentBlackOps() {
  const [tab, setTab] = useState<"live" | "memory" | "deployments" | "intelligence" | "optimize" | "subagents" | "scores" | "impact" | "strategy">("live");
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [memory, setMemory] = useState<MemoryEntry[]>([]);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [fingerprints, setFingerprints] = useState<Fingerprint[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [subagents, setSubagents] = useState<SubAgent[]>([]);
  const [scores, setScores] = useState<Score[]>([]);
  const [attribution, setAttribution] = useState<Attribution[]>([]);
  const [impact, setImpact] = useState<ImpactRow[]>([]);
  const [strategyFPs, setStrategyFPs] = useState<StrategyFP[]>([]);
  const [sortMetric, setSortMetric] = useState("total_revenue");
  const [extractingId, setExtractingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [filterEmployee, setFilterEmployee] = useState("all");
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  async function fetchAll() {
    try {
      const [l, m, d, s, fp, sugg, sa, sc, attr, imp, sfp] = await Promise.all([
        fetch(`${API}/logs?platform=${PLATFORM}&limit=100`).then(r => r.json()),
        fetch(`${API}/memory?platform=${PLATFORM}`).then(r => r.json()),
        fetch(`${API}/deployments`).then(r => r.json()),
        fetch(`${API}/stats?platform=${PLATFORM}`).then(r => r.json()),
        fetch(`${API}/fingerprint?platform=${PLATFORM}`).then(r => r.json()),
        fetch(`${API}/suggestions?platform=${PLATFORM}&limit=50`).then(r => r.json()),
        fetch(`${API}/subagents?platform=${PLATFORM}`).then(r => r.json()),
        fetch(`${API}/scores?platform=${PLATFORM}`).then(r => r.json()),
        fetch(`${API}/attribution?platform=${PLATFORM}`).then(r => r.json()),
        fetch(`${API}/impact?platform=${PLATFORM}`).then(r => r.json()),
        fetch(`${API}/strategy/fingerprints?platform=${PLATFORM}`).then(r => r.json()),
      ]);
      if (Array.isArray(l)) setLogs(l);
      if (Array.isArray(m)) setMemory(m);
      if (Array.isArray(d)) setDeployments(d.filter((x: Deployment) => x.platform === PLATFORM));
      if (s && !s.error) setStats(s);
      if (Array.isArray(fp)) setFingerprints(fp);
      if (Array.isArray(sugg)) setSuggestions(sugg);
      if (Array.isArray(sa)) setSubagents(sa);
      if (Array.isArray(sc)) setScores(sc);
      if (Array.isArray(attr)) setAttribution(attr);
      if (Array.isArray(imp)) setImpact(imp);
      if (Array.isArray(sfp)) setStrategyFPs(sfp);
    } catch { }
    setLoading(false);
  }

  useEffect(() => {
    fetchAll();
    pollRef.current = setInterval(fetchAll, 10000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  async function toggleDeployment(d: Deployment) {
    await fetch(`${API}/toggle`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ platform: PLATFORM, employee_id: d.employee_id, is_active: !d.is_active }) });
    fetchAll();
  }

  async function analyzeFingerprint(employee_id: string, employee_name: string) {
    setAnalyzingId(employee_id);
    await fetch(`${API}/fingerprint/analyze`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ platform: PLATFORM, employee_id, employee_name }) });
    await fetchAll();
    setAnalyzingId(null);
  }

  async function reviewSuggestion(id: number, approved: boolean) {
    await fetch(`${API}/suggestions/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, approved }) });
    setSuggestions(prev => prev.map(s => s.id === id ? { ...s, reviewed: true, approved } : s));
  }

  async function assignSubAgent(subagent_id: string, employee_id: string) {
    await fetch(`${API}/subagents/assign`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subagent_id, platform: PLATFORM, employee_id }) });
    fetchAll();
  }

  async function computeScores(employee_id: string, employee_name: string) {
    await fetch(`${API}/scores/compute`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ platform: PLATFORM, employee_id, employee_name }) });
    fetchAll();
  }

  async function extractStrategy(employee_id: string, employee_name: string) {
    setExtractingId(employee_id);
    await fetch(`${API}/strategy/extract`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ platform: PLATFORM, employee_id, employee_name }) });
    await fetchAll();
    setExtractingId(null);
  }

  const sortedImpact = [...impact].sort((a, b) => {
    const av = parseFloat((a as any)[sortMetric] || "0");
    const bv = parseFloat((b as any)[sortMetric] || "0");
    return bv - av;
  });

  const employees = Array.from(new Set(logs.map(l => l.employee_id))).map(eid => {
    const l = logs.find(x => x.employee_id === eid);
    return { id: eid, name: l?.employee_name || eid };
  });
  const filteredLogs = filterEmployee === "all" ? logs : logs.filter(l => l.employee_id === filterEmployee);
  const filteredMemory = filterEmployee === "all" ? memory : memory.filter(m => m.employee_id === filterEmployee);
  const filteredSugg = filterEmployee === "all" ? suggestions : suggestions.filter(s => s.employee_id === filterEmployee);

  const TABS = [
    { key: "live",          label: "Live Feed",    icon: RadioTower },
    { key: "memory",        label: "Memory",       icon: Brain },
    { key: "deployments",   label: "Agents",       icon: Shield },
    { key: "intelligence",  label: "Intelligence", icon: Cpu },
    { key: "optimize",      label: "10X Optimize", icon: Sparkles },
    { key: "subagents",     label: "Sub-Agents",   icon: Users },
    { key: "scores",        label: "Scores",       icon: BarChart2 },
    { key: "impact",        label: "Impact",       icon: TrendingUp },
    { key: "strategy",      label: "Strategy",     icon: Target },
  ] as const;

  return (
    <div className="rounded-2xl overflow-hidden border border-border bg-card">
      {/* Header */}
      <div className="px-6 py-5 flex items-center gap-4 border-b border-border" style={{ background: "linear-gradient(135deg,#050510 0%,#0d1117 100%)" }}>
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: "linear-gradient(135deg,#1e293b,#0f172a)", border: `1px solid ${ORANGE}50`, boxShadow: `0 0 20px ${ORANGE}20` }}>
          <Bot className="w-6 h-6" style={{ color: ORANGE }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-black text-base text-white tracking-widest">SUPER AGENT BLACKOPS</span>
            <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full" style={{ background: `${ORANGE}20`, color: ORANGE, border: `1px solid ${ORANGE}40` }}>P2P PORTAL · PHASE 2</span>
            {stats && <span className="text-xs text-green-400 font-bold flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse inline-block" />{stats.total_actions} actions logged</span>}
          </div>
          <p className="text-xs text-white/40 mt-1">Observe · Learn · Fingerprint · 10X · Automate</p>
        </div>
        <button onClick={fetchAll} className="p-2 rounded-xl hover:bg-white/5 transition-colors flex items-center gap-1.5 border border-white/10 text-white/40 hover:text-white/70">
          <Activity className="w-4 h-4" />
          <span className="text-xs font-semibold hidden sm:inline">Refresh</span>
        </button>
      </div>

      {/* KPI cards */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 p-4 border-b border-border bg-muted/5">
          {[
            { label: "Active Agents",   value: deployments.filter(d => d.is_active).length, icon: Shield,   color: ORANGE },
            { label: "Actions Logged",  value: stats.total_actions,                          icon: Activity,  color: "#3b82f6" },
            { label: "10X Suggestions", value: suggestions.length,                           icon: Sparkles,  color: "#8b5cf6" },
            { label: "Fingerprinted",   value: fingerprints.length,                          icon: Cpu,       color: "#22c55e" },
            { label: "Sub-Agents Live", value: subagents.filter(sa => sa.assignments.length > 0).length, icon: Users, color: "#f59e0b" },
          ].map((k, i) => (
            <div key={i} className="bg-card rounded-xl border border-border p-4 shadow-sm">
              <div className="p-2 rounded-lg w-fit mb-2.5" style={{ background: k.color + "15" }}>
                <k.icon className="w-4 h-4" style={{ color: k.color }} />
              </div>
              <div className="text-2xl font-black text-foreground tabular-nums">{k.value}</div>
              <div className="text-xs text-muted-foreground font-semibold mt-0.5">{k.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-border overflow-x-auto">
        <div className="flex gap-1 p-2 w-max min-w-full">
          {TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`flex-shrink-0 flex items-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                tab === t.key ? "text-white shadow-sm" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
              style={tab === t.key ? { background: ORANGE } : {}}>
              <t.icon className="w-3.5 h-3.5 flex-shrink-0" /> {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Employee filter */}
      {employees.length > 0 && (
        <div className="px-5 py-3 border-b border-border bg-muted/5 flex items-center gap-3 flex-wrap">
          <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Filter by agent:</span>
          <select value={filterEmployee} onChange={e => setFilterEmployee(e.target.value)}
            className="text-sm font-semibold bg-card border border-border rounded-xl px-3 py-2 text-foreground outline-none focus:border-orange-500 transition-colors">
            <option value="all">All Employees</option>
            {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          {filterEmployee !== "all" && (
            <button onClick={() => setFilterEmployee("all")} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-muted transition-colors">
              <X className="w-3 h-3" /> Clear
            </button>
          )}
        </div>
      )}

      <div className="p-5">
        {loading ? (
          <div className="flex items-center justify-center py-12 gap-2">
            <Bot className="w-5 h-5 text-muted-foreground animate-pulse" />
            <span className="text-sm text-muted-foreground">Super Agent BlackOps initializing…</span>
          </div>
        ) : tab === "live" ? (
          <div className="space-y-3">
            {filteredLogs.length === 0 ? (
              <div className="text-center py-12"><RadioTower className="w-8 h-8 text-muted-foreground mx-auto mb-3 opacity-40" /><p className="text-sm text-muted-foreground">No activity yet</p></div>
            ) : filteredLogs.map(log => (
              <div key={log.id} className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
                <div className="flex items-center gap-4 px-4 py-4 cursor-pointer hover:bg-muted/30 transition-colors" onClick={() => setExpanded(expanded === log.id ? null : log.id)}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: (ACTION_COLORS[log.action_type] || "#6b7280") + "20" }}>
                    <Zap className="w-5 h-5" style={{ color: ACTION_COLORS[log.action_type] || "#6b7280" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-foreground truncate">{log.action_label}</span>
                      <ActionBadge type={log.action_type} />
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-muted-foreground font-semibold">{log.employee_name}</span>
                      <span className="text-muted-foreground/40">·</span>
                      <span className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" />{timeAgo(log.created_at)}</span>
                    </div>
                  </div>
                  {expanded === log.id ? <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
                </div>
                {expanded === log.id && (
                  <div className="px-4 pb-4 pt-2 border-t border-border bg-muted/10">
                    {log.context && <p className="text-sm text-muted-foreground mb-3 leading-relaxed">{log.context}</p>}
                    {log.payload && Object.keys(log.payload).length > 0 && (
                      <pre className="text-xs text-foreground/70 bg-muted rounded-xl p-3 overflow-x-auto whitespace-pre-wrap">{JSON.stringify(log.payload, null, 2)}</pre>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

        ) : tab === "memory" ? (
          <div className="space-y-3">
            {filteredMemory.length === 0 ? (
              <div className="text-center py-12"><Brain className="w-8 h-8 text-muted-foreground mx-auto mb-3 opacity-40" /><p className="text-sm text-muted-foreground">No memory built yet</p></div>
            ) : filteredMemory.map(m => (
              <div key={m.id} className="flex items-start gap-4 px-4 py-4 rounded-2xl border border-border bg-card shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center flex-shrink-0 mt-0.5"><Brain className="w-5 h-5 text-purple-500" /></div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-black uppercase tracking-widest text-muted-foreground">{m.memory_key.replace(/_/g, " ")}</span>
                    <span className="text-xs font-bold px-1.5 py-0.5 rounded-full" style={{ background: `rgba(139,92,246,0.15)`, color: "#8b5cf6" }}>{Math.round(m.confidence * 100)}%</span>
                  </div>
                  <p className="text-sm font-semibold text-foreground leading-relaxed">{m.memory_value}</p>
                  <p className="text-xs text-muted-foreground mt-1">{m.employee_name} · {timeAgo(m.updated_at)}</p>
                </div>
              </div>
            ))}
          </div>

        ) : tab === "deployments" ? (
          <div className="space-y-3">
            {deployments.length === 0 ? (
              <div className="text-center py-12"><Shield className="w-8 h-8 text-muted-foreground mx-auto mb-3 opacity-40" /><p className="text-sm text-muted-foreground">No deployments yet</p></div>
            ) : deployments.map(d => (
              <div key={d.id} className="rounded-xl border overflow-hidden" style={{ borderColor: d.is_active ? `${ORANGE}40` : "var(--border)" }}>
                <div className="flex items-center gap-3 px-4 py-3" style={{ background: d.is_active ? `${ORANGE}08` : "var(--muted)" }}>
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 font-black text-sm text-white" style={{ background: d.is_active ? `linear-gradient(135deg,${ORANGE},#ea580c)` : "#374151" }}>{d.employee_name.charAt(0).toUpperCase()}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-foreground">{d.employee_name}</span>
                      {d.is_active
                        ? <span className="text-[9px] font-black uppercase tracking-widest flex items-center gap-1" style={{ color: ORANGE }}><span className="w-1.5 h-1.5 rounded-full animate-pulse inline-block" style={{ background: ORANGE }} />ACTIVE</span>
                        : <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">PAUSED</span>}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                      {d.role && <span className="text-xs text-muted-foreground">{d.role}</span>}
                      <span className="text-xs text-muted-foreground">{d.action_count} actions</span>
                      {d.last_seen && <span className="text-xs text-muted-foreground">last seen {timeAgo(d.last_seen)}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => analyzeFingerprint(d.employee_id, d.employee_name)} disabled={analyzingId === d.employee_id}
                      className="text-xs font-bold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5" style={{ background: `${ORANGE}15`, color: ORANGE, border: `1px solid ${ORANGE}30` }}>
                      {analyzingId === d.employee_id ? <><RefreshCw className="w-2.5 h-2.5 animate-spin" />Analyzing</> : <><Cpu className="w-2.5 h-2.5" />Analyze</>}
                    </button>
                    <button onClick={() => toggleDeployment(d)} className="p-1 rounded-lg transition-colors hover:bg-muted">
                      {d.is_active ? <ToggleRight className="w-5 h-5" style={{ color: ORANGE }} /> : <ToggleLeft className="w-5 h-5 text-muted-foreground" />}
                    </button>
                  </div>
                </div>
                {memory.filter(m => m.employee_id === d.employee_id).length > 0 && (
                  <div className="px-4 py-2 border-t border-border bg-muted/10 flex gap-4 flex-wrap">
                    {memory.filter(m => m.employee_id === d.employee_id).slice(0, 3).map(m => (
                      <div key={m.id} className="text-[10px]">
                        <span className="text-muted-foreground font-bold uppercase tracking-widest">{m.memory_key.replace(/_/g, " ")}: </span>
                        <span className="text-foreground font-semibold">{m.memory_value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

        ) : tab === "intelligence" ? (
          <div className="space-y-4">
            <div className="text-sm font-bold text-foreground flex items-center gap-2">
              <Cpu className="w-4 h-4" style={{ color: ORANGE }} /> Behavioral Fingerprints <span className="text-xs font-normal text-muted-foreground">— AI-Analyzed per employee</span>
            </div>
            {fingerprints.length === 0 ? (
              <div className="text-center py-10">
                <Cpu className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-30" />
                <p className="text-sm text-muted-foreground mb-3">No fingerprints yet — click Analyze on any deployed agent</p>
                {deployments.length > 0 && (
                  <button onClick={() => analyzeFingerprint(deployments[0].employee_id, deployments[0].employee_name)}
                    disabled={!!analyzingId}
                    className="px-4 py-2 rounded-xl text-sm font-bold text-white transition-all"
                    style={{ background: `linear-gradient(135deg,${ORANGE},#ea580c)` }}>
                    {analyzingId ? "Analyzing…" : `Analyze ${deployments[0].employee_name}`}
                  </button>
                )}
              </div>
            ) : fingerprints.map(fp => {
              const stage = STAGE_META[fp.automation_stage] || STAGE_META.observation;
              return (
                <div key={fp.id} className="rounded-2xl border border-border overflow-hidden">
                  <div className="px-5 py-4 flex items-center gap-3" style={{ background: "linear-gradient(135deg,#0a0a18,#111827)" }}>
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg text-white flex-shrink-0" style={{ background: `linear-gradient(135deg,${stage.color},${stage.color}99)` }}>
                      {fp.employee_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-white font-black text-sm">{fp.employee_name}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded" style={{ background: stage.color + "25", color: stage.color, border: `1px solid ${stage.color}40` }}>{stage.label}</span>
                        <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${stage.pct}%`, background: stage.color }} /></div>
                        <span className="text-[9px] text-white/40">{stage.pct}%</span>
                      </div>
                    </div>
                    <button onClick={() => analyzeFingerprint(fp.employee_id, fp.employee_name)} disabled={analyzingId === fp.employee_id}
                      className="text-xs font-bold px-3 py-1.5 rounded-xl text-white/70 hover:text-white border border-white/15 hover:border-white/30 transition-all flex items-center gap-1.5">
                      <RefreshCw className={`w-3.5 h-3.5 ${analyzingId === fp.employee_id ? "animate-spin" : ""}`} />Re-analyze
                    </button>
                  </div>
                  <div className="p-5 space-y-4">
                    {[
                      { label: "Tone Profile", value: fp.tone_profile, color: "#3b82f6" },
                      { label: "Work Style",   value: fp.work_style,   color: "#8b5cf6" },
                      { label: "Top Strengths", value: fp.top_strengths, color: "#22c55e" },
                      { label: "Risk Flags",   value: fp.risk_flags,   color: "#ef4444" },
                    ].map(({ label, value, color }) => value ? (
                      <div key={label}>
                        <div className="flex items-center gap-1.5 mb-1">
                          <div className="w-2 h-2 rounded-full" style={{ background: color }} />
                          <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">{label}</span>
                        </div>
                        <p className="text-xs text-foreground leading-relaxed">{value}</p>
                      </div>
                    ) : null)}
                  </div>
                  <div className="px-5 py-3 border-t border-border bg-muted/10 text-xs text-muted-foreground">Updated {timeAgo(fp.updated_at)}</div>
                </div>
              );
            })}
          </div>

        ) : tab === "optimize" ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-foreground flex items-center gap-2"><Sparkles className="w-4 h-4" style={{ color: ORANGE }} />10X Optimization Feed <span className="text-xs font-normal text-muted-foreground">— AI-Generated</span></div>
              <div className="flex gap-2 text-xs">
                <span className="px-3 py-1 rounded-full bg-muted text-muted-foreground font-semibold">{filteredSugg.filter(s => !s.reviewed).length} pending</span>
                <span className="px-3 py-1 rounded-full bg-green-500/10 text-green-600 font-semibold">{filteredSugg.filter(s => s.approved).length} approved</span>
              </div>
            </div>
            {filteredSugg.length === 0 ? (
              <div className="text-center py-12">
                <Sparkles className="w-8 h-8 text-muted-foreground mx-auto mb-3 opacity-40" />
                <p className="text-sm text-muted-foreground">No suggestions yet — log some actions and the AI will analyze them</p>
              </div>
            ) : filteredSugg.map(s => (
              <div key={s.id} className="rounded-xl border overflow-hidden" style={{ borderColor: s.approved ? "#22c55e40" : s.reviewed ? "var(--border)" : `${ORANGE}30` }}>
                <div className="flex items-center gap-3 px-4 py-3" style={{ background: s.approved ? "rgba(34,197,94,0.05)" : "var(--muted)/20" }}>
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: ACTION_COLORS[s.action_type] + "20" }}>
                    <ArrowUpRight className="w-3 h-3" style={{ color: ACTION_COLORS[s.action_type] || ORANGE }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-foreground truncate">{s.action_label}</span>
                      <ActionBadge type={s.action_type} />
                      <span className="text-[9px] font-black px-1 py-0.5 rounded ml-auto" style={{ background: s.impact_score >= 8 ? "#ef444420" : s.impact_score >= 5 ? `${ORANGE}20` : "#6b728020", color: s.impact_score >= 8 ? "#ef4444" : s.impact_score >= 5 ? ORANGE : "#6b7280" }}>
                        {s.impact_score}/10 impact
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{s.employee_name} · {timeAgo(s.created_at)}</p>
                  </div>
                </div>
                <div className="px-4 py-3 space-y-3">
                  {s.better_version && (
                    <div>
                      <div className="text-[9px] font-black uppercase tracking-widest text-blue-500 mb-1 flex items-center gap-1"><TrendingUp className="w-2.5 h-2.5" />Better Version</div>
                      <p className="text-xs text-foreground leading-relaxed bg-blue-500/5 rounded-lg px-3 py-2 border border-blue-500/15">{s.better_version}</p>
                    </div>
                  )}
                  {s.high_conv_version && (
                    <div>
                      <div className="text-[9px] font-black uppercase tracking-widest mb-1 flex items-center gap-1" style={{ color: ORANGE }}><Star className="w-2.5 h-2.5" />High-Converting Version</div>
                      <p className="text-xs text-foreground leading-relaxed px-3 py-2 rounded-lg border" style={{ background: `${ORANGE}08`, borderColor: `${ORANGE}25` }}>{s.high_conv_version}</p>
                    </div>
                  )}
                  {s.missed_opp && (
                    <div>
                      <div className="text-[9px] font-black uppercase tracking-widest text-amber-500 mb-1 flex items-center gap-1"><AlertTriangle className="w-2.5 h-2.5" />Missed Opportunity</div>
                      <p className="text-xs text-foreground leading-relaxed bg-amber-500/5 rounded-lg px-3 py-2 border border-amber-500/15">{s.missed_opp}</p>
                    </div>
                  )}
                  {!s.reviewed && (
                    <div className="flex gap-2 pt-1">
                      <button onClick={() => reviewSuggestion(s.id, false)} className="flex-1 py-2 rounded-lg text-[11px] font-bold border border-border text-muted-foreground hover:border-red-300 hover:text-red-500 transition-all flex items-center justify-center gap-1.5">
                        <XCircle className="w-3 h-3" />Dismiss
                      </button>
                      <button onClick={() => reviewSuggestion(s.id, true)} className="flex-1 py-2 rounded-lg text-[11px] font-black text-white transition-all flex items-center justify-center gap-1.5" style={{ background: `linear-gradient(135deg,${ORANGE},#ea580c)` }}>
                        <CheckCircle className="w-3 h-3" />Approve
                      </button>
                    </div>
                  )}
                  {s.reviewed && (
                    <div className={`text-xs font-bold flex items-center gap-1.5 ${s.approved ? "text-green-500" : "text-muted-foreground"}`}>
                      {s.approved ? <><CheckCircle className="w-3 h-3" />Approved</> : <><XCircle className="w-3 h-3" />Dismissed</>}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

        ) : tab === "subagents" ? (
          <div className="space-y-3">
            <div className="text-sm font-bold text-foreground flex items-center gap-2"><Users className="w-4 h-4" style={{ color: ORANGE }} />BlackOps Unit Registry <span className="text-xs font-normal text-muted-foreground">— Assign to employees or campaigns</span></div>
            {subagents.map(sa => {
              const assigned = sa.assignments.length > 0;
              return (
                <div key={sa.id} className="rounded-xl border overflow-hidden" style={{ borderColor: assigned ? `${ORANGE}35` : "var(--border)" }}>
                  <div className="flex items-center gap-3 px-4 py-3" style={{ background: assigned ? `${ORANGE}06` : "var(--muted)/30" }}>
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center text-xl flex-shrink-0 border border-border bg-muted">{sa.icon}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-foreground">{sa.name}</span>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: sa.stage === "active" ? "#22c55e20" : "#6b728020", color: sa.stage === "active" ? "#22c55e" : "#6b7280" }}>
                          {sa.stage === "active" ? "● READY" : "○ PENDING"}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-muted-foreground mt-0.5">{sa.specialty}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{sa.description}</p>
                    </div>
                  </div>
                  {/* Assignment controls */}
                  <div className="px-4 py-3 border-t border-border bg-muted/10">
                    {assigned ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-green-500 flex items-center gap-1.5"><CheckCircle className="w-3.5 h-3.5" />Assigned to {sa.assignments.length} agent{sa.assignments.length > 1 ? "s" : ""}</span>
                        {employees.map(emp => {
                          const isAssigned = sa.assignments.some(a => a.employee_id === emp.id);
                          return isAssigned ? (
                            <span key={emp.id} className="text-xs px-2.5 py-1 rounded-full font-bold" style={{ background: `${ORANGE}15`, color: ORANGE }}>{emp.name}</span>
                          ) : null;
                        })}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs text-muted-foreground font-semibold">Assign to:</span>
                        {employees.map(emp => (
                          <button key={emp.id} onClick={() => assignSubAgent(sa.id, emp.id)} disabled={sa.stage !== "active"}
                            className="text-xs font-bold px-3 py-1.5 rounded-xl border transition-all hover:border-orange-400 hover:text-orange-500 disabled:opacity-40"
                            style={{ borderColor: "var(--border)", color: "var(--muted-foreground)" }}>
                            + {emp.name}
                          </button>
                        ))}
                        {employees.length === 0 && <span className="text-xs text-muted-foreground">Deploy an agent first to assign</span>}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

        ) : tab === "scores" ? (
          <div className="space-y-4">
            <div className="text-sm font-bold text-foreground flex items-center gap-2"><BarChart2 className="w-4 h-4" style={{ color: ORANGE }} />Performance & Automation Readiness Scores</div>
            {scores.length === 0 ? (
              <div className="text-center py-10">
                <Target className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-30" />
                <p className="text-sm text-muted-foreground mb-3">No scores yet — deploy agents and run analysis</p>
                {deployments.length > 0 && (
                  <button onClick={() => computeScores(deployments[0].employee_id, deployments[0].employee_name)}
                    className="px-4 py-2 rounded-xl text-sm font-bold text-white" style={{ background: `linear-gradient(135deg,${ORANGE},#ea580c)` }}>
                    Compute Scores
                  </button>
                )}
              </div>
            ) : scores.map(sc => {
              const stage = STAGE_META[sc.stage] || STAGE_META.observation;
              return (
                <div key={sc.employee_id} className="rounded-2xl border border-border overflow-hidden">
                  <div className="flex items-center gap-3 px-5 py-4" style={{ background: "linear-gradient(135deg,#0a0a18,#0d1117)" }}>
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg text-white flex-shrink-0" style={{ background: `linear-gradient(135deg,${stage.color},${stage.color}80)` }}>{sc.employee_name.charAt(0).toUpperCase()}</div>
                    <div className="flex-1 min-w-0">
                      <div className="text-white font-black text-sm">{sc.employee_name}</div>
                      <span className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded" style={{ background: stage.color + "25", color: stage.color }}>{stage.label}</span>
                    </div>
                    <button onClick={() => computeScores(sc.employee_id, sc.employee_name)}
                      className="text-xs font-bold px-3 py-1.5 rounded-xl text-white/60 hover:text-white border border-white/15 flex items-center gap-1.5 transition-all">
                      <RefreshCw className="w-3.5 h-3.5" />Recompute
                    </button>
                  </div>
                  <div className="p-5 grid grid-cols-2 gap-4">
                    {[
                      { label: "Performance Score",       value: sc.performance_score,    color: ORANGE,      desc: "Activity volume + diversity + stage" },
                      { label: "Improvement Score",        value: sc.improvement_score,    color: "#22c55e",   desc: "AI suggestions approved rate" },
                      { label: "Automation Readiness",     value: sc.automation_readiness, color: "#8b5cf6",   desc: "How ready for AI replacement" },
                      { label: "AI Enhancement Delta",     value: sc.ai_delta,             color: "#3b82f6",   desc: "How much AI can amplify this person" },
                    ].map(({ label, value, color, desc }) => (
                      <div key={label} className="space-y-2">
                        <div>
                          <div className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">{label}</div>
                          <div className="text-2xl font-black" style={{ color }}>{value}<span className="text-base text-muted-foreground">/100</span></div>
                        </div>
                        <ScoreBar value={value} color={color} />
                        <p className="text-[9px] text-muted-foreground">{desc}</p>
                      </div>
                    ))}
                  </div>
                  <div className="px-5 py-3 border-t border-border bg-muted/10 flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">{sc.total_actions} actions observed · updated {timeAgo(sc.last_computed)}</span>
                    <span className="text-xs font-bold" style={{ color: sc.automation_readiness >= 65 ? "#22c55e" : sc.automation_readiness >= 30 ? ORANGE : "#6b7280" }}>
                      {sc.automation_readiness >= 65 ? "→ Ready for automation review" : sc.automation_readiness >= 30 ? "→ Enhancement phase" : "→ Still learning"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : tab === "impact" ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-sm font-bold text-foreground flex items-center gap-2"><TrendingUp className="w-4 h-4" style={{ color: ORANGE }} />Contractor Impact Intelligence <span className="text-xs font-normal text-muted-foreground">— Sortable Leaderboard</span></div>
              <select value={sortMetric} onChange={e => setSortMetric(e.target.value)}
                className="text-xs font-bold bg-muted border border-border rounded-lg px-2 py-1 text-foreground outline-none">
                {[
                  ["total_revenue","Revenue"],["total_leads","Leads"],["total_traffic","Traffic"],
                  ["total_clicks","Clicks"],["total_demos","Demos"],["total_closes","Closes"],
                  ["total_engagement","Engagement"],["avg_replication","Replication Readiness"],
                  ["avg_scale_potential","Scale Potential"],["avg_automation_fit","Automation Fit"],
                  ["conversion_rate","Conversion Rate"],
                ].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            {sortedImpact.length === 0 ? (
              <div className="text-center py-12">
                <TrendingUp className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-30" />
                <p className="text-sm text-muted-foreground mb-2">No attribution data yet</p>
                <p className="text-xs text-muted-foreground">Log attribution events via <code className="bg-muted px-1 rounded">POST /api/blackops/attribution/log</code></p>
              </div>
            ) : sortedImpact.map((row, i) => {
              const repScore = parseInt(row.avg_replication || "0");
              const scaleScore = parseInt(row.avg_scale_potential || "0");
              const autoScore = parseInt(row.avg_automation_fit || "0");
              const isTop = i === 0;
              return (
                <div key={row.employee_id} className="rounded-2xl overflow-hidden border" style={{ borderColor: isTop ? `${ORANGE}50` : "var(--border)" }}>
                  <div className="flex items-center gap-3 px-5 py-3" style={{ background: isTop ? "linear-gradient(135deg,#0a0a18,#111827)" : "var(--muted)/30" }}>
                    <div className="w-8 h-8 rounded-xl flex items-center justify-center font-black text-sm text-white flex-shrink-0" style={{ background: isTop ? `linear-gradient(135deg,${ORANGE},#ea580c)` : "#374151" }}>
                      {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`}
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className={`text-sm font-black ${isTop ? "text-white" : "text-foreground"}`}>{row.employee_name}</span>
                      {isTop && <span className="ml-2 text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded" style={{ background: `${ORANGE}25`, color: ORANGE }}>TOP PERFORMER</span>}
                    </div>
                    <div className={`text-xl font-black ${isTop ? "text-white" : "text-foreground"}`}>${parseFloat(row.total_revenue || "0").toLocaleString()}</div>
                  </div>
                  <div className="p-4 grid grid-cols-4 gap-3">
                    {[
                      { label: "Traffic",    value: row.total_traffic,    color: "#3b82f6" },
                      { label: "Leads",      value: row.total_leads,      color: "#8b5cf6" },
                      { label: "Demos",      value: row.total_demos,      color: ORANGE },
                      { label: "Closes",     value: row.total_closes,     color: "#22c55e" },
                      { label: "Warm Leads", value: row.total_warm_leads, color: "#f59e0b" },
                      { label: "Clicks",     value: row.total_clicks,     color: "#06b6d4" },
                      { label: "Engagement", value: row.total_engagement, color: "#ec4899" },
                      { label: "Conv Rate",  value: `${row.conversion_rate || "0"}%`, color: "#22c55e" },
                    ].map(({ label, value, color }) => (
                      <div key={label} className="text-center">
                        <div className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{label}</div>
                        <div className="text-sm font-black" style={{ color }}>{parseFloat(value as string || "0").toLocaleString()}</div>
                      </div>
                    ))}
                  </div>
                  <div className="px-4 pb-4 grid grid-cols-3 gap-3">
                    {[
                      { label: "Replication Readiness", value: repScore,   color: "#8b5cf6" },
                      { label: "Scale Potential",        value: scaleScore, color: ORANGE },
                      { label: "Automation Fit",         value: autoScore,  color: "#22c55e" },
                    ].map(({ label, value, color }) => (
                      <div key={label}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
                          <span className="text-[9px] font-black" style={{ color }}>{value}/100</span>
                        </div>
                        <ScoreBar value={value} color={color} />
                      </div>
                    ))}
                  </div>
                  <div className="px-4 py-2 border-t border-border bg-muted/10 flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Updated {timeAgo(row.last_updated)}</span>
                    <button onClick={() => extractStrategy(row.employee_id, row.employee_name)} disabled={extractingId === row.employee_id}
                      className="text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all"
                      style={{ background: `${ORANGE}15`, color: ORANGE, border: `1px solid ${ORANGE}30` }}>
                      {extractingId === row.employee_id ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" />Extracting…</> : <><Target className="w-3.5 h-3.5" />Extract Strategy</>}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

        ) : tab === "strategy" ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-sm font-bold text-foreground flex items-center gap-2"><Target className="w-4 h-4" style={{ color: ORANGE }} />Strategy Fingerprints <span className="text-xs font-normal text-muted-foreground">+ Enhancement Engine</span></div>
              {deployments.length > 0 && strategyFPs.length === 0 && (
                <button onClick={() => extractStrategy(deployments[0].employee_id, deployments[0].employee_name)} disabled={!!extractingId}
                  className="text-xs font-bold px-4 py-2 rounded-xl text-white flex items-center gap-1.5"
                  style={{ background: `linear-gradient(135deg,${ORANGE},#ea580c)` }}>
                  <Sparkles className="w-3.5 h-3.5" />{extractingId ? "Extracting…" : "Extract First Strategy"}
                </button>
              )}
            </div>
            {strategyFPs.length === 0 ? (
              <div className="text-center py-12">
                <Target className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-30" />
                <p className="text-sm text-muted-foreground">No strategy fingerprints yet</p>
                <p className="text-xs text-muted-foreground mt-1">Use "Extract Strategy" on the Impact tab or on any agent</p>
              </div>
            ) : strategyFPs.map(sfp => (
              <div key={sfp.id} className="rounded-2xl border border-border overflow-hidden">
                <div className="flex items-center gap-3 px-5 py-4" style={{ background: "linear-gradient(135deg,#050510,#0d1117)" }}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg text-white flex-shrink-0" style={{ background: `linear-gradient(135deg,${ORANGE},#ea580c)` }}>{sfp.employee_name.charAt(0)}</div>
                  <div className="flex-1"><div className="text-white font-black text-sm">{sfp.employee_name}</div><div className="text-xs text-white/40 mt-0.5">Strategy extracted · {timeAgo(sfp.updated_at)}</div></div>
                  <button onClick={() => extractStrategy(sfp.employee_id, sfp.employee_name)} disabled={extractingId === sfp.employee_id}
                    className="text-xs font-bold px-3 py-1.5 rounded-xl text-white/60 hover:text-white border border-white/15 flex items-center gap-1.5 transition-all">
                    <RefreshCw className={`w-3.5 h-3.5 ${extractingId === sfp.employee_id ? "animate-spin" : ""}`} />Re-extract
                  </button>
                </div>
                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { label: "Hook Structure",      value: sfp.hook_structure,      color: "#3b82f6" },
                      { label: "CTA Patterns",         value: sfp.cta_patterns,         color: "#8b5cf6" },
                      { label: "Follow-Up Cadence",    value: sfp.follow_up_cadence,    color: "#f59e0b" },
                      { label: "Conversion Timing",    value: sfp.conversion_timing,    color: "#22c55e" },
                      { label: "Platform Tactics",     value: sfp.platform_tactics,     color: "#06b6d4" },
                      { label: "Messaging Structure",  value: sfp.messaging_structure,  color: ORANGE },
                    ].filter(x => x.value).map(({ label, value, color }) => (
                      <div key={label} className="rounded-xl p-3" style={{ background: color + "08", border: `1px solid ${color}20` }}>
                        <div className="text-[9px] font-black uppercase tracking-widest mb-1" style={{ color }}>{label}</div>
                        <p className="text-xs text-foreground leading-relaxed">{value}</p>
                      </div>
                    ))}
                  </div>
                  {(sfp.enhanced_version || sfp.scaled_version || sfp.automation_version || sfp.cross_platform_version) && (
                    <div className="space-y-3 pt-2 border-t border-border">
                      <div className="text-xs font-bold text-muted-foreground flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" style={{ color: ORANGE }} />Enhancement Engine Output</div>
                      {[
                        { label: "Enhanced Version",        value: sfp.enhanced_version,        color: "#3b82f6",  icon: "⬆️" },
                        { label: "Scaled Version",           value: sfp.scaled_version,           color: ORANGE,    icon: "🚀" },
                        { label: "Automation Version",       value: sfp.automation_version,       color: "#8b5cf6", icon: "🤖" },
                        { label: "Cross-Platform Version",   value: sfp.cross_platform_version,   color: "#22c55e", icon: "🌐" },
                      ].filter(x => x.value).map(({ label, value, color, icon }) => (
                        <div key={label} className="rounded-xl p-3" style={{ background: color + "07", border: `1px solid ${color}20` }}>
                          <div className="text-[9px] font-black uppercase tracking-widest mb-1.5 flex items-center gap-1" style={{ color }}><span>{icon}</span>{label}</div>
                          <p className="text-xs text-foreground leading-relaxed">{value}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

// ── Deploy prompt hook ────────────────────────────────────────────────────────
export function useBlackOpsPrompt() {
  const [pending, setPending] = useState<{ employee_id: string; employee_name: string; role?: string } | null>(null);
  const [deployed, setDeployed] = useState(false);

  function promptDeploy(employee_id: string, employee_name: string, role?: string) { setPending({ employee_id, employee_name, role }); setDeployed(false); }
  async function confirmDeploy() {
    if (!pending) return;
    await fetch("/api/blackops/deploy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ platform: PLATFORM, ...pending }) });
    setDeployed(true); setPending(null);
  }
  function dismiss() { setPending(null); }

  const Modal = pending ? (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.75)", backdropFilter: "blur(4px)" }}>
      <div className="w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl" style={{ background: "linear-gradient(135deg,#050510,#0d1117)", border: `1px solid ${ORANGE}50` }}>
        <div className="px-6 pt-6 pb-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: `${ORANGE}20`, border: `1px solid ${ORANGE}50` }}><Bot className="w-5 h-5" style={{ color: ORANGE }} /></div>
            <div><div className="text-white font-black text-sm tracking-wide">Deploy Super Agent BlackOps?</div><div className="text-white/50 text-[11px] mt-0.5">New staff account detected</div></div>
            <button onClick={dismiss} className="ml-auto p-1 rounded-lg hover:bg-white/10"><X className="w-4 h-4 text-white/40" /></button>
          </div>
          <div className="rounded-xl px-4 py-3 mb-4" style={{ background: `${ORANGE}10`, border: `1px solid ${ORANGE}25` }}>
            <div className="text-white font-bold text-sm">{pending.employee_name}</div>
            {pending.role && <div className="text-white/50 text-xs mt-0.5">{pending.role}</div>}
          </div>
          <p className="text-white/60 text-xs leading-relaxed mb-5">BlackOps will silently observe every action, build a behavioral fingerprint, generate 10X optimizations, and track automation readiness — all without disrupting their workflow.</p>
          <div className="flex gap-2">
            <button onClick={dismiss} className="flex-1 py-2.5 rounded-xl text-sm font-bold border transition-all" style={{ color: "rgba(255,255,255,0.4)", borderColor: "rgba(255,255,255,0.12)" }}>Not Now</button>
            <button onClick={confirmDeploy} className="flex-1 py-2.5 rounded-xl text-sm font-black text-white transition-all flex items-center justify-center gap-2" style={{ background: `linear-gradient(135deg,${ORANGE},#ea580c)`, boxShadow: `0 4px 20px ${ORANGE}40` }}>
              <Play className="w-4 h-4" />Deploy BlackOps
            </button>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return { promptDeploy, Modal, deployed };
}

// ── Log utility ───────────────────────────────────────────────────────────────
export async function logBlackOpsAction(employee_id: string, employee_name: string, action_type: string, action_label: string, payload?: Record<string, any>, context?: string) {
  try {
    await fetch("/api/blackops/log", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ platform: PLATFORM, employee_id, employee_name, action_type, action_label, payload: payload || {}, context }) });
  } catch { }
}
