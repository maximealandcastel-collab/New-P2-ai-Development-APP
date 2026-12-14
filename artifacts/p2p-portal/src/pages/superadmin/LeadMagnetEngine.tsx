import { useState, useEffect, useRef, useCallback } from "react";
import {
  Upload, Zap, Users, MessageSquare, BarChart3, Send, Plus, Trash2,
  CheckCircle, XCircle, Pause, Play, RefreshCw, Download, Edit2, X, Phone,
  Key, Search, Globe, RotateCcw, ShieldCheck, AlertTriangle, Eye, EyeOff,
  ChevronRight, TrendingUp, BookOpen, Image, FileText, Sparkles, Star, Copy,
  Archive, Link2, Tag, Layers, Brain, Activity, Target, ArrowRight, Cpu,
  Radio, Clock, Flame, Repeat2, Bot,
} from "lucide-react";
import AgentBlackOps, { useBlackOpsPrompt } from "@/components/AgentBlackOps";

const API = "/api/enterprise";

type Segment = "enterprise_high" | "enterprise_low" | "app";
type SMSSegment = "enterprise_sms" | "app_sms";
type Tab = "leads" | "templates" | "campaigns" | "rails" | "sms" | "sources" | "analytics" | "rejected" | "director_bot" | "content_library" | "agent_blackops";

interface Lead {
  id: number; name: string; email: string; phone?: string; company?: string;
  title?: string; city?: string; source: string; segment: string; status: string;
  hunter_verified: boolean; notes?: string; created_at: string;
}
interface Template { id: number; name: string; segment: string; subject: string; body: string; cta_link: string; is_active: boolean; }
interface Campaign { id: number; segment: string; template_id: number; template_name: string; recipient_count: number; sent_count: number; status: string; created_at: string; completed_at?: string; }
interface Rail { id: number; name: string; segment: string; domain: string; from_email: string; resend_key_masked: string; warmup_stage: number; daily_cap: number; sent_today: number; total_sent: number; bounce_rate: string; complaint_rate?: string; status: string; is_paused: boolean; }
interface SMSContact { id: number; phone: string; name?: string; company?: string; segment: string; opt_out: boolean; status: string; }
interface KPI { enterprise_high_total: number; enterprise_low_total: number; app_leads_total: number; sms_total: number; hot_leads: number; paid_demos: number; campaigns_sent: number; revenue_30d: number; }
interface FunnelStage { cold: number; warm: number; engaged: number; demo: number; closed: number; }
interface IntegKey { id: number; service: string; key_masked: string; updated_at: string; }
interface VaultEntry { id: number; name: string; domain: string; from_email: string; key_masked: string; segment: string; status: string; burn_reason?: string; created_at: string; }
interface Keyword { id: number; keyword: string; created_at: string; }
interface BlastChecklist { checks: { key: string; label: string; pass: boolean }[]; allPass: boolean; recipientCount: number; funnelBreakdown: { cold: number; warm: number; engaged: number; demo: number }; template?: string; rail?: string; }
interface ContentItem {
  id: number; title: string; category: string; content_type: string; segment: string;
  headline?: string; subheadline?: string; body?: string; cta_text?: string; cta_url?: string;
  image_url?: string; psychological_hook: string; tags: string[]; status: string;
  usage_count: number; last_used_at?: string; created_at: string;
}

const SEGMENT_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  enterprise_high: { label: "Enterprise High", color: "#f97316", bg: "rgba(249,115,22,0.1)" },
  enterprise_low:  { label: "Enterprise Low",  color: "#FF6B00", bg: "rgba(99,102,241,0.1)" },
  app:             { label: "App Leads",        color: "#10b981", bg: "rgba(16,185,129,0.1)" },
};

const STATUS_COLORS: Record<string, string> = {
  new: "#6b7280", verified: "#10b981", sent: "#FF6B00", opened: "#f59e0b",
  clicked: "#f97316", replied: "#ec4899", demo_paid: "#22c55e",
  closed_won: "#15803d", closed_lost: "#ef4444", unsubscribed: "#9ca3af",
  invalid: "#ef4444", suppressed: "#374151",
};

const WARMUP_STAGES = [
  { day: 7,  cap: 50 },
  { day: 14, cap: 200 },
  { day: 21, cap: 500 },
  { day: 30, cap: 2000 },
];

function WarmupBar({ stage }: { stage: number }) {
  const pct = Math.min((stage / 30) * 100, 100);
  const color = stage >= 30 ? "#22c55e" : stage >= 21 ? "#f59e0b" : stage >= 7 ? "#f97316" : "#FF6B00";
  const label = stage >= 30 ? "Full Send Unlocked" : stage >= 21 ? `~${500} emails/day` : stage >= 14 ? `~${200} emails/day` : stage >= 7 ? `~${200} emails/day` : `~${50} emails/day (warming)`;
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginBottom: 4 }}>
        <span style={{ color: "var(--muted-foreground)", fontWeight: 600 }}>Domain Warm-up — Day {stage}</span>
        <span style={{ color }}>{label}</span>
      </div>
      <div style={{ height: 6, background: "rgba(255,255,255,0.08)", borderRadius: 99 }}>
        <div style={{ height: 6, width: `${pct}%`, background: color, borderRadius: 99, transition: "width 0.5s" }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9px", color: "rgba(255,255,255,0.25)", marginTop: 3 }}>
        {["Day 1", "Day 7", "Day 14", "Day 21", "Day 30+"].map(d => <span key={d}>{d}</span>)}
      </div>
    </div>
  );
}

export default function LeadMagnetEngine() {
  const [tab, setTab] = useState<Tab>("leads");
  const { promptDeploy: bopsPrompt, Modal: BopsModal } = useBlackOpsPrompt();
  const [segment, setSegment] = useState<Segment>("enterprise_high");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [rails, setRails] = useState<Rail[]>([]);
  const [smsContacts, setSmsContacts] = useState<SMSContact[]>([]);
  const [smsSegment, setSmsSegment] = useState<SMSSegment>("enterprise_sms");
  const [kpi, setKpi] = useState<KPI | null>(null);
  const [prevKpi, setPrevKpi] = useState<KPI | null>(null);
  const [funnelStats, setFunnelStats] = useState<Record<string, FunnelStage>>({});
  const [activityFeed, setActivityFeed] = useState<{ recent: any[]; velocity: { last_1h: number; last_6h: number; today: number }; top_cities: any[]; top_sources: any[]; segments_today: any[] } | null>(null);
  const [tickerPos, setTickerPos] = useState(0);
  const tickerRef = useRef<HTMLDivElement>(null);
  const [integKeys, setIntegKeys] = useState<IntegKey[]>([]);
  const [vault, setVault] = useState<VaultEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [blastModal, setBlastModal] = useState<Segment | null>(null);
  const [blastChecklist, setBlastChecklist] = useState<BlastChecklist | null>(null);
  const [blastChecklistLoading, setBlastChecklistLoading] = useState(false);
  const [blastResult, setBlastResult] = useState<any>(null);
  const [addLeadOpen, setAddLeadOpen] = useState(false);
  const [addSmsOpen, setAddSmsOpen] = useState(false);
  const [editTemplate, setEditTemplate] = useState<Template | null>(null);
  const [newTemplateOpen, setNewTemplateOpen] = useState(false);
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvResult, setCsvResult] = useState<any>(null);
  const csvRef = useRef<HTMLInputElement>(null);

  // Sources tab state
  const [apolloSearch, setApolloSearch] = useState({ titles: "gym owner,fitness director,studio owner", locations: "", keywords: "", page: 1 });
  const [apolloResults, setApolloResults] = useState<any[]>([]);
  const [apolloTotal, setApolloTotal] = useState(0);
  const [apolloLoading, setApolloLoading] = useState(false);
  const [hunterDomain, setHunterDomain] = useState("");
  const [hunterResults, setHunterResults] = useState<any[]>([]);
  const [hunterLoading, setHunterLoading] = useState(false);
  const [hunterBulkRunning, setHunterBulkRunning] = useState(false);
  const [hunterBulkResult, setHunterBulkResult] = useState<{ imported: number; skipped: number; domains_searched: number; errors: string[] } | null>(null);
  const [hunterBulkSegment, setHunterBulkSegment] = useState<Segment>("enterprise_high");
  const [newKeyService, setNewKeyService] = useState("apollo");
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [newKeyword, setNewKeyword] = useState("");
  const [autoGenRunning, setAutoGenRunning] = useState(false);
  const [autoGenResult, setAutoGenResult] = useState<{ imported: number; skipped: number; keywords_searched: number } | null>(null);
  const [newKeyValue, setNewKeyValue] = useState("");
  const [showKey, setShowKey] = useState<Record<string, boolean>>({});
  const [keyDeleteConfirm, setKeyDeleteConfirm] = useState<string | null>(null);
  const [importingApolloIds, setImportingApolloIds] = useState<Set<number>>(new Set());
  const [importedApolloEmails, setImportedApolloEmails] = useState<Set<string>>(new Set());

  // Vault state
  const [newVault, setNewVault] = useState({ name: "", domain: "", from_email: "", resend_key: "", segment: "enterprise_low" });
  const [vaultAddOpen, setVaultAddOpen] = useState(false);
  const [rotatingSegment, setRotatingSegment] = useState<string | null>(null);

  // Director bot state
  const [directorBotGymId, setDirectorBotGymId] = useState("");
  const [directorBotMessage, setDirectorBotMessage] = useState("");
  const [directorBotHistory, setDirectorBotHistory] = useState<{ role: string; content: string }[]>([]);
  const [directorBotLoading, setDirectorBotLoading] = useState(false);
  const [directorBotGymName, setDirectorBotGymName] = useState("");

  // Rejected leads state
  const [rejectedLeads, setRejectedLeads] = useState<any[]>([]);
  const [rejectedTotal, setRejectedTotal] = useState(0);
  const [rejectedLoading, setRejectedLoading] = useState(false);

  // Sequence Engine state
  const [seqStatus, setSeqStatus] = useState<any>(null);
  const [seqPlan, setSeqPlan] = useState<any>(null);
  const [seqLoading, setSeqLoading] = useState(false);
  const [seqExecuting, setSeqExecuting] = useState(false);
  const [seqModal, setSeqModal] = useState<Segment | null>(null);
  const [seqResult, setSeqResult] = useState<any>(null);
  const [seqThinking, setSeqThinking] = useState(false);
  const [seqThinkSeg, setSeqThinkSeg] = useState<Segment | null>(null);

  // Content Library state
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [contentLoading, setContentLoading] = useState(false);
  const [contentCategoryFilter, setContentCategoryFilter] = useState("all");
  const [contentSegmentFilter, setContentSegmentFilter] = useState("all");
  const [contentTypeFilter, setContentTypeFilter] = useState("all");
  const [contentSearch, setContentSearch] = useState("");
  const [contentModalOpen, setContentModalOpen] = useState(false);
  const [editContentItem, setEditContentItem] = useState<ContentItem | null>(null);
  const [contentViewItem, setContentViewItem] = useState<ContentItem | null>(null);
  const [newContentItem, setNewContentItem] = useState({
    title: "", category: "cold", content_type: "email", segment: "enterprise_high",
    headline: "", subheadline: "", body: "", cta_text: "", cta_url: "", image_url: "",
    psychological_hook: "authority", tags: "",
  });

  const [newLead, setNewLead] = useState({ name: "", email: "", phone: "", company: "", title: "", city: "", segment: "enterprise_high" as Segment });
  const [newSms, setNewSms] = useState({ phone: "", name: "", company: "", segment: "enterprise_sms" as SMSSegment });
  const [newTemplate, setNewTemplate] = useState({ name: "", segment: "enterprise_high", subject: "", body: "", cta_link: "" });

  const loadKpi = async () => {
    try { const r = await fetch(API + "/kpi"); const d = await r.json(); setKpi(d); } catch {}
  };
  const loadFunnelStats = async () => {
    try { const r = await fetch(API + "/funnel-stats"); const d = await r.json(); setFunnelStats(d); } catch {}
  };
  const loadLeads = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ segment, limit: "200" });
      if (search) params.set("search", search);
      if (statusFilter) params.set("status", statusFilter);
      const r = await fetch(`${API}/leads?${params}`);
      const d = await r.json();
      setLeads(d.leads || []);
      setTotal(d.total || 0);
    } catch {} finally { setLoading(false); }
  };
  const loadTemplates = async () => {
    try { const r = await fetch(API + "/templates"); const d = await r.json(); setTemplates(d.templates || []); } catch {}
  };
  const loadCampaigns = async () => {
    try { const r = await fetch(API + "/campaigns"); const d = await r.json(); setCampaigns(d.campaigns || []); } catch {}
  };
  const handleResend = async (c: Campaign) => {
    if (!confirm(`Resend "${c.template_name}" to ${c.segment} (${c.recipient_count?.toLocaleString()} leads)?`)) return;
    try {
      await fetch(API + "/campaigns/launch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ segment: c.segment, template_id: c.template_id, name: `${c.template_name} — Resend` }) });
      setTimeout(loadCampaigns, 800);
    } catch {}
  };
  const loadRails = async () => {
    try { const r = await fetch(API + "/sender-rails"); const d = await r.json(); setRails(d.rails || []); } catch {}
  };
  const loadSms = async () => {
    try { const r = await fetch(`${API}/sms?segment=${smsSegment}`); const d = await r.json(); setSmsContacts(d.contacts || []); } catch {}
  };
  const loadIntegKeys = async () => {
    try { const r = await fetch(API + "/integration-keys"); const d = await r.json(); setIntegKeys(d.keys || []); } catch {}
  };
  const loadKeywords = async () => {
    try { const r = await fetch(API + "/keywords"); const d = await r.json(); setKeywords(d.keywords || []); } catch {}
  };
  const handleAddKeyword = async () => {
    if (!newKeyword.trim()) return;
    try {
      const r = await fetch(API + "/keywords", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keyword: newKeyword.trim() }) });
      if (r.ok) { setNewKeyword(""); loadKeywords(); }
    } catch {}
  };
  const handleDeleteKeyword = async (id: number) => {
    try { await fetch(`${API}/keywords/${id}`, { method: "DELETE" }); loadKeywords(); } catch {}
  };
  const handleAutoGenerate = async () => {
    setAutoGenRunning(true); setAutoGenResult(null);
    try {
      const r = await fetch(API + "/keywords/auto-generate", { method: "POST" });
      const d = await r.json();
      if (!r.ok) { alert(d.error || "Auto-generate failed"); }
      else { setAutoGenResult(d); loadLeads(); }
    } catch (e: any) { alert("Auto-generate failed: " + e.message); }
    finally { setAutoGenRunning(false); }
  };
  const loadVault = async () => {
    try { const r = await fetch(API + "/sender-vault"); const d = await r.json(); setVault(d.vault || []); } catch {}
  };
  const loadRejected = async () => {
    setRejectedLoading(true);
    try { const r = await fetch(API + "/rejected-leads"); const d = await r.json(); setRejectedLeads(d.rejected || []); setRejectedTotal(d.total || 0); } catch {}
    finally { setRejectedLoading(false); }
  };

  const loadContent = async () => {
    setContentLoading(true);
    try {
      const params = new URLSearchParams();
      if (contentCategoryFilter !== "all") params.set("category", contentCategoryFilter);
      if (contentSegmentFilter !== "all") params.set("segment", contentSegmentFilter);
      if (contentTypeFilter !== "all") params.set("content_type", contentTypeFilter);
      if (contentSearch) params.set("search", contentSearch);
      const r = await fetch(`${API}/content?${params}`);
      const d = await r.json();
      setContentItems(d.items || []);
    } catch {} finally { setContentLoading(false); }
  };

  const loadSeqStatus = async () => {
    setSeqLoading(true);
    try { const r = await fetch(API + "/sequence/status"); const d = await r.json(); setSeqStatus(d); } catch {}
    finally { setSeqLoading(false); }
  };

  const handleComputeSequence = async (seg: Segment) => {
    setSeqThinking(true); setSeqThinkSeg(seg); setSeqPlan(null); setSeqResult(null);
    try {
      const r = await fetch(`${API}/sequence/compute/${seg}`, { method: "POST" });
      const d = await r.json();
      setSeqPlan(d);
      setSeqModal(seg);
    } catch {}
    finally { setSeqThinking(false); setSeqThinkSeg(null); }
    loadSeqStatus();
  };

  const handleExecuteSequence = async (seg: Segment) => {
    setSeqExecuting(true); setSeqResult(null);
    try {
      const r = await fetch(`${API}/sequence/execute/${seg}`, { method: "POST" });
      const d = await r.json();
      setSeqResult(d);
      setSeqPlan(null);
    } catch {}
    finally { setSeqExecuting(false); }
    loadSeqStatus();
    loadCampaigns();
    loadKpi();
    loadFunnelStats();
  };

  const handleCreateContent = async () => {
    const tagsArr = newContentItem.tags.split(",").map(t => t.trim()).filter(Boolean);
    const r = await fetch(API + "/content", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...newContentItem, tags: tagsArr }) });
    if (r.ok) {
      setContentModalOpen(false);
      setNewContentItem({ title: "", category: "cold", content_type: "email", segment: "enterprise_high", headline: "", subheadline: "", body: "", cta_text: "", cta_url: "", image_url: "", psychological_hook: "authority", tags: "" });
      loadContent();
    }
  };

  const handleUpdateContent = async () => {
    if (!editContentItem) return;
    await fetch(`${API}/content/${editContentItem.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(editContentItem) });
    setEditContentItem(null); loadContent();
  };

  const handleDeleteContent = async (id: number) => {
    if (!confirm("Delete this content piece?")) return;
    await fetch(`${API}/content/${id}`, { method: "DELETE" }); loadContent();
  };

  const handleArchiveContent = async (id: number, status: string) => {
    await fetch(`${API}/content/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: status === "archived" ? "active" : "archived" }) }); loadContent();
  };
  const sendDirectorBotMessage = async () => {
    if (!directorBotMessage.trim() || !directorBotGymId.trim() || directorBotLoading) return;
    const msg = directorBotMessage.trim();
    setDirectorBotHistory(h => [...h, { role: "user", content: msg }]);
    setDirectorBotMessage("");
    setDirectorBotLoading(true);
    try {
      const r = await fetch(API + "/director-bot/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, gym_id: directorBotGymId }),
      });
      const d = await r.json();
      if (r.ok) {
        setDirectorBotHistory(h => [...h, { role: "assistant", content: d.response }]);
        if (d.gym_name) setDirectorBotGymName(d.gym_name);
      } else {
        setDirectorBotHistory(h => [...h, { role: "error", content: d.error || "Bot error" }]);
      }
    } catch (e: any) {
      setDirectorBotHistory(h => [...h, { role: "error", content: "Network error: " + e.message }]);
    }
    setDirectorBotLoading(false);
  };

  useEffect(() => { loadKpi(); loadFunnelStats(); }, []);
  useEffect(() => { if (tab === "leads") loadLeads(); }, [tab, segment, search, statusFilter]);
  useEffect(() => { if (tab === "templates") loadTemplates(); }, [tab]);
  useEffect(() => { if (tab === "campaigns") { loadCampaigns(); loadFunnelStats(); loadSeqStatus(); } }, [tab]);
  useEffect(() => {
    if (tab !== "campaigns") return;
    const hasSending = campaigns.some(c => c.status === "sending");
    if (!hasSending) return;
    const iv = setInterval(loadCampaigns, 4000);
    return () => clearInterval(iv);
  }, [tab, campaigns]);
  useEffect(() => { if (tab === "rails") { loadRails(); loadVault(); } }, [tab]);
  useEffect(() => { if (tab === "sms") loadSms(); }, [tab, smsSegment]);
  useEffect(() => { if (tab === "sources") { loadIntegKeys(); loadKeywords(); } }, [tab]);
  useEffect(() => { if (tab === "rejected") loadRejected(); }, [tab]);
  useEffect(() => { if (tab === "analytics") { loadKpi(); loadFunnelStats(); loadRails(); loadCampaigns(); } }, [tab]);
  useEffect(() => { if (tab === "content_library") loadContent(); }, [tab, contentCategoryFilter, contentSegmentFilter, contentTypeFilter, contentSearch]);

  const handleAddLead = async () => {
    if (!newLead.name || !newLead.email) return;
    const r = await fetch(API + "/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newLead) });
    const d = await r.json();
    if (r.ok) { setAddLeadOpen(false); setNewLead({ name: "", email: "", phone: "", company: "", title: "", city: "", segment: "enterprise_high" }); loadLeads(); loadKpi(); }
    else alert(d.error || "Failed");
  };

  const handleAddSms = async () => {
    if (!newSms.phone) return;
    await fetch(API + "/sms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newSms) });
    setAddSmsOpen(false); setNewSms({ phone: "", name: "", company: "", segment: "enterprise_sms" }); loadSms();
  };

  const handleDeleteLead = async (id: number) => {
    if (!confirm("Remove this lead?")) return;
    await fetch(`${API}/leads/${id}`, { method: "DELETE" });
    loadLeads(); loadKpi();
  };

  const handleStatusChange = async (id: number, status: string) => {
    const lead = leads.find(l => l.id === id);
    await fetch(`${API}/leads/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    if (lead) {
      logBlackOpsAction("founder_p2", "Founder P2", "lead_move", `Lead ${lead.name} → ${status}`, { lead_id: id, lead_name: lead.name, from_status: lead.status, to_status: status, segment: lead.segment });
    }
    loadLeads();
  };

  const handleMoveSegment = async (id: number, seg: string) => {
    await fetch(`${API}/leads/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ segment: seg }) });
    loadLeads(); loadKpi();
  };

  const openBlastModal = (seg: Segment) => {
    setBlastModal(seg);
    setBlastResult(null);
  };

  const handleLaunch = async (seg: Segment) => {
    setBlastResult(null);
    const r = await fetch(API + "/campaigns/launch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ segment: seg }) });
    const d = await r.json();
    setBlastResult(d);
    if (r.ok) {
      logBlackOpsAction("founder_p2", "Founder P2", "campaign_launch", `Campaign launched → ${SEGMENT_LABELS[seg]?.label || seg}`, { segment: seg, recipient_count: d.recipientCount });
      loadCampaigns(); loadKpi(); loadFunnelStats();
    }
  };

  const handleActivateTemplate = async (id: number) => {
    await fetch(`${API}/templates/${id}/activate`, { method: "POST" });
    loadTemplates();
  };

  const handleSaveTemplate = async () => {
    if (!editTemplate) return;
    await fetch(`${API}/templates/${editTemplate.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(editTemplate) });
    setEditTemplate(null); loadTemplates();
  };

  const handleCreateTemplate = async () => {
    const r = await fetch(API + "/templates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newTemplate) });
    if (r.ok) { setNewTemplateOpen(false); setNewTemplate({ name: "", segment: "enterprise_high", subject: "", body: "", cta_link: "" }); loadTemplates(); }
  };

  const handleDeleteTemplate = async (id: number) => {
    if (!confirm("Delete this template?")) return;
    await fetch(`${API}/templates/${id}`, { method: "DELETE" });
    loadTemplates();
  };

  const handleToggleRail = async (rail: Rail) => {
    await fetch(`${API}/sender-rails/${rail.id}/pause`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paused: !rail.is_paused }) });
    loadRails();
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvImporting(true);
    const text = await file.text();
    const lines = text.trim().split("\n");
    const headers = lines[0].split(",").map(h => h.trim().toLowerCase().replace(/"/g, ""));
    const rows = lines.slice(1).map(line => {
      const vals = line.split(",").map(v => v.trim().replace(/"/g, ""));
      const obj: any = {};
      headers.forEach((h, i) => { obj[h] = vals[i] || ""; });
      return obj;
    }).filter(r => r.email);
    const r = await fetch(API + "/leads/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ leads: rows }) });
    const d = await r.json();
    setCsvResult(d); setCsvImporting(false);
    loadLeads(); loadKpi();
    if (csvRef.current) csvRef.current.value = "";
  };

  const exportCsv = () => {
    const headers = ["Name", "Email", "Phone", "Company", "Title", "City", "Source", "Segment", "Status", "Date Added"];
    const rows = leads.map(l => [l.name, l.email, l.phone || "", l.company || "", l.title || "", l.city || "", l.source, l.segment, l.status, new Date(l.created_at).toLocaleDateString()]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(",")).join("\n");
    const a = document.createElement("a"); a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download = `leads-${segment}-${Date.now()}.csv`; a.click();
  };

  // Apollo search
  const handleApolloSearch = async () => {
    setApolloLoading(true); setApolloResults([]);
    try {
      const r = await fetch(API + "/apollo/search", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titles: apolloSearch.titles.split(",").map(t => t.trim()).filter(Boolean),
          locations: apolloSearch.locations ? apolloSearch.locations.split(",").map(l => l.trim()).filter(Boolean) : [],
          keywords: apolloSearch.keywords,
          page: apolloSearch.page,
        }),
      });
      const d = await r.json();
      if (!r.ok) { alert(d.error); } else { setApolloResults(d.leads || []); setApolloTotal(d.total || 0); }
    } catch (e: any) { alert("Apollo search failed: " + e.message); }
    finally { setApolloLoading(false); }
  };

  const handleImportApolloLead = async (lead: any, idx: number) => {
    if (importedApolloEmails.has(lead.email)) return;
    setImportingApolloIds(prev => new Set(prev).add(idx));
    const r = await fetch(API + "/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...lead, segment: "enterprise_high" }) });
    const d = await r.json();
    if (r.ok || d.error?.includes("Duplicate")) {
      setImportedApolloEmails(prev => new Set(prev).add(lead.email));
      loadKpi();
    }
    setImportingApolloIds(prev => { const s = new Set(prev); s.delete(idx); return s; });
  };

  const handleImportAllApollo = async () => {
    const toImport = apolloResults.filter(l => l.email && !importedApolloEmails.has(l.email));
    for (let i = 0; i < toImport.length; i++) await handleImportApolloLead(toImport[i], i);
    loadKpi();
  };

  // Hunter bulk warm scrape
  const handleHunterBulkScrape = async () => {
    if (!confirm(`This will search 60+ major fitness/gym domains via Hunter.io and import all results as Warm leads under "${hunterBulkSegment}". This may take 2–4 minutes. Continue?`)) return;
    setHunterBulkRunning(true); setHunterBulkResult(null);
    try {
      const r = await fetch(API + "/hunter/bulk-warm-scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ segment: hunterBulkSegment, limit_per_domain: 100 }),
      });
      const d = await r.json();
      if (!r.ok) alert(d.error || "Bulk scrape failed");
      else { setHunterBulkResult(d); loadLeads(); loadKpi(); loadFunnelStats(); }
    } catch (e: any) { alert("Bulk scrape error: " + e.message); }
    finally { setHunterBulkRunning(false); }
  };

  // Hunter search
  const handleHunterSearch = async () => {
    if (!hunterDomain) return;
    setHunterLoading(true); setHunterResults([]);
    try {
      const r = await fetch(API + "/hunter/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ domain: hunterDomain }) });
      const d = await r.json();
      if (!r.ok) alert(d.error); else setHunterResults(d.emails || []);
    } catch (e: any) { alert("Hunter search failed"); }
    finally { setHunterLoading(false); }
  };

  // Integration keys
  const handleSaveKey = async () => {
    if (!newKeyValue) return;
    const r = await fetch(API + "/integration-keys", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ service: newKeyService, api_key: newKeyValue }) });
    if (r.ok) { setNewKeyValue(""); loadIntegKeys(); }
    else { const d = await r.json(); alert(d.error); }
  };

  const handleDeleteKey = async (service: string) => {
    if (keyDeleteConfirm !== service) { setKeyDeleteConfirm(service); return; }
    await fetch(`${API}/integration-keys/${service}`, { method: "DELETE" });
    setKeyDeleteConfirm(null); loadIntegKeys();
  };

  // Vault
  const handleAddVault = async () => {
    if (!newVault.name || !newVault.resend_key) return;
    const r = await fetch(API + "/sender-vault", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newVault) });
    if (r.ok) { setVaultAddOpen(false); setNewVault({ name: "", domain: "", from_email: "", resend_key: "", segment: "enterprise_low" }); loadVault(); }
    else { const d = await r.json(); alert(d.error); }
  };

  const handleDeleteVault = async (id: number) => {
    if (!confirm("Remove this key from vault?")) return;
    await fetch(`${API}/sender-vault/${id}`, { method: "DELETE" });
    loadVault();
  };

  const handleRotate = async (seg: string) => {
    setRotatingSegment(seg);
    const r = await fetch(API + "/rails/rotate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ segment: seg }) });
    const d = await r.json();
    if (r.ok) { alert(`✓ Rotated to: ${d.rotated_to}`); loadRails(); loadVault(); }
    else alert(d.error);
    setRotatingSegment(null);
  };

  const kpiItems = kpi ? [
    { label: "Enterprise High", value: kpi.enterprise_high_total, color: "#f97316" },
    { label: "Enterprise Low",  value: kpi.enterprise_low_total,  color: "#FF6B00" },
    { label: "App Leads",       value: kpi.app_leads_total,       color: "#10b981" },
    { label: "SMS Contacts",    value: kpi.sms_total,             color: "#06b6d4" },
    { label: "Hot Leads 🔥",   value: kpi.hot_leads,             color: "#ec4899" },
    { label: "Paid Demos",      value: kpi.paid_demos,            color: "#22c55e" },
    { label: "Campaigns Sent",  value: kpi.campaigns_sent,        color: "#f59e0b" },
  ] : [];

  const FUNNEL_COLS = [
    { key: "cold",    label: "Cold",    color: "#6b7280", desc: "New / Verified" },
    { key: "warm",    label: "Warm",    color: "#FF6B00", desc: "Sent / Opened" },
    { key: "engaged", label: "Engaged", color: "#f97316", desc: "Clicked / Replied" },
    { key: "demo",    label: "Demo",    color: "#22c55e", desc: "$77.77 Paid" },
    { key: "closed",  label: "Closed",  color: "#ec4899", desc: "Won / Lost" },
  ];

  const inputStyle: React.CSSProperties = { width: "100%", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px", boxSizing: "border-box" };
  const labelStyle: React.CSSProperties = { fontSize: "11px", fontWeight: 700, color: "var(--muted-foreground)", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px", display: "block" };

  return (
    <div style={{ fontFamily: "inherit", minHeight: "100vh", background: "var(--background)" }}>

      {/* ── ENTERPRISE MODULE HEADER ── */}
      <div style={{ background: "linear-gradient(135deg,#0a0f1e 0%,#111827 60%,#1a0a00 100%)", padding: "20px 24px 0", borderBottom: "2px solid rgba(249,115,22,0.35)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 32, height: 32, borderRadius: 8, background: "rgba(249,115,22,0.15)", border: "1px solid rgba(249,115,22,0.4)" }}>
            <Cpu size={16} color="#f97316" />
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontWeight: 900, fontSize: "18px", letterSpacing: "1px", color: "#ffffff" }}>Enterprise Module</span>
              <span style={{ padding: "2px 8px", background: "rgba(249,115,22,0.15)", border: "1px solid rgba(249,115,22,0.35)", borderRadius: 99, fontSize: "9px", fontWeight: 800, letterSpacing: "2px", textTransform: "uppercase", color: "#f97316" }}>P2P FitTech AI</span>
            </div>
            <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.4)", fontWeight: 500, marginTop: "1px" }}>Revenue Ops · Lead Magnet · Sequence Engine · Campaign Management</div>
          </div>
          <span style={{ marginLeft: "auto", fontSize: "11px", color: "rgba(255,255,255,0.4)", cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }} onClick={() => { loadKpi(); loadFunnelStats(); }}>
            <RefreshCw size={12} />Refresh
          </span>
        </div>

        {/* ── KPI BAR ── */}
        <div style={{ paddingTop: "14px", paddingBottom: "14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "10px" }}>
            <Zap size={13} color="#f97316" />
            <span style={{ fontWeight: 700, fontSize: "11px", letterSpacing: "2px", textTransform: "uppercase", color: "rgba(249,115,22,0.8)" }}>Lead Magnet Engine — Live KPIs</span>
          </div>
        <div style={{ display: "flex", gap: "12px", overflowX: "auto", paddingBottom: "4px" }}>
          {kpiItems.map(item => (
            <div key={item.label} style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${item.color}30`, borderRadius: "10px", padding: "8px 16px", minWidth: "110px", textAlign: "center", flexShrink: 0 }}>
              <div style={{ fontSize: "22px", fontWeight: 900, color: item.color }}>{item.value?.toLocaleString()}</div>
              <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.5)", fontWeight: 600, letterSpacing: "0.5px" }}>{item.label}</div>
            </div>
          ))}
          {!kpi && <div style={{ color: "rgba(255,255,255,0.3)", fontSize: "13px" }}>Loading metrics...</div>}
        </div>
        </div>{/* end KPI wrapper */}
      </div>{/* end Enterprise Module header */}

      {/* ── TABS ── */}
      <div style={{ display: "flex", gap: "4px", padding: "10px 16px 0", borderBottom: "2px solid rgba(249,115,22,0.3)", background: "#0d1117", overflowX: "auto", scrollbarWidth: "none" }}>
        {([
          { key: "leads",           label: "Leads",           icon: <Users size={13} /> },
          { key: "templates",       label: "Templates",        icon: <Edit2 size={13} /> },
          { key: "campaigns",       label: "Campaigns",        icon: <BarChart3 size={13} /> },
          { key: "rails",           label: "Sender Rails",     icon: <Send size={13} /> },
          { key: "sms",             label: "SMS Lists",        icon: <Phone size={13} /> },
          { key: "sources",         label: "Lead Sources",     icon: <Globe size={13} /> },
          { key: "analytics",       label: "Analytics",        icon: <TrendingUp size={13} /> },
          { key: "rejected",        label: "Rejected",         icon: <XCircle size={13} />, badge: rejectedTotal > 0 },
          { key: "content_library", label: "Content Library",  icon: <BookOpen size={13} /> },
          { key: "director_bot",    label: "Director Bot",     icon: <MessageSquare size={13} /> },
          { key: "agent_blackops",  label: "Agent BlackOps",   icon: <Bot size={13} /> },
        ] as { key: Tab; label: string; icon: React.ReactNode; badge?: boolean }[]).map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "9px 16px",
              border: tab === t.key ? "1px solid rgba(249,115,22,0.5)" : "1px solid rgba(255,255,255,0.1)",
              borderBottom: "none",
              background: tab === t.key ? "#f97316" : "rgba(255,255,255,0.05)",
              color: tab === t.key ? "#ffffff" : "rgba(255,255,255,0.75)",
              borderRadius: "8px 8px 0 0",
              cursor: "pointer",
              fontWeight: tab === t.key ? 700 : 600,
              fontSize: "12px",
              whiteSpace: "nowrap",
              letterSpacing: "0.3px",
              transition: "all 0.15s",
              flexShrink: 0,
            }}
          >
            {t.icon}{t.label}
            {t.badge && <span style={{ width: 7, height: 7, background: "#ef4444", borderRadius: "50%", position: "absolute", top: 6, right: 6 }} />}
          </button>
        ))}
      </div>

      <div style={{ padding: "clamp(12px, 3vw, 24px)" }}>

        {/* ── LEADS TAB ── */}
        {tab === "leads" && (
          <div>
            <div style={{ display: "flex", gap: "8px", marginBottom: "16px", flexWrap: "wrap", alignItems: "center" }}>
              {(["enterprise_high", "enterprise_low", "app"] as Segment[]).map(s => (
                <button key={s} onClick={() => setSegment(s)} style={{ padding: "8px 18px", borderRadius: "20px", border: `2px solid ${segment === s ? SEGMENT_LABELS[s].color : "rgba(255,255,255,0.2)"}`, background: segment === s ? SEGMENT_LABELS[s].bg : "rgba(255,255,255,0.04)", color: segment === s ? SEGMENT_LABELS[s].color : "rgba(255,255,255,0.7)", fontWeight: 700, fontSize: "12px", cursor: "pointer", letterSpacing: "0.3px" }}>
                  {SEGMENT_LABELS[s].label}
                </button>
              ))}
              <div style={{ flex: 1 }} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search leads..." style={{ padding: "8px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px", width: "180px" }} />
              <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ padding: "8px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px" }}>
                <option value="">All Statuses</option>
                {Object.keys(STATUS_COLORS).map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <button onClick={() => setAddLeadOpen(true)} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", background: "#f97316", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700, fontSize: "13px" }}>
                <Plus size={14} />Add Lead
              </button>
              <label style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", background: "var(--card)", border: "1px solid var(--border)", color: "var(--foreground)", borderRadius: "8px", cursor: "pointer", fontWeight: 700, fontSize: "13px" }}>
                <Upload size={14} />{csvImporting ? "Importing..." : "Import CSV"}
                <input ref={csvRef} type="file" accept=".csv" style={{ display: "none" }} onChange={handleCsvImport} />
              </label>
              <button onClick={exportCsv} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", background: "var(--card)", border: "1px solid var(--border)", color: "var(--foreground)", borderRadius: "8px", cursor: "pointer", fontSize: "13px" }}>
                <Download size={14} />Export
              </button>
            </div>

            {csvResult && (
              <div style={{ marginBottom: "12px", padding: "10px 16px", background: "rgba(34,197,94,0.1)", border: "1px solid #22c55e", borderRadius: "8px", fontSize: "13px", color: "#22c55e", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                Import complete: {csvResult.imported} imported, {csvResult.skipped} skipped
                <X size={14} style={{ cursor: "pointer" }} onClick={() => setCsvResult(null)} />
              </div>
            )}

            {/* Launch Campaign strip */}
            <div style={{ marginBottom: "16px", padding: "14px 18px", background: "linear-gradient(135deg,rgba(249,115,22,0.08),rgba(249,115,22,0.03))", border: "1px solid rgba(249,115,22,0.3)", borderRadius: "12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px" }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: "14px", color: "var(--foreground)" }}>⚡ Launch Campaign — {SEGMENT_LABELS[segment].label}</div>
                <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginTop: "2px" }}>{total.toLocaleString()} contacts · Active template auto-selected · Pre-send checklist runs automatically</div>
              </div>
              <button onClick={() => openBlastModal(segment)} style={{ padding: "10px 24px", background: "#f97316", color: "white", border: "none", borderRadius: "10px", cursor: "pointer", fontWeight: 800, fontSize: "14px", whiteSpace: "nowrap" }}>
                ⚡ Blast {SEGMENT_LABELS[segment].label}
              </button>
            </div>

            <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginBottom: "8px" }}>
              Showing {leads.length} of {total.toLocaleString()} {SEGMENT_LABELS[segment].label} leads
            </div>

            <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch", borderRadius: "12px", border: "1px solid var(--border)" }}>
            <div style={{ background: "var(--card)", borderRadius: "12px", overflow: "hidden", minWidth: "720px" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                <thead>
                  <tr style={{ background: "var(--muted)", borderBottom: "1px solid var(--border)" }}>
                    {["Name", "Email", "Company/Title", "City", "Status", "Source", "Added", "Actions"].map(h => (
                      <th key={h} style={{ padding: "10px 12px", textAlign: "left", fontWeight: 700, fontSize: "11px", letterSpacing: "0.5px", color: "var(--muted-foreground)", textTransform: "uppercase", whiteSpace: "nowrap" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={8} style={{ padding: "40px", textAlign: "center", color: "var(--muted-foreground)" }}>Loading...</td></tr>
                  ) : leads.length === 0 ? (
                    <tr><td colSpan={8} style={{ padding: "40px", textAlign: "center", color: "var(--muted-foreground)" }}>No leads yet. Import CSV, pull from Apollo, or add manually.</td></tr>
                  ) : leads.map(lead => (
                    <tr key={lead.id} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "10px 12px", fontWeight: 600 }}>
                        {lead.name}
                        {lead.hunter_verified && <span style={{ marginLeft: 6, fontSize: "10px", background: "rgba(16,185,129,0.1)", color: "#10b981", border: "1px solid #10b98140", borderRadius: 4, padding: "1px 5px" }}>✓</span>}
                      </td>
                      <td style={{ padding: "10px 12px", color: "var(--muted-foreground)", fontSize: "12px" }}>{lead.email}</td>
                      <td style={{ padding: "10px 12px" }}>
                        <div>{lead.company || "—"}</div>
                        <div style={{ fontSize: "11px", color: "var(--muted-foreground)" }}>{lead.title || ""}</div>
                      </td>
                      <td style={{ padding: "10px 12px", color: "var(--muted-foreground)" }}>{lead.city || "—"}</td>
                      <td style={{ padding: "10px 12px" }}>
                        <select value={lead.status} onChange={e => handleStatusChange(lead.id, e.target.value)} style={{ fontSize: "11px", padding: "3px 6px", borderRadius: 6, border: `1px solid ${STATUS_COLORS[lead.status] || "#6b7280"}40`, background: `${STATUS_COLORS[lead.status] || "#6b7280"}15`, color: STATUS_COLORS[lead.status] || "var(--foreground)", fontWeight: 700, cursor: "pointer" }}>
                          {Object.keys(STATUS_COLORS).map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: "10px 12px", fontSize: "11px", color: "var(--muted-foreground)" }}>{lead.source}</td>
                      <td style={{ padding: "10px 12px", fontSize: "11px", color: "var(--muted-foreground)" }}>{new Date(lead.created_at).toLocaleDateString()}</td>
                      <td style={{ padding: "10px 12px" }}>
                        <div style={{ display: "flex", gap: "6px" }}>
                          <select onChange={e => { if (e.target.value) handleMoveSegment(lead.id, e.target.value); }} value="" style={{ fontSize: "11px", padding: "3px 6px", border: "1px solid var(--border)", borderRadius: 6, background: "var(--background)", color: "var(--foreground)", cursor: "pointer" }}>
                            <option value="">Move →</option>
                            {Object.keys(SEGMENT_LABELS).filter(s => s !== lead.segment).map(s => <option key={s} value={s}>{SEGMENT_LABELS[s].label}</option>)}
                          </select>
                          <button onClick={() => handleDeleteLead(lead.id)} style={{ padding: "4px 6px", background: "transparent", border: "1px solid var(--border)", borderRadius: 6, cursor: "pointer", color: "#ef4444" }}>
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </div>
          </div>
        )}

        {/* ── TEMPLATES TAB ── */}
        {tab === "templates" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "16px" }}>
              <div>
                <h2 style={{ fontWeight: 800, fontSize: "18px", margin: 0 }}>Email Templates</h2>
                <p style={{ fontSize: "12px", color: "var(--muted-foreground)", marginTop: 4 }}>One active template per segment. Supports merge tags: {"{{first_name}}"} {"{{gym_name}}"} {"{{city}}"} {"{{custom_offer}}"}</p>
              </div>
              <button onClick={() => setNewTemplateOpen(true)} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 16px", background: "#f97316", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>
                <Plus size={14} />New Template
              </button>
            </div>
            <div style={{ display: "grid", gap: "12px" }}>
              {templates.map(t => (
                <div key={t.id} style={{ background: "var(--card)", border: `2px solid ${t.is_active ? SEGMENT_LABELS[t.segment]?.color || "#f97316" : "var(--border)"}`, borderRadius: "12px", padding: "16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontWeight: 800, fontSize: "15px" }}>{t.name}</span>
                        {t.is_active && <span style={{ fontSize: "10px", background: "#22c55e20", color: "#22c55e", border: "1px solid #22c55e40", borderRadius: "4px", padding: "2px 8px", fontWeight: 700 }}>ACTIVE</span>}
                      </div>
                      <div style={{ fontSize: "11px", color: "var(--muted-foreground)", marginTop: "2px" }}>
                        Segment: <span style={{ color: SEGMENT_LABELS[t.segment]?.color }}>{SEGMENT_LABELS[t.segment]?.label || t.segment}</span>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "8px" }}>
                      {!t.is_active && <button onClick={() => handleActivateTemplate(t.id)} style={{ padding: "6px 12px", background: "#22c55e", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: 700 }}>Set Active</button>}
                      <button onClick={() => setEditTemplate({ ...t })} style={{ padding: "6px 8px", background: "transparent", border: "1px solid var(--border)", borderRadius: "6px", cursor: "pointer", color: "var(--foreground)" }}><Edit2 size={13} /></button>
                      <button onClick={() => handleDeleteTemplate(t.id)} style={{ padding: "6px 8px", background: "transparent", border: "1px solid var(--border)", borderRadius: "6px", cursor: "pointer", color: "#ef4444" }}><Trash2 size={13} /></button>
                    </div>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: "13px", marginBottom: "4px" }}>Subject: {t.subject}</div>
                  <div style={{ fontSize: "12px", color: "var(--muted-foreground)", whiteSpace: "pre-wrap", maxHeight: "80px", overflow: "hidden" }}>{t.body}</div>
                  {t.cta_link && <div style={{ marginTop: "8px", fontSize: "11px" }}><span style={{ color: "#f97316" }}>CTA:</span> <a href={t.cta_link} target="_blank" rel="noreferrer" style={{ color: "var(--muted-foreground)", textDecoration: "none" }}>{t.cta_link}</a></div>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── CAMPAIGNS / SEQUENCE ENGINE WAR ROOM ── */}
        {tab === "campaigns" && (
          <div>
            {/* Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "20px" }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <Brain size={20} color="#f97316" />
                  <h2 style={{ fontWeight: 900, fontSize: "20px", margin: 0, letterSpacing: "-0.5px" }}>Sequence Engine</h2>
                  <span style={{ fontSize: "10px", background: "rgba(249,115,22,0.15)", color: "#f97316", border: "1px solid rgba(249,115,22,0.3)", borderRadius: "4px", padding: "2px 8px", fontWeight: 800, letterSpacing: "1px" }}>WAR ROOM</span>
                </div>
                <p style={{ fontSize: "12px", color: "var(--muted-foreground)", margin: "4px 0 0" }}>Behavioral sequence intelligence — 6 phases per lead. Engine thinks continuously. ⚡ fires the right message to the right person at the right stage.</p>
              </div>
              <button onClick={() => { loadSeqStatus(); loadFunnelStats(); }} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", background: "transparent", border: "1px solid var(--border)", borderRadius: "8px", cursor: "pointer", fontSize: "12px", fontWeight: 700 }}>
                <RefreshCw size={13} />Refresh
              </button>
            </div>

            {/* KPI Bar */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(140px,1fr))", gap: "10px", marginBottom: "20px" }}>
              {[
                { label: "Active in Sequence", value: seqStatus?.total_active ?? "—", color: "#f97316", icon: <Activity size={14} /> },
                { label: "Pending Actions", value: seqStatus?.pending_count ?? "—", color: "#f59e0b", icon: <Clock size={14} /> },
                { label: "Converted", value: seqStatus?.total_converted ?? "—", color: "#22c55e", icon: <Target size={14} /> },
                { label: "Last Event", value: seqStatus?.recent_events?.[0] ? new Date(seqStatus.recent_events[0].created_at).toLocaleTimeString() : "—", color: "#FF6B00", icon: <Radio size={14} /> },
              ].map(k => (
                <div key={k.label} style={{ background: "var(--card)", border: `1px solid ${k.color}25`, borderRadius: "10px", padding: "14px 16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", color: k.color, marginBottom: "6px" }}>{k.icon}<span style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px" }}>{k.label}</span></div>
                  <div style={{ fontSize: "26px", fontWeight: 900, color: k.color }}>{k.value}</div>
                </div>
              ))}
            </div>

            {/* Phase Architecture */}
            <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "12px", padding: "20px", marginBottom: "20px" }}>
              <div style={{ fontWeight: 800, fontSize: "14px", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
                <Cpu size={15} color="#f97316" /> 6-Phase Behavioral Architecture — Always Thinking
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(120px,1fr))", gap: "8px" }}>
                {[
                  { phase: 0, name: "Cold Touch",    hook: "Pattern Interrupt + Pain",    color: "#6b7280", icon: <Zap size={14} /> },
                  { phase: 1, name: "Authority",      hook: "Social Proof + Authority",    color: "#FF6B00", icon: <Star size={14} /> },
                  { phase: 2, name: "Value Shift",    hook: "Case Study + Future Pacing",  color: "#ff9840", icon: <TrendingUp size={14} /> },
                  { phase: 3, name: "Urgency",        hook: "Scarcity + Deadline",         color: "#f59e0b", icon: <Flame size={14} /> },
                  { phase: 4, name: "Last Call",      hook: "Loss Aversion + Final Push",  color: "#ef4444", icon: <AlertTriangle size={14} /> },
                  { phase: 5, name: "Recycle",        hook: "New Angle — Fresh Hook",      color: "#22c55e", icon: <Repeat2 size={14} /> },
                ].map((p, idx) => {
                  const dist = seqStatus?.phases?.filter((ph: any) => ph.phase === p.phase) ?? [];
                  const count = dist.reduce((a: number, b: any) => a + parseInt(b.count), 0);
                  return (
                    <div key={p.phase} style={{ position: "relative" }}>
                      {idx < 5 && <ArrowRight size={12} color="rgba(255,255,255,0.2)" style={{ position: "absolute", right: -12, top: "50%", transform: "translateY(-50%)", zIndex: 2 }} />}
                      <div style={{ background: `${p.color}10`, border: `1px solid ${p.color}35`, borderRadius: "10px", padding: "12px 10px", textAlign: "center" }}>
                        <div style={{ color: p.color, marginBottom: "6px" }}>{p.icon}</div>
                        <div style={{ fontSize: "11px", fontWeight: 800, color: p.color, marginBottom: "2px" }}>{p.name}</div>
                        <div style={{ fontSize: "9px", color: "var(--muted-foreground)", lineHeight: 1.3, marginBottom: "6px" }}>{p.hook}</div>
                        <div style={{ fontSize: "18px", fontWeight: 900, color: p.color }}>{count || 0}</div>
                        <div style={{ fontSize: "9px", color: "var(--muted-foreground)" }}>leads</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sequence Trigger Buttons */}
            <div style={{ marginBottom: "20px" }}>
              <div style={{ fontWeight: 700, fontSize: "13px", marginBottom: "12px", color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "1px" }}>Sequence Execution — Select Segment to Compute</div>
              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                {(["enterprise_high", "enterprise_low"] as Segment[]).map(seg => (
                  <button
                    key={seg}
                    onClick={() => handleComputeSequence(seg)}
                    disabled={seqThinking && seqThinkSeg === seg}
                    style={{ display: "flex", alignItems: "center", gap: "10px", padding: "14px 22px", background: `linear-gradient(135deg,${SEGMENT_LABELS[seg].color}22,${SEGMENT_LABELS[seg].color}11)`, border: `2px solid ${SEGMENT_LABELS[seg].color}60`, color: SEGMENT_LABELS[seg].color, borderRadius: "12px", cursor: "pointer", fontWeight: 800, fontSize: "14px" }}
                  >
                    {seqThinking && seqThinkSeg === seg ? (
                      <><RefreshCw size={16} style={{ animation: "spin 1s linear infinite" }} />Thinking...</>
                    ) : (
                      <><Zap size={16} />⚡ Run Sequence — {SEGMENT_LABELS[seg].label}</>
                    )}
                  </button>
                ))}
              </div>
              <p style={{ fontSize: "11px", color: "var(--muted-foreground)", marginTop: "8px" }}>⚡ computes each lead's phase, queues the right message, shows you the full plan before sending anything.</p>
            </div>

            {/* Recent Events Log */}
            {seqStatus?.recent_events?.length > 0 && (
              <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "12px", padding: "16px", marginBottom: "20px" }}>
                <div style={{ fontWeight: 800, fontSize: "13px", marginBottom: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
                  <Activity size={14} color="#f97316" /> Live Event Feed
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px", maxHeight: "220px", overflowY: "auto" }}>
                  {seqStatus.recent_events.slice(0, 10).map((e: any) => {
                    const evColor = e.event_type === "sent" ? "#FF6B00" : e.event_type === "opened" ? "#f59e0b" : e.event_type === "clicked" ? "#f97316" : e.event_type === "replied" ? "#ec4899" : e.event_type === "demo_paid" ? "#22c55e" : "#6b7280";
                    return (
                      <div key={e.id} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 12px", background: "var(--background)", borderRadius: "8px", fontSize: "12px" }}>
                        <span style={{ fontSize: "10px", padding: "2px 6px", borderRadius: "3px", fontWeight: 700, background: `${evColor}20`, color: evColor, minWidth: 60, textAlign: "center" }}>{e.event_type.toUpperCase()}</span>
                        <span style={{ fontWeight: 600 }}>{e.name || "—"}</span>
                        <span style={{ color: "var(--muted-foreground)", flex: 1 }}>{e.email}</span>
                        <span style={{ fontSize: "10px", color: "var(--muted-foreground)" }}>Phase {e.phase} — {e.phase_name}</span>
                        <span style={{ fontSize: "10px", color: "var(--muted-foreground)" }}>{new Date(e.created_at).toLocaleString()}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Funnel */}
            <div style={{ marginBottom: "20px" }}>
              <div style={{ fontWeight: 800, fontSize: "14px", marginBottom: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
                <TrendingUp size={15} color="#f97316" /> Funnel Pipeline
              </div>
              {(["enterprise_high", "enterprise_low", "app"] as Segment[]).map(seg => (
                <div key={seg} style={{ marginBottom: "14px" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: SEGMENT_LABELS[seg].color, marginBottom: "8px", textTransform: "uppercase", letterSpacing: "1px" }}>{SEGMENT_LABELS[seg].label}</div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: "8px" }}>
                    {FUNNEL_COLS.map((col, idx) => {
                      const count = (funnelStats[seg] as any)?.[col.key] ?? 0;
                      return (
                        <div key={col.key} style={{ background: "var(--card)", border: `1px solid ${col.color}30`, borderRadius: "10px", padding: "12px", textAlign: "center", position: "relative" }}>
                          {idx < 4 && <ChevronRight size={12} color="rgba(255,255,255,0.15)" style={{ position: "absolute", right: -8, top: "50%", transform: "translateY(-50%)", zIndex: 1 }} />}
                          <div style={{ fontSize: "22px", fontWeight: 900, color: col.color }}>{count.toLocaleString()}</div>
                          <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--foreground)", marginTop: 2 }}>{col.label}</div>
                          <div style={{ fontSize: "10px", color: "var(--muted-foreground)", marginTop: 1 }}>{col.desc}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* ── SENT FOLDER ── */}
            <div style={{ background: "var(--card)", border: "1px solid #f9731630", borderRadius: "14px", overflow: "hidden", marginBottom: "20px" }}>
              <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <Send size={16} color="#f97316" />
                  <span style={{ fontWeight: 900, fontSize: "15px" }}>Sent Campaigns</span>
                  {campaigns.some(c => c.status === "sending") && (
                    <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ width: 9, height: 9, borderRadius: "50%", background: "#f97316", display: "inline-block", animation: "pulse 1.2s ease-in-out infinite" }} />
                      <span style={{ fontSize: "11px", color: "#f97316", fontWeight: 700 }}>LIVE</span>
                    </span>
                  )}
                  <span style={{ fontSize: "11px", background: "rgba(249,115,22,0.12)", color: "#f97316", border: "1px solid rgba(249,115,22,0.25)", borderRadius: "20px", padding: "2px 10px", fontWeight: 700 }}>{campaigns.length} total</span>
                </div>
                <button onClick={loadCampaigns} style={{ display: "flex", alignItems: "center", gap: "5px", padding: "6px 12px", background: "transparent", border: "1px solid var(--border)", borderRadius: "7px", cursor: "pointer", fontSize: "11px", fontWeight: 700 }}>
                  <RefreshCw size={11} /> Refresh
                </button>
              </div>
              {campaigns.length === 0 ? (
                <div style={{ padding: "40px", textAlign: "center", color: "var(--muted-foreground)", fontSize: "13px" }}>No campaigns sent yet — use the blast buttons above to fire your first one.</div>
              ) : (
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                  <thead>
                    <tr style={{ background: "var(--muted)", borderBottom: "1px solid var(--border)" }}>
                      {["Status", "Segment", "Template", "Sent / Total", "Launched", "Action"].map(h => (
                        <th key={h} style={{ padding: "10px 14px", textAlign: "left", fontWeight: 700, fontSize: "10px", color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.5px" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {campaigns.map(c => {
                      const pct = c.recipient_count > 0 ? Math.round((c.sent_count / c.recipient_count) * 100) : 0;
                      const isLive = c.status === "sending";
                      return (
                        <tr key={c.id} style={{ borderBottom: "1px solid var(--border)" }}>
                          <td style={{ padding: "12px 14px" }}>
                            <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              {isLive && <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#f97316", display: "inline-block", animation: "pulse 1.2s ease-in-out infinite", flexShrink: 0 }} />}
                              <span style={{ fontSize: "11px", padding: "3px 9px", borderRadius: "20px", fontWeight: 700, background: isLive ? "#f9731620" : c.status === "completed" ? "#22c55e20" : "#6b728020", color: isLive ? "#f97316" : c.status === "completed" ? "#22c55e" : "#6b7280" }}>
                                {isLive ? "SENDING" : c.status.toUpperCase()}
                              </span>
                            </span>
                          </td>
                          <td style={{ padding: "12px 14px" }}>
                            <span style={{ color: SEGMENT_LABELS[c.segment]?.color || "#f97316", fontWeight: 700, fontSize: "12px" }}>{SEGMENT_LABELS[c.segment]?.label || c.segment}</span>
                          </td>
                          <td style={{ padding: "12px 14px", maxWidth: 180 }}>
                            <span style={{ fontWeight: 600, fontSize: "12px" }}>{c.template_name}</span>
                          </td>
                          <td style={{ padding: "12px 14px" }}>
                            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                              <span style={{ fontWeight: 700, fontSize: "13px", color: isLive ? "#f97316" : "var(--foreground)" }}>{c.sent_count?.toLocaleString()} <span style={{ color: "var(--muted-foreground)", fontWeight: 400 }}>/ {c.recipient_count?.toLocaleString()}</span></span>
                              <div style={{ height: 4, background: "var(--muted)", borderRadius: 99, width: 100 }}>
                                <div style={{ height: 4, background: isLive ? "#f97316" : "#22c55e", borderRadius: 99, width: `${pct}%`, transition: "width 0.5s" }} />
                              </div>
                              <span style={{ fontSize: "10px", color: "var(--muted-foreground)" }}>{pct}% delivered</span>
                            </div>
                          </td>
                          <td style={{ padding: "12px 14px", color: "var(--muted-foreground)", fontSize: "11px" }}>{new Date(c.created_at).toLocaleString()}</td>
                          <td style={{ padding: "12px 14px" }}>
                            <button onClick={() => handleResend(c)} disabled={isLive} style={{ display: "flex", alignItems: "center", gap: "5px", padding: "6px 12px", background: isLive ? "transparent" : "#f9731620", color: isLive ? "var(--muted-foreground)" : "#f97316", border: `1px solid ${isLive ? "var(--border)" : "#f9731640"}`, borderRadius: "7px", cursor: isLive ? "not-allowed" : "pointer", fontWeight: 700, fontSize: "11px" }}>
                              <Send size={10} /> {isLive ? "Sending…" : "Resend"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ── SEQUENCE PLAN MODAL ── */}
        {seqModal && seqPlan && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
            <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "16px", width: "100%", maxWidth: "720px", maxHeight: "90vh", overflow: "hidden", display: "flex", flexDirection: "column" }}>
              <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <Brain size={18} color="#f97316" />
                    <span style={{ fontWeight: 900, fontSize: "17px" }}>Sequence Plan — {SEGMENT_LABELS[seqModal]?.label}</span>
                  </div>
                  <p style={{ fontSize: "12px", color: "var(--muted-foreground)", margin: "4px 0 0" }}>{seqPlan.engine_note}</p>
                </div>
                <button onClick={() => { setSeqModal(null); setSeqPlan(null); setSeqResult(null); }} style={{ background: "transparent", border: "none", cursor: "pointer", color: "var(--muted-foreground)" }}><X size={20} /></button>
              </div>

              <div style={{ padding: "20px 24px", overflowY: "auto", flex: 1 }}>
                {/* Phase summary */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "8px", marginBottom: "20px" }}>
                  {seqPlan.phase_distribution?.map((p: any) => (
                    <div key={p.phase} style={{ background: "var(--background)", border: `1px solid ${p.pending > 0 ? "#f97316" : "var(--border)"}`, borderRadius: "8px", padding: "10px 12px" }}>
                      <div style={{ fontSize: "10px", color: "var(--muted-foreground)", fontWeight: 700, textTransform: "uppercase", marginBottom: "4px" }}>Phase {p.phase} — {p.name}</div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: "12px" }}>{p.enrolled} enrolled</span>
                        {p.pending > 0 && <span style={{ fontSize: "11px", fontWeight: 800, color: "#f97316", background: "rgba(249,115,22,0.15)", padding: "2px 6px", borderRadius: "4px" }}>⚡ {p.pending} ready</span>}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pending actions */}
                {seqPlan.total_pending === 0 ? (
                  <div style={{ textAlign: "center", padding: "40px", color: "var(--muted-foreground)" }}>
                    <CheckCircle size={32} color="#22c55e" style={{ marginBottom: 12 }} />
                    <div style={{ fontWeight: 700, fontSize: "15px" }}>All sequences up to date.</div>
                    <div style={{ fontSize: "12px", marginTop: 4 }}>No messages due right now. Check back when next send windows open.</div>
                  </div>
                ) : (
                  <>
                    <div style={{ fontWeight: 700, fontSize: "13px", marginBottom: "10px", color: "#f97316" }}>⚡ {seqPlan.total_pending} Messages Queued — Ready to Execute</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "320px", overflowY: "auto" }}>
                      {seqPlan.pending_actions?.map((a: any, i: number) => (
                        <div key={i} style={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: "10px", padding: "12px 14px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                            <div style={{ fontWeight: 700, fontSize: "13px" }}>{a.lead_name} <span style={{ color: "var(--muted-foreground)", fontWeight: 400 }}>— {a.lead_company || "—"}</span></div>
                            <span style={{ fontSize: "10px", padding: "2px 6px", borderRadius: "4px", fontWeight: 800, background: "rgba(249,115,22,0.15)", color: "#f97316" }}>Phase {a.phase} — {a.phase_name}</span>
                          </div>
                          <div style={{ fontSize: "11px", color: "var(--muted-foreground)", marginBottom: "4px" }}>{a.lead_email}</div>
                          <div style={{ fontSize: "12px", fontWeight: 600 }}>Subject: {a.subject}</div>
                          <div style={{ fontSize: "10px", color: "#FF6B00", marginTop: "4px" }}>Hook: {a.phase_label} · Psych: {a.hook?.replace("_", " ")}</div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {seqResult && (
                  <div style={{ marginTop: "16px", background: seqResult.executed > 0 ? "rgba(34,197,94,0.1)" : "rgba(107,114,128,0.1)", border: `1px solid ${seqResult.executed > 0 ? "#22c55e40" : "var(--border)"}`, borderRadius: "10px", padding: "14px 16px" }}>
                    <div style={{ fontWeight: 800, fontSize: "14px", color: seqResult.executed > 0 ? "#22c55e" : "var(--muted-foreground)" }}>
                      {seqResult.executed > 0 ? `✓ Sequence executed — ${seqResult.executed} leads advanced` : "Sequence ran — 0 actions executed"}
                    </div>
                    <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginTop: "4px" }}>
                      {seqResult.email_capable ? `${seqResult.executed} emails sent via Resend` : "Leads advanced in sequence — Resend key needed to send emails"} · {seqResult.skipped} skipped
                    </div>
                  </div>
                )}
              </div>

              <div style={{ padding: "16px 24px", borderTop: "1px solid var(--border)", display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                <button onClick={() => { setSeqModal(null); setSeqPlan(null); setSeqResult(null); }} style={{ padding: "10px 20px", background: "transparent", border: "1px solid var(--border)", borderRadius: "8px", cursor: "pointer", fontWeight: 700, fontSize: "13px" }}>Close</button>
                {seqPlan.total_pending > 0 && !seqResult && (
                  <button
                    onClick={() => handleExecuteSequence(seqModal)}
                    disabled={seqExecuting}
                    style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 24px", background: "#f97316", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 800, fontSize: "14px" }}
                  >
                    {seqExecuting ? <><RefreshCw size={14} style={{ animation: "spin 1s linear infinite" }} />Executing...</> : <><Zap size={14} />Execute Sequence ({seqPlan.total_pending} actions)</>}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── SENDER RAILS TAB ── */}
        {tab === "rails" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h2 style={{ fontWeight: 800, fontSize: "18px", margin: 0 }}>Sender Rails — Infrastructure</h2>
            </div>

            {/* Active Rails */}
            <div style={{ display: "grid", gap: "12px", marginBottom: "32px" }}>
              {rails.map(rail => (
                <div key={rail.id} style={{ background: "var(--card)", border: `2px solid ${rail.is_paused ? "#ef4444" : rail.status === "healthy" ? "#22c55e" : "#f59e0b"}30`, borderRadius: "12px", padding: "20px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "12px" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontWeight: 800, fontSize: "16px" }}>{rail.name}</span>
                        <span style={{ fontSize: "10px", padding: "2px 8px", borderRadius: "4px", fontWeight: 700, background: rail.is_paused ? "#ef444420" : "#22c55e20", color: rail.is_paused ? "#ef4444" : "#22c55e", border: `1px solid ${rail.is_paused ? "#ef444440" : "#22c55e40"}` }}>
                          {rail.is_paused ? "PAUSED" : rail.status?.toUpperCase() || "HEALTHY"}
                        </span>
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginTop: "4px" }}>{rail.from_email} · {rail.domain}</div>
                    </div>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button onClick={() => handleRotate(rail.segment)} disabled={rotatingSegment === rail.segment} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", background: "rgba(249,115,22,0.1)", color: "#f97316", border: "1px solid rgba(249,115,22,0.3)", borderRadius: "8px", cursor: "pointer", fontWeight: 700, fontSize: "12px" }}>
                        <RotateCcw size={12} />{rotatingSegment === rail.segment ? "Rotating..." : "⚡ Rotate Sender"}
                      </button>
                      <button onClick={() => handleToggleRail(rail)} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", background: rail.is_paused ? "#22c55e" : "#ef4444", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700, fontSize: "13px" }}>
                        {rail.is_paused ? <><Play size={13} />Resume</> : <><Pause size={13} />Pause</>}
                      </button>
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px,1fr))", gap: "10px", marginBottom: "12px" }}>
                    {[
                      { label: "API Key",         value: rail.resend_key_masked || "Not set", mono: true },
                      { label: "Daily Cap",        value: rail.daily_cap?.toLocaleString() },
                      { label: "Sent Today",       value: rail.sent_today?.toLocaleString() },
                      { label: "Total Sent",       value: rail.total_sent?.toLocaleString() },
                      { label: "Bounce Rate",      value: (parseFloat(rail.bounce_rate || "0")).toFixed(2) + "%", danger: parseFloat(rail.bounce_rate || "0") > 4 },
                      { label: "Complaint Rate",   value: (parseFloat(rail.complaint_rate || "0")).toFixed(3) + "%", danger: parseFloat(rail.complaint_rate || "0") > 0.1 },
                      { label: "Warmup Stage",     value: `Day ${rail.warmup_stage || 0}` },
                    ].map(item => (
                      <div key={item.label} style={{ background: (item as any).danger ? "rgba(239,68,68,0.05)" : "var(--background)", border: `1px solid ${(item as any).danger ? "#ef444440" : "var(--border)"}`, borderRadius: "8px", padding: "8px 12px" }}>
                        <div style={{ fontSize: "10px", color: (item as any).danger ? "#ef4444" : "var(--muted-foreground)", fontWeight: 600, textTransform: "uppercase" }}>{item.label}</div>
                        <div style={{ fontWeight: 700, fontSize: "13px", fontFamily: item.mono ? "monospace" : "inherit", marginTop: "2px" }}>{item.value}</div>
                      </div>
                    ))}
                  </div>
                  <WarmupBar stage={rail.warmup_stage || 0} />
                </div>
              ))}
            </div>

            {/* Sender Vault */}
            <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "12px", padding: "20px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: "15px" }}>⚡ API Key Vault</div>
                  <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginTop: 2 }}>Store backup Resend keys. When a domain burns, click Rotate Sender to switch instantly.</div>
                </div>
                <button onClick={() => setVaultAddOpen(true)} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", background: "#f97316", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700, fontSize: "13px" }}>
                  <Plus size={13} />Add Key
                </button>
              </div>
              {vault.length === 0 ? (
                <div style={{ textAlign: "center", color: "var(--muted-foreground)", padding: "24px", fontSize: "13px" }}>No keys in vault. Add backup Resend API keys to enable instant rotation.</div>
              ) : (
                <div style={{ display: "grid", gap: "8px" }}>
                  {vault.map(v => (
                    <div key={v.id} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px", background: "var(--background)", border: `1px solid ${v.status === "burnt" ? "#ef444440" : v.status === "active" ? "#22c55e40" : "var(--border)"}`, borderRadius: "8px" }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: "13px" }}>{v.name}</div>
                        <div style={{ fontSize: "11px", color: "var(--muted-foreground)" }}>{v.domain || "—"} · {v.from_email || "—"} · <span style={{ color: SEGMENT_LABELS[v.segment]?.color }}>{SEGMENT_LABELS[v.segment]?.label || v.segment}</span></div>
                      </div>
                      <div style={{ fontFamily: "monospace", fontSize: "12px", color: "var(--muted-foreground)" }}>{v.key_masked}</div>
                      <span style={{ fontSize: "10px", padding: "2px 8px", borderRadius: "4px", fontWeight: 700, background: v.status === "burnt" ? "#ef444420" : v.status === "active" ? "#22c55e20" : "#6b728020", color: v.status === "burnt" ? "#ef4444" : v.status === "active" ? "#22c55e" : "#6b7280" }}>
                        {v.status?.toUpperCase()}
                      </span>
                      <button onClick={() => handleDeleteVault(v.id)} style={{ padding: "4px 8px", background: "transparent", border: "1px solid var(--border)", borderRadius: "6px", cursor: "pointer", color: "#ef4444" }}><Trash2 size={12} /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── SMS TAB ── */}
        {tab === "sms" && (
          <div>
            <div style={{ display: "flex", gap: "8px", marginBottom: "16px", alignItems: "center" }}>
              {(["enterprise_sms", "app_sms"] as SMSSegment[]).map(s => (
                <button key={s} onClick={() => setSmsSegment(s)} style={{ padding: "8px 16px", borderRadius: "20px", border: `2px solid ${smsSegment === s ? "#f97316" : "var(--border)"}`, background: smsSegment === s ? "rgba(249,115,22,0.1)" : "transparent", color: smsSegment === s ? "#f97316" : "var(--muted-foreground)", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}>
                  {s === "enterprise_sms" ? "Enterprise SMS" : "App SMS"}
                </button>
              ))}
              <div style={{ flex: 1 }} />
              <button onClick={() => setAddSmsOpen(true)} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", background: "#f97316", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700, fontSize: "13px" }}>
                <Plus size={14} />Add Number
              </button>
            </div>
            <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "12px", overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                <thead><tr style={{ background: "var(--muted)", borderBottom: "1px solid var(--border)" }}>
                  {["Phone", "Name", "Company", "Status", "Actions"].map(h => (
                    <th key={h} style={{ padding: "10px 12px", textAlign: "left", fontWeight: 700, fontSize: "11px", color: "var(--muted-foreground)", textTransform: "uppercase" }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {smsContacts.length === 0 ? (
                    <tr><td colSpan={5} style={{ padding: "40px", textAlign: "center", color: "var(--muted-foreground)" }}>No SMS contacts yet.</td></tr>
                  ) : smsContacts.map(c => (
                    <tr key={c.id} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "10px 12px", fontWeight: 600, fontFamily: "monospace" }}>{c.phone}</td>
                      <td style={{ padding: "10px 12px" }}>{c.name || "—"}</td>
                      <td style={{ padding: "10px 12px", color: "var(--muted-foreground)" }}>{c.company || "—"}</td>
                      <td style={{ padding: "10px 12px" }}>
                        <span style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "4px", fontWeight: 700, background: c.opt_out ? "#ef444420" : "#22c55e20", color: c.opt_out ? "#ef4444" : "#22c55e" }}>{c.opt_out ? "Opted Out" : "Active"}</span>
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        <button onClick={() => fetch(`${API}/sms/${c.id}`, { method: "DELETE" }).then(loadSms)} style={{ padding: "4px 8px", background: "transparent", border: "1px solid var(--border)", borderRadius: "6px", cursor: "pointer", fontSize: "11px", color: "#ef4444" }}>Remove</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── LEAD SOURCES TAB ── */}
        {tab === "sources" && (
          <div>
            {/* ── KEYWORD STORE BOX ── */}
            <div style={{ background: "var(--card)", border: "2px solid rgba(249,115,22,0.35)", borderRadius: "14px", padding: "20px", marginBottom: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px", flexWrap: "wrap", gap: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <Tag size={15} color="#f97316" />
                  <span style={{ fontWeight: 800, fontSize: "15px" }}>Lead Search Keywords</span>
                </div>
                <button
                  onClick={handleAutoGenerate}
                  disabled={autoGenRunning}
                  style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 22px", background: autoGenRunning ? "rgba(249,115,22,0.4)" : "linear-gradient(135deg,#f97316,#ef4444)", color: "white", border: "none", borderRadius: "10px", cursor: autoGenRunning ? "not-allowed" : "pointer", fontWeight: 800, fontSize: "14px", whiteSpace: "nowrap", boxShadow: autoGenRunning ? "none" : "0 2px 12px rgba(249,115,22,0.4)" }}
                >
                  <Zap size={15} />
                  {autoGenRunning ? "Searching & Importing..." : "⚡ Auto Generate Leads"}
                </button>
              </div>
              <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginBottom: "16px" }}>
                Apollo.io automatically searches for new leads using these keywords and imports verified contacts into Enterprise High. Add any keyword that describes your target market.
              </div>

              {/* Keyword tags */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "14px", minHeight: "36px" }}>
                {keywords.length === 0 && <span style={{ fontSize: "12px", color: "var(--muted-foreground)", fontStyle: "italic" }}>No keywords yet. Loading defaults...</span>}
                {keywords.map(k => (
                  <span key={k.id} style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "6px 12px", background: "rgba(249,115,22,0.12)", border: "1px solid rgba(249,115,22,0.3)", borderRadius: "20px", fontSize: "13px", fontWeight: 600, color: "#f97316" }}>
                    {k.keyword}
                    <button onClick={() => handleDeleteKeyword(k.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(249,115,22,0.6)", padding: "0", lineHeight: 1, display: "flex", alignItems: "center" }}>
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>

              {/* Add keyword input */}
              <div style={{ display: "flex", gap: "8px" }}>
                <input
                  value={newKeyword}
                  onChange={e => setNewKeyword(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleAddKeyword()}
                  placeholder="Add keyword (e.g. CrossFit, physical therapy, wellness center...)"
                  style={{ flex: 1, padding: "9px 14px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px" }}
                />
                <button
                  onClick={handleAddKeyword}
                  disabled={!newKeyword.trim()}
                  style={{ padding: "9px 18px", background: "#f97316", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700, fontSize: "13px", whiteSpace: "nowrap" }}
                >
                  <Plus size={14} />
                </button>
              </div>

              {/* Auto-gen result banner */}
              {autoGenResult && (
                <div style={{ marginTop: "14px", padding: "12px 16px", background: "rgba(34,197,94,0.1)", border: "1px solid #22c55e40", borderRadius: "10px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: "13px", color: "#22c55e", fontWeight: 700 }}>
                    ✅ Auto-generate complete — {autoGenResult.imported} new leads imported · {autoGenResult.keywords_searched} keywords searched · {autoGenResult.skipped} duplicates skipped
                  </span>
                  <button onClick={() => setAutoGenResult(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "#22c55e" }}><X size={14} /></button>
                </div>
              )}
            </div>

            {/* API Key Vault */}
            <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "12px", padding: "20px", marginBottom: "24px" }}>
              <div style={{ fontWeight: 800, fontSize: "15px", marginBottom: "4px", display: "flex", alignItems: "center", gap: "8px" }}>
                <Key size={15} color="#f97316" /> Integration API Keys
              </div>
              <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginBottom: "16px" }}>Keys are stored securely. Never hardcoded. Show/hide toggle for viewing. Delete to disconnect immediately.</div>

              {/* Existing keys */}
              {integKeys.length > 0 && (
                <div style={{ display: "grid", gap: "8px", marginBottom: "16px" }}>
                  {integKeys.map(k => (
                    <div key={k.id} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px", background: "var(--background)", border: "1px solid var(--border)", borderRadius: "8px" }}>
                      <div style={{ width: 28, height: 28, borderRadius: "50%", background: k.service === "apollo" ? "rgba(249,115,22,0.15)" : "rgba(99,102,241,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {k.service === "apollo" ? <Globe size={14} color="#f97316" /> : <Search size={14} color="#FF6B00" />}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: "13px", textTransform: "capitalize" }}>{k.service}.io</div>
                        <div style={{ fontFamily: "monospace", fontSize: "12px", color: "var(--muted-foreground)" }}>{showKey[k.service] ? "Key hidden for security" : k.key_masked}</div>
                      </div>
                      <div style={{ fontSize: "11px", color: "var(--muted-foreground)" }}>Updated {new Date(k.updated_at).toLocaleDateString()}</div>
                      <span style={{ fontSize: "10px", padding: "2px 8px", borderRadius: "4px", fontWeight: 700, background: "#22c55e20", color: "#22c55e" }}>CONNECTED</span>
                      {keyDeleteConfirm === k.service ? (
                        <div style={{ display: "flex", gap: "6px" }}>
                          <button onClick={() => handleDeleteKey(k.service)} style={{ padding: "5px 10px", background: "#ef4444", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: 700 }}>Confirm Delete</button>
                          <button onClick={() => setKeyDeleteConfirm(null)} style={{ padding: "5px 10px", background: "var(--muted)", color: "var(--foreground)", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px" }}>Cancel</button>
                        </div>
                      ) : (
                        <button onClick={() => handleDeleteKey(k.service)} style={{ padding: "4px 8px", background: "transparent", border: "1px solid var(--border)", borderRadius: "6px", cursor: "pointer", color: "#ef4444" }}><Trash2 size={12} /></button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Add new key */}
              <div style={{ display: "flex", gap: "10px", alignItems: "flex-end" }}>
                <div style={{ width: 200 }}>
                  <label style={labelStyle}>Service</label>
                  <select value={newKeyService} onChange={e => setNewKeyService(e.target.value)} style={{ ...inputStyle, width: "100%" }}>
                    <optgroup label="Email Discovery">
                      <option value="apollo">Apollo.io</option>
                      <option value="hunter">Hunter.io</option>
                      <option value="snov">Snov.io</option>
                    </optgroup>
                    <optgroup label="Data Enrichment">
                      <option value="clearbit">Clearbit</option>
                      <option value="zoominfo">ZoomInfo</option>
                      <option value="lusha">Lusha</option>
                      <option value="uplead">UpLead</option>
                      <option value="rocketreach">RocketReach</option>
                    </optgroup>
                    <optgroup label="Social / Outreach">
                      <option value="linkedin">LinkedIn Sales Nav</option>
                    </optgroup>
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>API Key</label>
                  <input type="password" value={newKeyValue} onChange={e => setNewKeyValue(e.target.value)} placeholder="Paste your API key here..." style={inputStyle} />
                </div>
                <button onClick={handleSaveKey} disabled={!newKeyValue} style={{ padding: "9px 18px", background: "#f97316", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700, fontSize: "13px", whiteSpace: "nowrap" }}>
                  Save Key
                </button>
              </div>
            </div>

            {/* Apollo.io Panel */}
            <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "12px", padding: "20px", marginBottom: "24px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <Globe size={15} color="#f97316" />
                <span style={{ fontWeight: 800, fontSize: "15px" }}>Apollo.io — Lead Pull</span>
              </div>
              <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginBottom: "16px" }}>Search Apollo's database for gym owners, fitness directors, and studio operators. Verified contact emails only.</div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: "12px", marginBottom: "12px" }}>
                <div>
                  <label style={labelStyle}>Job Titles (comma-separated)</label>
                  <input value={apolloSearch.titles} onChange={e => setApolloSearch(p => ({ ...p, titles: e.target.value }))} placeholder="gym owner, fitness director..." style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Locations (comma-separated)</label>
                  <input value={apolloSearch.locations} onChange={e => setApolloSearch(p => ({ ...p, locations: e.target.value }))} placeholder="Miami, FL, New York, NY..." style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Keywords</label>
                  <input value={apolloSearch.keywords} onChange={e => setApolloSearch(p => ({ ...p, keywords: e.target.value }))} placeholder="crossfit, pilates, gym..." style={inputStyle} />
                </div>
              </div>

              <div style={{ display: "flex", gap: "10px", marginBottom: "16px" }}>
                <button onClick={handleApolloSearch} disabled={apolloLoading} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 20px", background: "#f97316", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>
                  <Search size={14} />{apolloLoading ? "Searching Apollo..." : "Search Apollo"}
                </button>
                {apolloResults.length > 0 && (
                  <button onClick={handleImportAllApollo} style={{ padding: "10px 18px", background: "#22c55e", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700, fontSize: "13px" }}>
                    Import All ({apolloResults.filter(l => l.email && !importedApolloEmails.has(l.email)).length})
                  </button>
                )}
              </div>

              {apolloResults.length > 0 && (
                <div>
                  <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginBottom: "8px" }}>Found {apolloTotal.toLocaleString()} total · Showing {apolloResults.length}</div>
                  <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch", borderRadius: "10px", border: "1px solid var(--border)" }}>
                  <div style={{ background: "var(--background)", borderRadius: "10px", overflow: "hidden", minWidth: "560px" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
                      <thead><tr style={{ background: "var(--muted)", borderBottom: "1px solid var(--border)" }}>
                        {["Name", "Email", "Title", "Company", "City", ""].map(h => (
                          <th key={h} style={{ padding: "8px 12px", textAlign: "left", fontWeight: 700, fontSize: "10px", color: "var(--muted-foreground)", textTransform: "uppercase" }}>{h}</th>
                        ))}
                      </tr></thead>
                      <tbody>
                        {apolloResults.map((lead, idx) => (
                          <tr key={idx} style={{ borderBottom: "1px solid var(--border)", opacity: importedApolloEmails.has(lead.email) ? 0.5 : 1 }}>
                            <td style={{ padding: "8px 12px", fontWeight: 600 }}>{lead.name}</td>
                            <td style={{ padding: "8px 12px", color: "var(--muted-foreground)" }}>{lead.email || <span style={{ color: "#ef4444" }}>No email</span>}</td>
                            <td style={{ padding: "8px 12px", color: "var(--muted-foreground)" }}>{lead.title || "—"}</td>
                            <td style={{ padding: "8px 12px" }}>{lead.company || "—"}</td>
                            <td style={{ padding: "8px 12px", color: "var(--muted-foreground)" }}>{lead.city || "—"}</td>
                            <td style={{ padding: "8px 12px" }}>
                              {importedApolloEmails.has(lead.email) ? (
                                <span style={{ fontSize: "11px", color: "#22c55e", fontWeight: 700 }}>✓ Imported</span>
                              ) : lead.email ? (
                                <button onClick={() => handleImportApolloLead(lead, idx)} disabled={importingApolloIds.has(idx)} style={{ padding: "4px 10px", background: "#f97316", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "11px", fontWeight: 700 }}>
                                  {importingApolloIds.has(idx) ? "..." : "Import"}
                                </button>
                              ) : <span style={{ fontSize: "11px", color: "var(--muted-foreground)" }}>No email</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  </div>
                </div>
              )}

              {!integKeys.find(k => k.service === "apollo") && (
                <div style={{ padding: "16px", background: "rgba(249,115,22,0.05)", border: "1px solid rgba(249,115,22,0.2)", borderRadius: "8px", fontSize: "13px", color: "#f97316" }}>
                  ⚠️ Apollo.io API key not configured. Add your key above to enable lead pulls.
                </div>
              )}
            </div>

            {/* Hunter.io Panel */}
            <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "12px", padding: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <Search size={15} color="#FF6B00" />
                <span style={{ fontWeight: 800, fontSize: "15px" }}>Hunter.io — Domain Email Discovery</span>
              </div>
              <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginBottom: "16px" }}>Find all email addresses associated with a gym or fitness business domain. Used for list verification and discovery.</div>

              <div style={{ display: "flex", gap: "10px", marginBottom: "16px" }}>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>Business Domain</label>
                  <input value={hunterDomain} onChange={e => setHunterDomain(e.target.value)} placeholder="example.com" style={inputStyle} onKeyDown={e => e.key === "Enter" && handleHunterSearch()} />
                </div>
                <div style={{ display: "flex", alignItems: "flex-end" }}>
                  <button onClick={handleHunterSearch} disabled={hunterLoading || !hunterDomain} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "9px 18px", background: "#FF6B00", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>
                    <Search size={14} />{hunterLoading ? "Searching..." : "Find Emails"}
                  </button>
                </div>
              </div>

              {hunterResults.length > 0 && (
                <div>
                  <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginBottom: "8px" }}>Found {hunterResults.length} emails</div>
                  <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch", borderRadius: "10px", border: "1px solid var(--border)" }}>
                  <div style={{ background: "var(--background)", borderRadius: "10px", overflow: "hidden", minWidth: "480px" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
                      <thead><tr style={{ background: "var(--muted)", borderBottom: "1px solid var(--border)" }}>
                        {["Email", "Name", "Title", "Confidence", ""].map(h => (
                          <th key={h} style={{ padding: "8px 12px", textAlign: "left", fontWeight: 700, fontSize: "10px", color: "var(--muted-foreground)", textTransform: "uppercase" }}>{h}</th>
                        ))}
                      </tr></thead>
                      <tbody>
                        {hunterResults.map((e, idx) => (
                          <tr key={idx} style={{ borderBottom: "1px solid var(--border)" }}>
                            <td style={{ padding: "8px 12px", fontWeight: 600 }}>{e.email}</td>
                            <td style={{ padding: "8px 12px" }}>{e.name || "—"}</td>
                            <td style={{ padding: "8px 12px", color: "var(--muted-foreground)" }}>{e.title || "—"}</td>
                            <td style={{ padding: "8px 12px" }}>
                              <span style={{ fontSize: "11px", fontWeight: 700, color: e.confidence >= 90 ? "#22c55e" : e.confidence >= 70 ? "#f59e0b" : "#ef4444" }}>{e.confidence}%</span>
                            </td>
                            <td style={{ padding: "8px 12px" }}>
                              <button onClick={() => handleImportApolloLead({ ...e, company: hunterDomain, source: "hunter" }, idx + 1000)} disabled={importedApolloEmails.has(e.email)} style={{ padding: "4px 10px", background: importedApolloEmails.has(e.email) ? "var(--muted)" : "#FF6B00", color: importedApolloEmails.has(e.email) ? "var(--muted-foreground)" : "white", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "11px", fontWeight: 700 }}>
                                {importedApolloEmails.has(e.email) ? "✓ Imported" : "Import"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  </div>
                </div>
              )}

              {!integKeys.find(k => k.service === "hunter") && (
                <div style={{ padding: "16px", background: "rgba(99,102,241,0.05)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: "8px", fontSize: "13px", color: "#FF6B00" }}>
                  ⚠️ Hunter.io API key not configured. Add your key above to enable domain search.
                </div>
              )}
            </div>

            {/* ── HUNTER BULK WARM LEAD SCRAPE ── */}
            <div style={{ background: "linear-gradient(135deg,rgba(255,107,0,0.08),rgba(249,115,22,0.04))", border: "1px solid rgba(255,107,0,0.3)", borderRadius: "12px", padding: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <Flame size={15} color="#FF6B00" />
                <span style={{ fontWeight: 800, fontSize: "15px" }}>Hunter.io — Bulk Warm Lead Extraction</span>
                <span style={{ fontSize: "10px", fontWeight: 700, padding: "2px 8px", background: "rgba(255,107,0,0.15)", color: "#FF6B00", borderRadius: "99px", border: "1px solid rgba(255,107,0,0.3)" }}>1000+ LEADS</span>
              </div>
              <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginBottom: "16px" }}>
                Automatically searches 60+ major fitness &amp; gym company domains via Hunter.io and imports all discovered contacts directly into your <strong>Warm Leads</strong> funnel. Results are deduplicated and suppression-checked before import.
              </div>

              <div style={{ display: "flex", gap: "10px", alignItems: "flex-end", marginBottom: "16px", flexWrap: "wrap" }}>
                <div>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted-foreground)", display: "block", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.05em" }}>Target Segment</label>
                  <select
                    value={hunterBulkSegment}
                    onChange={e => setHunterBulkSegment(e.target.value as Segment)}
                    style={{ padding: "9px 14px", background: "var(--background)", border: "1px solid var(--border)", borderRadius: "8px", color: "var(--foreground)", fontSize: "13px", fontWeight: 600 }}
                  >
                    <option value="enterprise_high">Enterprise High</option>
                    <option value="enterprise_low">Enterprise Low</option>
                    <option value="app">App Leads</option>
                  </select>
                </div>
                <button
                  onClick={handleHunterBulkScrape}
                  disabled={hunterBulkRunning || !integKeys.find(k => k.service === "hunter")}
                  style={{
                    display: "flex", alignItems: "center", gap: "8px",
                    padding: "10px 22px",
                    background: hunterBulkRunning ? "var(--muted)" : "linear-gradient(135deg,#FF6B00,#f97316)",
                    color: hunterBulkRunning ? "var(--muted-foreground)" : "white",
                    border: "none", borderRadius: "8px", cursor: hunterBulkRunning ? "not-allowed" : "pointer",
                    fontWeight: 800, fontSize: "13px", letterSpacing: "0.03em",
                    boxShadow: hunterBulkRunning ? "none" : "0 2px 12px rgba(255,107,0,0.35)",
                  }}
                >
                  {hunterBulkRunning ? (
                    <><RefreshCw size={14} style={{ animation: "spin 1s linear infinite" }} /> Scraping All Domains…</>
                  ) : (
                    <><Flame size={14} /> Extract 1000+ Warm Leads</>
                  )}
                </button>
              </div>

              {hunterBulkRunning && (
                <div style={{ padding: "14px 16px", background: "rgba(255,107,0,0.06)", border: "1px solid rgba(255,107,0,0.2)", borderRadius: "8px", fontSize: "13px" }}>
                  <div style={{ fontWeight: 700, marginBottom: "6px", color: "#FF6B00" }}>🔥 Scraping in progress — searching fitness domains…</div>
                  <div style={{ fontSize: "12px", color: "var(--muted-foreground)" }}>Querying Hunter.io for 60+ domains including Planet Fitness, Equinox, Anytime Fitness, Orange Theory, F45, CrossFit, and more. This takes 2–4 minutes.</div>
                  <div style={{ marginTop: "10px", height: "4px", background: "rgba(255,107,0,0.15)", borderRadius: "99px", overflow: "hidden" }}>
                    <div style={{ height: "100%", width: "100%", background: "linear-gradient(90deg,#FF6B00,#f97316,#FF6B00)", backgroundSize: "200% 100%", animation: "shimmer 1.5s infinite" }} />
                  </div>
                </div>
              )}

              {hunterBulkResult && (
                <div style={{ padding: "16px", background: "rgba(16,185,129,0.06)", border: "1px solid rgba(16,185,129,0.25)", borderRadius: "10px" }}>
                  <div style={{ fontWeight: 800, fontSize: "14px", color: "#10b981", marginBottom: "12px" }}>✅ Bulk Scrape Complete</div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "12px", marginBottom: hunterBulkResult.errors.length > 0 ? "12px" : 0 }}>
                    <div style={{ textAlign: "center", padding: "12px", background: "rgba(255,255,255,0.04)", borderRadius: "8px" }}>
                      <div style={{ fontSize: "28px", fontWeight: 900, color: "#FF6B00" }}>{hunterBulkResult.imported.toLocaleString()}</div>
                      <div style={{ fontSize: "11px", color: "var(--muted-foreground)", marginTop: "2px", fontWeight: 600 }}>Warm Leads Added</div>
                    </div>
                    <div style={{ textAlign: "center", padding: "12px", background: "rgba(255,255,255,0.04)", borderRadius: "8px" }}>
                      <div style={{ fontSize: "28px", fontWeight: 900, color: "var(--foreground)" }}>{hunterBulkResult.domains_searched}</div>
                      <div style={{ fontSize: "11px", color: "var(--muted-foreground)", marginTop: "2px", fontWeight: 600 }}>Domains Searched</div>
                    </div>
                    <div style={{ textAlign: "center", padding: "12px", background: "rgba(255,255,255,0.04)", borderRadius: "8px" }}>
                      <div style={{ fontSize: "28px", fontWeight: 900, color: "var(--foreground)" }}>{hunterBulkResult.skipped.toLocaleString()}</div>
                      <div style={{ fontSize: "11px", color: "var(--muted-foreground)", marginTop: "2px", fontWeight: 600 }}>Duplicates Skipped</div>
                    </div>
                  </div>
                  {hunterBulkResult.errors.length > 0 && (
                    <div style={{ fontSize: "11px", color: "#ef4444", marginTop: "4px" }}>
                      {hunterBulkResult.errors.slice(0, 3).map((e, i) => <div key={i}>⚠ {e}</div>)}
                    </div>
                  )}
                </div>
              )}

              {!integKeys.find(k => k.service === "hunter") && (
                <div style={{ padding: "12px 16px", background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: "8px", fontSize: "12px", color: "#ef4444", fontWeight: 600 }}>
                  ⚠️ Hunter.io API key required. Add your key in the Integration API Keys vault above.
                </div>
              )}
            </div>

            {/* ── ADDITIONAL CRM CONNECTORS ── */}
            <div style={{ marginTop: "8px" }}>
              <div style={{ fontWeight: 800, fontSize: "14px", marginBottom: "4px", display: "flex", alignItems: "center", gap: "8px" }}>
                <Globe size={14} color="#f97316" /> More Lead Sources
              </div>
              <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginBottom: "16px" }}>Connect additional data providers to expand your reach. Add each provider's API key in the Integration API Keys vault above, then activate here.</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: "14px" }}>
                {[
                  {
                    service: "snov",
                    name: "Snov.io",
                    color: "#e55b4d",
                    desc: "Email finder + drip campaigns. Search by domain, company, or LinkedIn URL.",
                    useCase: "Cold outreach sequences",
                    badge: "Email Discovery",
                    link: "https://app.snov.io",
                  },
                  {
                    service: "clearbit",
                    name: "Clearbit",
                    color: "#7c3aed",
                    desc: "Real-time company + contact enrichment. Appends firmographic data to every lead.",
                    useCase: "Data enrichment",
                    badge: "Enrichment",
                    link: "https://clearbit.com",
                  },
                  {
                    service: "zoominfo",
                    name: "ZoomInfo",
                    color: "#2563eb",
                    desc: "B2B intelligence platform with 100M+ verified contacts and intent signals.",
                    useCase: "Enterprise prospecting",
                    badge: "B2B Database",
                    link: "https://www.zoominfo.com",
                  },
                  {
                    service: "lusha",
                    name: "Lusha",
                    color: "#059669",
                    desc: "GDPR-compliant contact data with direct dials and LinkedIn enrichment.",
                    useCase: "Phone + email pull",
                    badge: "Contact Data",
                    link: "https://www.lusha.com",
                  },
                  {
                    service: "uplead",
                    name: "UpLead",
                    color: "#0891b2",
                    desc: "95% data accuracy guarantee. Real-time verified emails from 155M+ contacts.",
                    useCase: "Verified email lists",
                    badge: "Email Verified",
                    link: "https://www.uplead.com",
                  },
                  {
                    service: "rocketreach",
                    name: "RocketReach",
                    color: "#dc2626",
                    desc: "Find personal emails + work contacts. Great for gym owner LinkedIn lookups.",
                    useCase: "LinkedIn-to-email",
                    badge: "Contact Finder",
                    link: "https://rocketreach.co",
                  },
                  {
                    service: "linkedin",
                    name: "LinkedIn Sales Navigator",
                    color: "#0a66c2",
                    desc: "Advanced lead search by industry, company size, geography, and job title.",
                    useCase: "Social prospecting",
                    badge: "Social",
                    link: "https://business.linkedin.com/sales-solutions",
                  },
                ].map(src => {
                  const connected = integKeys.find(k => k.service === src.service);
                  return (
                    <div key={src.service} style={{ background: "var(--card)", border: `1px solid ${connected ? src.color + "40" : "var(--border)"}`, borderRadius: "12px", padding: "18px", display: "flex", flexDirection: "column", gap: "10px" }}>
                      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "8px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <div style={{ width: 32, height: 32, borderRadius: "8px", background: src.color + "15", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            <Globe size={14} color={src.color} />
                          </div>
                          <div>
                            <div style={{ fontWeight: 800, fontSize: "13px" }}>{src.name}</div>
                            <div style={{ fontSize: "10px", fontWeight: 700, color: src.color, background: src.color + "15", padding: "1px 6px", borderRadius: "4px", display: "inline-block" }}>{src.badge}</div>
                          </div>
                        </div>
                        {connected ? (
                          <span style={{ fontSize: "10px", fontWeight: 700, padding: "2px 8px", borderRadius: "4px", background: "#22c55e20", color: "#22c55e", border: "1px solid #22c55e40", whiteSpace: "nowrap", flexShrink: 0 }}>✓ CONNECTED</span>
                        ) : (
                          <span style={{ fontSize: "10px", fontWeight: 700, padding: "2px 8px", borderRadius: "4px", background: "var(--muted)", color: "var(--muted-foreground)", whiteSpace: "nowrap", flexShrink: 0 }}>NOT CONNECTED</span>
                        )}
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--muted-foreground)", lineHeight: 1.5 }}>{src.desc}</div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginTop: "auto" }}>
                        <span style={{ fontSize: "11px", color: "var(--muted-foreground)", fontStyle: "italic" }}>Use case: {src.useCase}</span>
                        <a href={src.link} target="_blank" rel="noopener noreferrer" style={{ fontSize: "11px", fontWeight: 700, color: src.color, textDecoration: "none", padding: "4px 10px", border: `1px solid ${src.color}40`, borderRadius: "6px", whiteSpace: "nowrap" }}>
                          {connected ? "Manage ↗" : "Get API Key ↗"}
                        </a>
                      </div>
                      {!connected && (
                        <div style={{ fontSize: "11px", color: "var(--muted-foreground)", padding: "8px 10px", background: "var(--muted)", borderRadius: "6px" }}>
                          → Add your <strong>{src.name}</strong> API key in the Integration API Keys vault above to activate.
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ── ANALYTICS TAB (side-by-side) ── */}
        {tab === "analytics" && (
          <div>
            <div style={{ fontWeight: 800, fontSize: "18px", marginBottom: "20px", display: "flex", alignItems: "center", gap: "8px" }}>
              <TrendingUp size={18} color="#f97316" /> Enterprise Analytics — Side-by-Side
            </div>

            {/* Side-by-side segment overview */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "16px", marginBottom: "28px" }}>
              {(["enterprise_high", "enterprise_low", "app"] as Segment[]).map(seg => {
                const f = funnelStats[seg] || {};
                const total = ((f as any).cold||0) + ((f as any).warm||0) + ((f as any).engaged||0) + ((f as any).demo||0) + ((f as any).closed||0);
                const rail = rails.find(r => r.segment === seg);
                return (
                  <div key={seg} style={{ background: "var(--card)", border: `2px solid ${SEGMENT_LABELS[seg].color}30`, borderRadius: "14px", padding: "20px" }}>
                    <div style={{ fontWeight: 900, fontSize: "14px", color: SEGMENT_LABELS[seg].color, textTransform: "uppercase", letterSpacing: "1px", marginBottom: "16px" }}>{SEGMENT_LABELS[seg].label}</div>

                    {/* Funnel mini */}
                    <div style={{ display: "grid", gap: "6px", marginBottom: "16px" }}>
                      {[
                        { label: "Cold", key: "cold", color: "#6b7280" },
                        { label: "Warm", key: "warm", color: "#3b82f6" },
                        { label: "Engaged", key: "engaged", color: "#f59e0b" },
                        { label: "Demo", key: "demo", color: "#f97316" },
                        { label: "Closed", key: "closed", color: "#22c55e" },
                      ].map(col => {
                        const count = (f as any)[col.key] || 0;
                        const pct = total > 0 ? (count / total) * 100 : 0;
                        return (
                          <div key={col.key}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginBottom: "2px" }}>
                              <span style={{ color: "var(--muted-foreground)", fontWeight: 600 }}>{col.label}</span>
                              <span style={{ color: col.color, fontWeight: 800 }}>{count.toLocaleString()}</span>
                            </div>
                            <div style={{ height: 4, background: "var(--border)", borderRadius: 99 }}>
                              <div style={{ height: 4, width: `${pct}%`, background: col.color, borderRadius: 99 }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Rail health inline */}
                    {rail && (
                      <div style={{ borderTop: "1px solid var(--border)", paddingTop: "12px" }}>
                        <div style={{ fontSize: "10px", fontWeight: 700, color: "var(--muted-foreground)", textTransform: "uppercase", marginBottom: "8px" }}>Sender Rail Health</div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                          {[
                            { label: "Sent Today", value: (rail.sent_today || 0).toLocaleString(), color: "#f97316" },
                            { label: "Total Sent",  value: (rail.total_sent || 0).toLocaleString(), color: "#FF6B00" },
                            { label: "Bounce Rate", value: `${parseFloat(rail.bounce_rate || "0").toFixed(2)}%`, color: parseFloat(rail.bounce_rate || "0") > 4 ? "#ef4444" : "#22c55e" },
                            { label: "Status",      value: rail.is_paused ? "PAUSED" : (rail.status || "active").toUpperCase(), color: rail.is_paused ? "#ef4444" : "#22c55e" },
                          ].map(item => (
                            <div key={item.label} style={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: "6px", padding: "8px 10px" }}>
                              <div style={{ fontSize: "9px", color: "var(--muted-foreground)", fontWeight: 600, textTransform: "uppercase" }}>{item.label}</div>
                              <div style={{ fontSize: "13px", fontWeight: 800, color: item.color, marginTop: 2 }}>{item.value}</div>
                            </div>
                          ))}
                        </div>
                        <WarmupBar stage={rail.warmup_stage || 0} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Campaign performance table */}
            <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "12px", padding: "20px", marginBottom: "24px" }}>
              <div style={{ fontWeight: 800, fontSize: "15px", marginBottom: "12px" }}>Recent Campaign Performance</div>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                <thead><tr style={{ background: "var(--muted)", borderBottom: "1px solid var(--border)" }}>
                  {["Segment","Template","Recipients","Sent","Delivery %","Status","Date"].map(h => (
                    <th key={h} style={{ padding: "8px 12px", textAlign: "left", fontWeight: 700, fontSize: "11px", color: "var(--muted-foreground)", textTransform: "uppercase" }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {campaigns.length === 0 ? (
                    <tr><td colSpan={7} style={{ padding: "32px", textAlign: "center", color: "var(--muted-foreground)" }}>No campaigns yet.</td></tr>
                  ) : campaigns.slice(0, 10).map(c => {
                    const delivery = c.recipient_count > 0 ? ((c.sent_count / c.recipient_count) * 100).toFixed(1) : "0";
                    return (
                      <tr key={c.id} style={{ borderBottom: "1px solid var(--border)" }}>
                        <td style={{ padding: "8px 12px" }}><span style={{ color: SEGMENT_LABELS[c.segment]?.color, fontWeight: 700, fontSize: "12px" }}>{SEGMENT_LABELS[c.segment]?.label || c.segment}</span></td>
                        <td style={{ padding: "8px 12px" }}>{c.template_name}</td>
                        <td style={{ padding: "8px 12px", fontWeight: 600 }}>{c.recipient_count?.toLocaleString()}</td>
                        <td style={{ padding: "8px 12px" }}>{c.sent_count?.toLocaleString()}</td>
                        <td style={{ padding: "8px 12px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <div style={{ flex: 1, height: 4, background: "var(--border)", borderRadius: 99 }}>
                              <div style={{ height: 4, width: `${delivery}%`, background: "#22c55e", borderRadius: 99 }} />
                            </div>
                            <span style={{ fontSize: "11px", fontWeight: 700, color: "#22c55e", minWidth: "35px" }}>{delivery}%</span>
                          </div>
                        </td>
                        <td style={{ padding: "8px 12px" }}><span style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "4px", fontWeight: 700, background: c.status === "completed" ? "#22c55e20" : "#f59e0b20", color: c.status === "completed" ? "#22c55e" : "#f59e0b" }}>{c.status}</span></td>
                        <td style={{ padding: "8px 12px", fontSize: "11px", color: "var(--muted-foreground)" }}>{new Date(c.created_at).toLocaleDateString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Revenue signal */}
            <div style={{ background: "linear-gradient(135deg,rgba(249,115,22,0.08),rgba(34,197,94,0.05))", border: "1px solid rgba(249,115,22,0.25)", borderRadius: "12px", padding: "20px" }}>
              <div style={{ fontWeight: 800, fontSize: "15px", marginBottom: "4px" }}>Revenue Signal</div>
              <div style={{ fontSize: "13px", color: "var(--muted-foreground)", marginBottom: "12px" }}>30-day revenue from paid demos and subscriptions</div>
              <div style={{ fontSize: "40px", fontWeight: 900, color: "#22c55e" }}>${parseFloat(kpi?.revenue_30d || "0").toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginTop: 4 }}>{kpi?.paid_demos || 0} paid demos · $77.77/demo · Phase 1 target: $2M ARR</div>
            </div>
          </div>
        )}

        {/* ── REJECTED LEADS TAB ── */}
        {tab === "rejected" && (
          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
              <div>
                <h2 style={{ fontWeight: 800, fontSize: "18px", margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
                  <XCircle size={18} color="#ef4444" /> Rejected Leads — {rejectedTotal.toLocaleString()} total
                </h2>
                <p style={{ fontSize: "12px", color: "var(--muted-foreground)", margin: "4px 0 0" }}>Emails flagged as invalid by Hunter.io on entry. Stored for audit. Not in active lists.</p>
              </div>
              <button onClick={loadRejected} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", background: "var(--card)", border: "1px solid var(--border)", color: "var(--foreground)", borderRadius: "8px", cursor: "pointer", fontSize: "12px" }}>
                <RefreshCw size={12} />Refresh
              </button>
            </div>

            <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch", borderRadius: "12px", border: "1px solid var(--border)" }}>
            <div style={{ background: "var(--card)", borderRadius: "12px", overflow: "hidden", minWidth: "640px" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                <thead><tr style={{ background: "var(--muted)", borderBottom: "1px solid var(--border)" }}>
                  {["Email","Name","Company","Source","Hunter Result","Score","Rejected At"].map(h => (
                    <th key={h} style={{ padding: "10px 12px", textAlign: "left", fontWeight: 700, fontSize: "11px", color: "var(--muted-foreground)", textTransform: "uppercase", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {rejectedLoading ? (
                    <tr><td colSpan={7} style={{ padding: "40px", textAlign: "center", color: "var(--muted-foreground)" }}>Loading...</td></tr>
                  ) : rejectedLeads.length === 0 ? (
                    <tr><td colSpan={7} style={{ padding: "40px", textAlign: "center", color: "var(--muted-foreground)" }}>
                      <div style={{ fontSize: "32px", marginBottom: "8px" }}>✅</div>
                      No rejected leads. Hunter.io has cleared all manually-added emails.
                    </td></tr>
                  ) : rejectedLeads.map((r: any) => (
                    <tr key={r.id} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "10px 12px", fontFamily: "monospace", fontSize: "12px", color: "#ef4444" }}>{r.email}</td>
                      <td style={{ padding: "10px 12px" }}>{r.name || "—"}</td>
                      <td style={{ padding: "10px 12px", color: "var(--muted-foreground)" }}>{r.company || "—"}</td>
                      <td style={{ padding: "10px 12px", fontSize: "11px", color: "var(--muted-foreground)" }}>{r.source || "—"}</td>
                      <td style={{ padding: "10px 12px" }}>
                        <span style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "4px", fontWeight: 700, background: "#ef444420", color: "#ef4444", border: "1px solid #ef444440" }}>{r.hunter_result || "invalid"}</span>
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        <span style={{ fontWeight: 700, color: (r.hunter_score || 0) > 50 ? "#f59e0b" : "#ef4444" }}>{r.hunter_score || 0}</span>
                      </td>
                      <td style={{ padding: "10px 12px", fontSize: "11px", color: "var(--muted-foreground)" }}>{new Date(r.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </div>
          </div>
        )}

        {/* ── CONTENT LIBRARY TAB ── */}
        {tab === "content_library" && (
          <div>
            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px", flexWrap: "wrap", gap: "12px" }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: "20px", display: "flex", alignItems: "center", gap: "8px" }}>
                  <BookOpen size={20} color="#f97316" /> Content Library
                </div>
                <p style={{ fontSize: "12px", color: "var(--muted-foreground)", marginTop: "3px" }}>
                  Campaign assets — posters, email copy, SMS scripts, headlines — organized by funnel stage. Add pieces, assign to templates, rotate for maximum engagement.
                </p>
              </div>
              <button onClick={() => setContentModalOpen(true)} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "9px 18px", background: "#f97316", color: "white", border: "none", borderRadius: "10px", cursor: "pointer", fontWeight: 700, fontSize: "13px" }}>
                <Plus size={15} /> Add Content
              </button>
            </div>

            {/* War-room copy reference — collapsed banner */}
            <div style={{ marginBottom: "18px", padding: "14px 18px", background: "linear-gradient(135deg,rgba(249,115,22,0.08),rgba(99,102,241,0.05))", border: "1px solid rgba(249,115,22,0.25)", borderRadius: "12px" }}>
              <div style={{ fontWeight: 700, fontSize: "12px", color: "#f97316", marginBottom: "6px", letterSpacing: "1px", textTransform: "uppercase" }}>⚡ Revenue Ops Copy Matrix — Quick Reference</div>
              <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
                {[
                  { hook: "Authority Bias", copy: '"This system replaces 3–5 ops roles on day one."', color: "#f97316" },
                  { hook: "Social Proof", copy: '"Your competitors in [city] are evaluating this now."', color: "#FF6B00" },
                  { hook: "Loss Aversion", copy: '"Every week you wait is a week retention drifts."', color: "#ec4899" },
                  { hook: "Scarcity", copy: '"You are either early or late. There is no middle."', color: "#22c55e" },
                ].map(h => (
                  <div key={h.hook} style={{ flex: "1 1 220px", padding: "10px 14px", background: "rgba(255,255,255,0.04)", borderRadius: "8px", border: `1px solid ${h.color}25` }}>
                    <div style={{ fontSize: "10px", fontWeight: 700, color: h.color, marginBottom: "4px", letterSpacing: "0.5px" }}>{h.hook}</div>
                    <div style={{ fontSize: "12px", color: "var(--foreground)", fontStyle: "italic" }}>{h.copy}</div>
                    <button onClick={() => navigator.clipboard.writeText(h.copy)} style={{ marginTop: "6px", fontSize: "10px", background: "none", border: "none", color: h.color, cursor: "pointer", display: "flex", alignItems: "center", gap: "3px" }}>
                      <Copy size={10} /> Copy
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Filter bar */}
            <div style={{ display: "flex", gap: "8px", marginBottom: "18px", flexWrap: "wrap", alignItems: "center" }}>
              <select value={contentCategoryFilter} onChange={e => setContentCategoryFilter(e.target.value)} style={{ padding: "7px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "12px", fontWeight: 600 }}>
                <option value="all">All Stages</option>
                <option value="cold">🧊 Cold</option>
                <option value="warm">🔥 Warm</option>
                <option value="hot">⚡ Hot</option>
              </select>
              <select value={contentTypeFilter} onChange={e => setContentTypeFilter(e.target.value)} style={{ padding: "7px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "12px", fontWeight: 600 }}>
                <option value="all">All Types</option>
                <option value="email">Email Copy</option>
                <option value="sms">SMS Script</option>
                <option value="poster">Poster / Image</option>
                <option value="headline">Headline</option>
                <option value="hook">Hook Line</option>
              </select>
              <select value={contentSegmentFilter} onChange={e => setContentSegmentFilter(e.target.value)} style={{ padding: "7px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "12px", fontWeight: 600 }}>
                <option value="all">All Segments</option>
                {Object.entries(SEGMENT_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
              <input value={contentSearch} onChange={e => setContentSearch(e.target.value)} placeholder="Search content..." style={{ padding: "7px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px", width: "180px" }} />
              <span style={{ marginLeft: "auto", fontSize: "12px", color: "var(--muted-foreground)" }}>{contentItems.length} piece{contentItems.length !== 1 ? "s" : ""}</span>
            </div>

            {contentLoading && <div style={{ textAlign: "center", padding: "40px", color: "var(--muted-foreground)" }}>Loading content library...</div>}

            {!contentLoading && contentItems.length === 0 && (
              <div style={{ textAlign: "center", padding: "60px", border: "2px dashed var(--border)", borderRadius: "16px" }}>
                <BookOpen size={40} style={{ margin: "0 auto 16px", opacity: 0.3 }} />
                <div style={{ fontWeight: 700, fontSize: "15px", marginBottom: "6px" }}>Library is empty</div>
                <p style={{ fontSize: "13px", color: "var(--muted-foreground)", marginBottom: "20px" }}>Add email copy, poster images, headlines, and SMS scripts to build your campaign rotation engine.</p>
                <button onClick={() => setContentModalOpen(true)} style={{ padding: "10px 24px", background: "#f97316", color: "white", border: "none", borderRadius: "10px", cursor: "pointer", fontWeight: 700 }}>
                  + Add First Content
                </button>
              </div>
            )}

            {/* Content Cards Grid */}
            {!contentLoading && contentItems.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(340px,1fr))", gap: "14px" }}>
                {contentItems.map(item => {
                  const catColor = item.category === "cold" ? "#FF6B00" : item.category === "warm" ? "#f97316" : "#22c55e";
                  const catLabel = item.category === "cold" ? "🧊 Cold" : item.category === "warm" ? "🔥 Warm" : "⚡ Hot";
                  const typeIcon = item.content_type === "email" ? <FileText size={12} /> : item.content_type === "poster" ? <Image size={12} /> : item.content_type === "sms" ? <Phone size={12} /> : <Sparkles size={12} />;
                  const hookColor: Record<string, string> = { authority: "#f97316", social_proof: "#FF6B00", scarcity: "#22c55e", loss_aversion: "#ec4899", identity: "#06b6d4", future_pacing: "#f59e0b" };
                  return (
                    <div key={item.id} style={{ background: "var(--card)", border: `1px solid ${item.status === "archived" ? "var(--border)" : catColor + "30"}`, borderRadius: "14px", padding: "16px", opacity: item.status === "archived" ? 0.55 : 1, position: "relative", overflow: "hidden" }}>
                      {/* Category accent */}
                      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "3px", background: catColor }} />

                      {/* Top row */}
                      <div style={{ display: "flex", alignItems: "flex-start", gap: "8px", marginBottom: "10px", marginTop: "4px" }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 800, fontSize: "14px", marginBottom: "3px" }}>{item.title}</div>
                          <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                            <span style={{ fontSize: "10px", padding: "2px 7px", borderRadius: "99px", background: catColor + "20", color: catColor, fontWeight: 700 }}>{catLabel}</span>
                            <span style={{ fontSize: "10px", padding: "2px 7px", borderRadius: "99px", background: "rgba(255,255,255,0.05)", color: "var(--muted-foreground)", display: "flex", alignItems: "center", gap: "3px", fontWeight: 600 }}>{typeIcon} {item.content_type}</span>
                            <span style={{ fontSize: "10px", padding: "2px 7px", borderRadius: "99px", background: (hookColor[item.psychological_hook] || "#6b7280") + "15", color: hookColor[item.psychological_hook] || "#6b7280", fontWeight: 700 }}>
                              {item.psychological_hook.replace("_", " ")}
                            </span>
                            {SEGMENT_LABELS[item.segment] && <span style={{ fontSize: "10px", padding: "2px 7px", borderRadius: "99px", background: SEGMENT_LABELS[item.segment].bg, color: SEGMENT_LABELS[item.segment].color, fontWeight: 700 }}>{SEGMENT_LABELS[item.segment].label}</span>}
                          </div>
                        </div>
                        <div style={{ fontSize: "10px", color: "var(--muted-foreground)", textAlign: "right", flexShrink: 0 }}>
                          <div style={{ fontWeight: 700 }}>{item.usage_count}× used</div>
                          {item.status === "archived" && <span style={{ color: "#9ca3af", fontSize: "9px" }}>ARCHIVED</span>}
                        </div>
                      </div>

                      {/* Poster thumbnail */}
                      {item.image_url && (
                        <div style={{ marginBottom: "10px", borderRadius: "8px", overflow: "hidden", maxHeight: "160px" }}>
                          <img src={item.image_url} alt={item.title} style={{ width: "100%", height: "160px", objectFit: "cover" }} onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                        </div>
                      )}

                      {/* Headline */}
                      {item.headline && <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--foreground)", marginBottom: "4px", lineHeight: 1.3 }}>"{item.headline}"</div>}
                      {item.subheadline && <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginBottom: "6px" }}>{item.subheadline}</div>}
                      {item.body && <div style={{ fontSize: "12px", color: "var(--muted-foreground)", lineHeight: 1.5, marginBottom: "8px", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{item.body}</div>}

                      {/* CTA */}
                      {item.cta_text && (
                        <div style={{ marginBottom: "8px", display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", color: "#f97316", fontWeight: 700 }}>
                          <Link2 size={11} /> CTA: {item.cta_text} {item.cta_url && <span style={{ color: "var(--muted-foreground)", fontWeight: 400 }}>→ {item.cta_url}</span>}
                        </div>
                      )}

                      {/* Tags */}
                      {item.tags?.length > 0 && (
                        <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginBottom: "10px" }}>
                          {item.tags.map(t => <span key={t} style={{ fontSize: "9px", padding: "1px 6px", borderRadius: "99px", background: "rgba(255,255,255,0.05)", color: "var(--muted-foreground)", border: "1px solid var(--border)" }}>#{t}</span>)}
                        </div>
                      )}

                      {/* Actions */}
                      <div style={{ display: "flex", gap: "6px", marginTop: "6px" }}>
                        <button onClick={() => setContentViewItem(item)} style={{ flex: 1, padding: "6px", background: "rgba(249,115,22,0.1)", color: "#f97316", border: "1px solid rgba(249,115,22,0.25)", borderRadius: "8px", cursor: "pointer", fontSize: "11px", fontWeight: 700 }}>View</button>
                        <button onClick={() => setEditContentItem({ ...item })} style={{ flex: 1, padding: "6px", background: "var(--muted)", color: "var(--foreground)", border: "1px solid var(--border)", borderRadius: "8px", cursor: "pointer", fontSize: "11px", fontWeight: 700 }}>Edit</button>
                        <button onClick={() => handleArchiveContent(item.id, item.status)} style={{ padding: "6px 10px", background: "transparent", color: "var(--muted-foreground)", border: "1px solid var(--border)", borderRadius: "8px", cursor: "pointer" }} title={item.status === "archived" ? "Restore" : "Archive"}>
                          <Archive size={12} />
                        </button>
                        <button onClick={() => handleDeleteContent(item.id)} style={{ padding: "6px 10px", background: "transparent", color: "#ef4444", border: "1px solid rgba(239,68,68,0.2)", borderRadius: "8px", cursor: "pointer" }} title="Delete">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── DIRECTOR BOT TAB ── */}
        {tab === "director_bot" && (
          <div style={{ maxWidth: "760px" }}>
            <div style={{ fontWeight: 800, fontSize: "18px", marginBottom: "6px", display: "flex", alignItems: "center", gap: "8px" }}>
              <MessageSquare size={18} color="#f97316" /> Director Agent Bot
            </div>
            <p style={{ fontSize: "12px", color: "var(--muted-foreground)", marginBottom: "20px" }}>Scoped operational AI assistant — hard-gated to a single gym_id. Only answers questions about that gym's data. Cannot cross gym boundaries.</p>

            {/* Gym ID scope input */}
            <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "12px", padding: "16px", marginBottom: "20px" }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted-foreground)", textTransform: "uppercase", marginBottom: "8px" }}>Scope to Gym</div>
              <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                <input
                  value={directorBotGymId}
                  onChange={e => { setDirectorBotGymId(e.target.value); setDirectorBotHistory([]); setDirectorBotGymName(""); }}
                  placeholder="Enter gym_id (UUID or numeric)..."
                  style={{ flex: 1, padding: "8px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px", fontFamily: "monospace" }}
                />
                {directorBotGymName && <span style={{ fontSize: "12px", fontWeight: 700, color: "#22c55e", whiteSpace: "nowrap" }}>🏋️ {directorBotGymName}</span>}
              </div>
              <div style={{ fontSize: "11px", color: "var(--muted-foreground)", marginTop: "6px" }}>The bot server validates gym_id existence before responding. Invalid gym_id = 403 denied.</div>
            </div>

            {/* Chat history */}
            <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "12px", minHeight: "300px", maxHeight: "480px", overflowY: "auto", padding: "16px", marginBottom: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
              {directorBotHistory.length === 0 ? (
                <div style={{ color: "var(--muted-foreground)", fontSize: "13px", textAlign: "center", paddingTop: "80px" }}>
                  Enter a gym_id above, then ask the Director Bot anything about that gym's operations, trainers, or performance.
                </div>
              ) : directorBotHistory.map((msg, i) => (
                <div key={i} style={{ display: "flex", flexDirection: "column", gap: "2px", alignItems: msg.role === "user" ? "flex-end" : "flex-start" }}>
                  <div style={{ fontSize: "10px", fontWeight: 700, color: "var(--muted-foreground)", textTransform: "uppercase" }}>
                    {msg.role === "user" ? "You" : msg.role === "error" ? "Error" : "Director Bot"}
                  </div>
                  <div style={{ maxWidth: "80%", padding: "10px 14px", borderRadius: "10px", fontSize: "13px", lineHeight: 1.6, background: msg.role === "user" ? "#f97316" : msg.role === "error" ? "#ef444420" : "var(--muted)", color: msg.role === "user" ? "white" : msg.role === "error" ? "#ef4444" : "var(--foreground)", border: msg.role === "error" ? "1px solid #ef444440" : "none" }}>
                    {msg.content}
                  </div>
                </div>
              ))}
              {directorBotLoading && (
                <div style={{ color: "var(--muted-foreground)", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
                  <RefreshCw size={12} style={{ animation: "spin 1s linear infinite" }} />Bot is thinking...
                </div>
              )}
            </div>

            {/* Input */}
            <div style={{ display: "flex", gap: "10px" }}>
              <input
                value={directorBotMessage}
                onChange={e => setDirectorBotMessage(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendDirectorBotMessage(); } }}
                placeholder={directorBotGymId ? "Ask about this gym's trainers, operations, or performance..." : "Set a gym_id first..."}
                disabled={!directorBotGymId || directorBotLoading}
                style={{ flex: 1, padding: "10px 14px", border: "1px solid var(--border)", borderRadius: "10px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px" }}
              />
              <button
                onClick={sendDirectorBotMessage}
                disabled={!directorBotGymId || !directorBotMessage.trim() || directorBotLoading}
                style={{ padding: "10px 20px", background: "#f97316", color: "white", border: "none", borderRadius: "10px", cursor: "pointer", fontWeight: 700, fontSize: "13px", opacity: (!directorBotGymId || !directorBotMessage.trim() || directorBotLoading) ? 0.5 : 1 }}
              >
                <Send size={14} />
              </button>
            </div>
          </div>
        )}

        {/* ── AGENT BLACKOPS TAB ── */}
        {tab === "agent_blackops" && (
          <div style={{ maxWidth: "900px" }}>
            <AgentBlackOps />
          </div>
        )}

      </div>
      {BopsModal}

      {/* ── BLAST MODAL ── */}
      {blastModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div style={{ background: "var(--card)", border: "1px solid #f9731640", borderRadius: "16px", padding: "28px", maxWidth: "420px", width: "100%" }}>
            <div style={{ fontWeight: 900, fontSize: "20px", marginBottom: "4px" }}>⚡ Launch Campaign</div>
            <div style={{ fontSize: "14px", color: "var(--muted-foreground)", marginBottom: "20px" }}>
              Segment: <strong style={{ color: SEGMENT_LABELS[blastModal]?.color }}>{SEGMENT_LABELS[blastModal]?.label}</strong>
            </div>

            {blastResult ? (
              <div>
                {blastResult.success ? (
                  <div style={{ padding: "16px", background: "rgba(34,197,94,0.1)", border: "1px solid #22c55e", borderRadius: "10px", marginBottom: "16px" }}>
                    <div style={{ fontWeight: 700, color: "#22c55e", marginBottom: "4px" }}>✓ Blast launched!</div>
                    <div style={{ fontSize: "13px" }}>Recipients: <strong>{blastResult.recipientCount?.toLocaleString()}</strong></div>
                    <div style={{ fontSize: "12px", color: "var(--muted-foreground)", marginTop: "6px" }}>Sending in batches. Monitor in Campaigns tab.</div>
                  </div>
                ) : (
                  <div style={{ padding: "16px", background: "rgba(239,68,68,0.1)", border: "1px solid #ef4444", borderRadius: "10px", marginBottom: "16px" }}>
                    <div style={{ fontWeight: 700, color: "#ef4444", marginBottom: "4px" }}>✗ Error</div>
                    <div style={{ fontSize: "13px" }}>{blastResult.error}</div>
                  </div>
                )}
                <button onClick={() => { setBlastModal(null); setBlastResult(null); }} style={{ width: "100%", padding: "12px", background: "var(--muted)", color: "var(--foreground)", border: "none", borderRadius: "10px", cursor: "pointer", fontWeight: 700 }}>Close</button>
              </div>
            ) : (
              <div style={{ display: "flex", gap: "10px" }}>
                <button onClick={() => setBlastModal(null)} style={{ flex: 1, padding: "14px", background: "var(--muted)", color: "var(--foreground)", border: "none", borderRadius: "10px", cursor: "pointer", fontWeight: 700 }}>Cancel</button>
                <button onClick={() => handleLaunch(blastModal!)} style={{ flex: 2, padding: "14px", background: "linear-gradient(135deg,#f97316,#ea580c)", color: "white", border: "none", borderRadius: "10px", cursor: "pointer", fontWeight: 900, fontSize: "15px" }}>
                  ⚡ Blast {SEGMENT_LABELS[blastModal]?.label}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── ADD LEAD MODAL ── */}
      {addLeadOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "16px", padding: "28px", width: "480px", maxWidth: "95vw" }}>
            <div style={{ fontWeight: 800, fontSize: "18px", marginBottom: "16px" }}>Add Lead</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "12px" }}>
              {([["name","Name *"],["email","Email *"],["phone","Phone"],["company","Company / Gym"],["title","Title"],["city","City"]] as [string,string][]).map(([k, label]) => (
                <div key={k}>
                  <label style={labelStyle}>{label}</label>
                  <input value={(newLead as any)[k]} onChange={e => setNewLead(p => ({ ...p, [k]: e.target.value }))} style={inputStyle} />
                </div>
              ))}
            </div>
            <div style={{ marginBottom: "16px" }}>
              <label style={labelStyle}>Segment</label>
              <select value={newLead.segment} onChange={e => setNewLead(p => ({ ...p, segment: e.target.value as Segment }))} style={{ ...inputStyle }}>
                {Object.entries(SEGMENT_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <button onClick={() => setAddLeadOpen(false)} style={{ flex: 1, padding: "10px", background: "var(--muted)", color: "var(--foreground)", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>Cancel</button>
              <button onClick={handleAddLead} style={{ flex: 1, padding: "10px", background: "#f97316", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>Add Lead</button>
            </div>
          </div>
        </div>
      )}

      {/* ── ADD SMS MODAL ── */}
      {addSmsOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "16px", padding: "28px", width: "400px", maxWidth: "95vw" }}>
            <div style={{ fontWeight: 800, fontSize: "18px", marginBottom: "16px" }}>Add SMS Contact</div>
            {(["phone","name","company"] as const).map(k => (
              <div key={k} style={{ marginBottom: "10px" }}>
                <label style={labelStyle}>{k === "phone" ? "Phone *" : k}</label>
                <input value={(newSms as any)[k]} onChange={e => setNewSms(p => ({ ...p, [k]: e.target.value }))} style={inputStyle} />
              </div>
            ))}
            <div style={{ marginBottom: "16px" }}>
              <label style={labelStyle}>List</label>
              <select value={newSms.segment} onChange={e => setNewSms(p => ({ ...p, segment: e.target.value as SMSSegment }))} style={{ ...inputStyle }}>
                <option value="enterprise_sms">Enterprise SMS</option>
                <option value="app_sms">App SMS</option>
              </select>
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <button onClick={() => setAddSmsOpen(false)} style={{ flex: 1, padding: "10px", background: "var(--muted)", color: "var(--foreground)", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>Cancel</button>
              <button onClick={handleAddSms} style={{ flex: 1, padding: "10px", background: "#f97316", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>Add</button>
            </div>
          </div>
        </div>
      )}

      {/* ── EDIT TEMPLATE MODAL ── */}
      {editTemplate && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "16px", padding: "28px", width: "600px", maxWidth: "95vw", maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ fontWeight: 800, fontSize: "18px", marginBottom: "16px" }}>Edit Template</div>
            {(["name","subject","cta_link"] as const).map(k => (
              <div key={k} style={{ marginBottom: "12px" }}>
                <label style={labelStyle}>{k === "cta_link" ? "CTA Link" : k === "name" ? "Template Name" : "Subject Line"}</label>
                <input value={(editTemplate as any)[k] || ""} onChange={e => setEditTemplate(p => p ? { ...p, [k]: e.target.value } : null)} style={inputStyle} />
              </div>
            ))}
            <div style={{ marginBottom: "12px" }}>
              <label style={labelStyle}>Body</label>
              <textarea value={editTemplate.body} onChange={e => setEditTemplate(p => p ? { ...p, body: e.target.value } : null)} rows={8} style={{ ...inputStyle, resize: "vertical" }} />
              <div style={{ fontSize: "11px", color: "var(--muted-foreground)", marginTop: 4 }}>Merge tags: {"{{first_name}}"} {"{{gym_name}}"} {"{{city}}"} {"{{custom_offer}}"}</div>
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <button onClick={() => setEditTemplate(null)} style={{ flex: 1, padding: "10px", background: "var(--muted)", color: "var(--foreground)", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>Cancel</button>
              <button onClick={handleSaveTemplate} style={{ flex: 1, padding: "10px", background: "#f97316", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>Save Template</button>
            </div>
          </div>
        </div>
      )}

      {/* ── NEW TEMPLATE MODAL ── */}
      {newTemplateOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "16px", padding: "28px", width: "600px", maxWidth: "95vw", maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ fontWeight: 800, fontSize: "18px", marginBottom: "16px" }}>New Template</div>
            {(["name","subject","cta_link"] as const).map(k => (
              <div key={k} style={{ marginBottom: "12px" }}>
                <label style={labelStyle}>{k === "cta_link" ? "CTA Link" : k === "name" ? "Template Name *" : "Subject Line *"}</label>
                <input value={(newTemplate as any)[k]} onChange={e => setNewTemplate(p => ({ ...p, [k]: e.target.value }))} style={inputStyle} />
              </div>
            ))}
            <div style={{ marginBottom: "12px" }}>
              <label style={labelStyle}>Segment</label>
              <select value={newTemplate.segment} onChange={e => setNewTemplate(p => ({ ...p, segment: e.target.value }))} style={{ ...inputStyle }}>
                {Object.entries(SEGMENT_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>
            <div style={{ marginBottom: "16px" }}>
              <label style={labelStyle}>Body *</label>
              <textarea value={newTemplate.body} onChange={e => setNewTemplate(p => ({ ...p, body: e.target.value }))} rows={8} placeholder={"Supports: {{first_name}}, {{gym_name}}, {{city}}, {{custom_offer}}"} style={{ ...inputStyle, resize: "vertical" }} />
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <button onClick={() => setNewTemplateOpen(false)} style={{ flex: 1, padding: "10px", background: "var(--muted)", color: "var(--foreground)", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>Cancel</button>
              <button onClick={handleCreateTemplate} style={{ flex: 1, padding: "10px", background: "#f97316", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>Create Template</button>
            </div>
          </div>
        </div>
      )}

      {/* ── CONTENT LIBRARY — ADD MODAL ── */}
      {contentModalOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "16px", padding: "28px", width: "640px", maxWidth: "95vw", maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ fontWeight: 800, fontSize: "18px", marginBottom: "20px", display: "flex", alignItems: "center", gap: "8px" }}>
              <BookOpen size={18} color="#f97316" /> Add Content Piece
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
              <div style={{ gridColumn: "1/-1" }}>
                <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted-foreground)", display: "block", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Title *</label>
                <input value={newContentItem.title} onChange={e => setNewContentItem(p => ({ ...p, title: e.target.value }))} placeholder="e.g. Cold Outreach Email #1 — Authority Bias" style={{ width: "100%", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px", boxSizing: "border-box" }} />
              </div>
              {[
                { key: "category", label: "Campaign Stage", options: [["cold","🧊 Cold"],["warm","🔥 Warm"],["hot","⚡ Hot"]] },
                { key: "content_type", label: "Content Type", options: [["email","Email Copy"],["sms","SMS Script"],["poster","Poster / Image"],["headline","Headline"],["hook","Hook Line"]] },
                { key: "segment", label: "Segment", options: Object.entries(SEGMENT_LABELS).map(([k,v]) => [k, v.label]) },
                { key: "psychological_hook", label: "Psych Hook (Rev Ops)", options: [["authority","Authority Bias"],["social_proof","Social Proof"],["scarcity","Scarcity"],["loss_aversion","Loss Aversion"],["identity","Identity Alignment"],["future_pacing","Future Pacing"]] },
              ].map(({ key, label, options }) => (
                <div key={key}>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted-foreground)", display: "block", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>{label}</label>
                  <select value={(newContentItem as any)[key]} onChange={e => setNewContentItem(p => ({ ...p, [key]: e.target.value }))} style={{ width: "100%", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px", boxSizing: "border-box" }}>
                    {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
              ))}
              {(["headline", "subheadline"] as const).map(k => (
                <div key={k} style={{ gridColumn: "1/-1" }}>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted-foreground)", display: "block", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>{k === "headline" ? "Headline / Subject Line" : "Sub-headline"}</label>
                  <input value={(newContentItem as any)[k]} onChange={e => setNewContentItem(p => ({ ...p, [k]: e.target.value }))} style={{ width: "100%", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px", boxSizing: "border-box" }} />
                </div>
              ))}
              <div style={{ gridColumn: "1/-1" }}>
                <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted-foreground)", display: "block", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Body Copy</label>
                <textarea value={newContentItem.body} onChange={e => setNewContentItem(p => ({ ...p, body: e.target.value }))} rows={5} placeholder={"Merge tags: {{first_name}}, {{gym_name}}, {{city}}, {{custom_offer}}"} style={{ width: "100%", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px", resize: "vertical", boxSizing: "border-box" }} />
              </div>
              <div>
                <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted-foreground)", display: "block", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>CTA Button Text</label>
                <input value={newContentItem.cta_text} onChange={e => setNewContentItem(p => ({ ...p, cta_text: e.target.value }))} placeholder="Book Demo →" style={{ width: "100%", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px", boxSizing: "border-box" }} />
              </div>
              <div>
                <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted-foreground)", display: "block", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>CTA URL</label>
                <input value={newContentItem.cta_url} onChange={e => setNewContentItem(p => ({ ...p, cta_url: e.target.value }))} placeholder="https://..." style={{ width: "100%", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px", boxSizing: "border-box" }} />
              </div>
              <div style={{ gridColumn: "1/-1" }}>
                <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted-foreground)", display: "block", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Image / Poster URL</label>
                <input value={newContentItem.image_url} onChange={e => setNewContentItem(p => ({ ...p, image_url: e.target.value }))} placeholder="https://cdn.yourdomain.com/posters/cold-email-1.jpg" style={{ width: "100%", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px", boxSizing: "border-box" }} />
              </div>
              <div style={{ gridColumn: "1/-1" }}>
                <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted-foreground)", display: "block", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Tags (comma-separated)</label>
                <input value={newContentItem.tags} onChange={e => setNewContentItem(p => ({ ...p, tags: e.target.value }))} placeholder="gym-owner, outbound, q1-2026" style={{ width: "100%", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px", boxSizing: "border-box" }} />
              </div>
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <button onClick={() => setContentModalOpen(false)} style={{ flex: 1, padding: "11px", background: "var(--muted)", color: "var(--foreground)", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>Cancel</button>
              <button onClick={handleCreateContent} disabled={!newContentItem.title} style={{ flex: 1, padding: "11px", background: "#f97316", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700, opacity: newContentItem.title ? 1 : 0.5 }}>Add to Library</button>
            </div>
          </div>
        </div>
      )}

      {/* ── CONTENT LIBRARY — EDIT MODAL ── */}
      {editContentItem && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "16px", padding: "28px", width: "640px", maxWidth: "95vw", maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ fontWeight: 800, fontSize: "18px", marginBottom: "20px" }}>Edit Content Piece</div>
            <div style={{ display: "grid", gap: "12px", marginBottom: "16px" }}>
              {(["title","headline","subheadline","cta_text","cta_url","image_url"] as const).map(k => (
                <div key={k}>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted-foreground)", display: "block", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>{k.replace(/_/g," ")}</label>
                  <input value={(editContentItem as any)[k] || ""} onChange={e => setEditContentItem(p => p ? { ...p, [k]: e.target.value } : null)} style={{ width: "100%", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px", boxSizing: "border-box" }} />
                </div>
              ))}
              <div>
                <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted-foreground)", display: "block", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Body Copy</label>
                <textarea value={editContentItem.body || ""} onChange={e => setEditContentItem(p => p ? { ...p, body: e.target.value } : null)} rows={5} style={{ width: "100%", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: "8px", background: "var(--background)", color: "var(--foreground)", fontSize: "13px", resize: "vertical", boxSizing: "border-box" }} />
              </div>
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <button onClick={() => setEditContentItem(null)} style={{ flex: 1, padding: "11px", background: "var(--muted)", color: "var(--foreground)", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>Cancel</button>
              <button onClick={handleUpdateContent} style={{ flex: 1, padding: "11px", background: "#f97316", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>Save Changes</button>
            </div>
          </div>
        </div>
      )}

      {/* ── CONTENT LIBRARY — VIEW MODAL ── */}
      {contentViewItem && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "16px", padding: "28px", width: "640px", maxWidth: "95vw", maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "18px" }}>
              <div style={{ fontWeight: 800, fontSize: "18px" }}>{contentViewItem.title}</div>
              <button onClick={() => setContentViewItem(null)} style={{ background: "var(--muted)", border: "none", borderRadius: "50%", width: 32, height: 32, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={14} /></button>
            </div>
            {contentViewItem.image_url && <img src={contentViewItem.image_url} alt={contentViewItem.title} style={{ width: "100%", borderRadius: "10px", marginBottom: "16px", maxHeight: "280px", objectFit: "cover" }} />}
            {contentViewItem.headline && <div style={{ fontSize: "18px", fontWeight: 800, marginBottom: "6px" }}>"{contentViewItem.headline}"</div>}
            {contentViewItem.subheadline && <div style={{ fontSize: "14px", color: "var(--muted-foreground)", marginBottom: "12px" }}>{contentViewItem.subheadline}</div>}
            {contentViewItem.body && (
              <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid var(--border)", borderRadius: "10px", padding: "14px", fontSize: "13px", lineHeight: 1.7, whiteSpace: "pre-wrap", marginBottom: "16px" }}>{contentViewItem.body}</div>
            )}
            {contentViewItem.cta_text && (
              <div style={{ display: "inline-block", padding: "10px 24px", background: "#f97316", color: "white", borderRadius: "8px", fontWeight: 700, fontSize: "13px", marginBottom: "16px" }}>
                {contentViewItem.cta_text} {contentViewItem.cta_url && <a href={contentViewItem.cta_url} target="_blank" rel="noopener" style={{ color: "rgba(255,255,255,0.7)", fontSize: "11px" }}>↗</a>}
              </div>
            )}
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "8px" }}>
              {contentViewItem.tags?.map(t => <span key={t} style={{ fontSize: "10px", padding: "2px 8px", borderRadius: "99px", border: "1px solid var(--border)", color: "var(--muted-foreground)" }}>#{t}</span>)}
            </div>
          </div>
        </div>
      )}

      {vaultAddOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "16px", padding: "28px", width: "480px", maxWidth: "95vw" }}>
            <div style={{ fontWeight: 800, fontSize: "18px", marginBottom: "16px" }}>Add Key to Vault</div>
            <div style={{ display: "grid", gap: "10px", marginBottom: "16px" }}>
              {(["name","domain","from_email"] as const).map(k => (
                <div key={k}>
                  <label style={labelStyle}>{k === "name" ? "Key Name *" : k === "domain" ? "Sending Domain" : "From Email"}</label>
                  <input value={(newVault as any)[k]} onChange={e => setNewVault(p => ({ ...p, [k]: e.target.value }))} placeholder={k === "domain" ? "p2pfitechai-outreach.com" : k === "from_email" ? "redacted-7e4b6321863d@example.invalid" : "Backup Key #1"} style={inputStyle} />
                </div>
              ))}
              <div>
                <label style={labelStyle}>Resend API Key *</label>
                <input type="password" value={newVault.resend_key} onChange={e => setNewVault(p => ({ ...p, resend_key: e.target.value }))} placeholder="re_..." style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Segment</label>
                <select value={newVault.segment} onChange={e => setNewVault(p => ({ ...p, segment: e.target.value }))} style={{ ...inputStyle }}>
                  {Object.entries(SEGMENT_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <button onClick={() => setVaultAddOpen(false)} style={{ flex: 1, padding: "10px", background: "var(--muted)", color: "var(--foreground)", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>Cancel</button>
              <button onClick={handleAddVault} style={{ flex: 1, padding: "10px", background: "#f97316", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>Add to Vault</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
