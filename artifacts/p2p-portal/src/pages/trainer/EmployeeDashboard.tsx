import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { requireApiAuth } from "@/lib/apiAuth";
import { P2P_API_BASE } from "@/lib/p2pApi";
import {
  User, Mail, Phone, MapPin, CalendarCheck, TrendingUp,
  DollarSign, Users, CheckCircle2, Clock, Star, Award, Dumbbell,
  ArrowUpRight, Upload, Film, LayoutGrid, X, Play, Eye, Calendar,
  CheckCircle, Loader2, AlertCircle,
} from "lucide-react";

const APP_API = P2P_API_BASE;

const SCHEDULE = [
  { client: "Marcus Reid",    time: "9:00 AM",  type: "In-Person",  duration: "60 min", status: "upcoming" },
  { client: "Layla Torres",   time: "11:00 AM", type: "Live Video",  duration: "45 min", status: "upcoming" },
  { client: "Devon Brooks",   time: "2:30 PM",  type: "In-Person",  duration: "60 min", status: "upcoming" },
];

const CLIENTS = [
  { name: "Marcus Reid",    program: "Strength & Conditioning",  sessions: 18, adherence: 94, nextSession: "Today 9:00 AM" },
  { name: "Layla Torres",   program: "Weight Loss Protocol",     sessions: 12, adherence: 88, nextSession: "Today 11:00 AM" },
  { name: "Devon Brooks",   program: "Athletic Performance",     sessions: 27, adherence: 91, nextSession: "Today 2:30 PM" },
  { name: "Simone Carter",  program: "Post-Injury Recovery",     sessions: 9,  adherence: 79, nextSession: "Thu 10:00 AM" },
];

const STATS = [
  { label: "Active Clients",   value: "4",      sub: "All programs on track", icon: <Users       className="w-5 h-5" />, accent: true },
  { label: "Sessions Today",   value: "3",      sub: "First at 9:00 AM",      icon: <CalendarCheck className="w-5 h-5" /> },
  { label: "This Month",       value: "$3,120", sub: "Revenue earned",         icon: <DollarSign  className="w-5 h-5" /> },
  { label: "Avg Adherence",    value: "88%",    sub: "Across all clients",     icon: <TrendingUp  className="w-5 h-5" /> },
];

const CERTS = [
  "NASM Certified Personal Trainer",
  "CPR / AED Certified",
  "Precision Nutrition Level 1",
  "TRX Suspension Training",
];

// ── Post Content tab ──────────────────────────────────────────────────────────

function PostContentTab({ trainerId, categoryId }: { trainerId: string | null; categoryId: string | null }) {
  const [videoFile, setVideoFile]       = useState<File | null>(null);
  const [title, setTitle]               = useState("");
  const [description, setDescription]  = useState("");
  const [audience, setAudience]         = useState<"trainer" | "community">("community");
  const [submitting, setSubmitting]     = useState(false);
  const [result, setResult]             = useState<{ ok: boolean; msg: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async () => {
    if (!trainerId || !categoryId) { setResult({ ok: false, msg: "No active content category is available for your account." }); return; }
    if (!videoFile) { setResult({ ok: false, msg: "Pick a video file first." }); return; }
    if (!title.trim()) { setResult({ ok: false, msg: "Title is required." }); return; }

    setSubmitting(true);
    setResult(null);

    try {
      const fd = new FormData();
      fd.append("video", videoFile);
      fd.append("title", title.trim());
      fd.append("description", description.trim() || title.trim());
      fd.append("audience", audience);
      fd.append("categoryId", categoryId);

      const res = await fetch(`${APP_API}/content/content`, {
        method: "POST",
        headers: requireApiAuth(),
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Upload failed");

      setResult({ ok: true, msg: "Video posted successfully! It's now live on the content wall." });
      setVideoFile(null);
      setTitle("");
      setDescription("");
      if (fileRef.current) fileRef.current.value = "";
    } catch (err: any) {
      setResult({ ok: false, msg: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h3 className="font-black text-lg text-foreground mb-1">Post a Video</h3>
        <p className="text-sm text-muted-foreground">Upload a workout video to your content wall. Members will be able to watch it in the app.</p>
      </div>

      {/* Video picker */}
      <div
        className="border-2 border-dashed border-border rounded-2xl p-8 text-center cursor-pointer hover:border-[#ff6b1a]/50 transition-colors"
        onClick={() => fileRef.current?.click()}
      >
        {videoFile ? (
          <div className="flex items-center justify-center gap-3">
            <Film className="w-8 h-8 text-[#ff6b1a]" />
            <div className="text-left">
              <p className="font-semibold text-foreground text-sm">{videoFile.name}</p>
              <p className="text-xs text-muted-foreground">{(videoFile.size / 1024 / 1024).toFixed(1)} MB</p>
            </div>
            <button
              className="ml-4 p-1 rounded-full hover:bg-red-500/10 text-muted-foreground hover:text-red-500 transition-colors"
              onClick={e => { e.stopPropagation(); setVideoFile(null); if (fileRef.current) fileRef.current.value = ""; }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            <Upload className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="font-semibold text-foreground text-sm mb-1">Click to select a video</p>
            <p className="text-xs text-muted-foreground">MP4, MOV, M4V · up to 200 MB</p>
          </>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="video/mp4,video/quicktime,video/x-m4v,video/webm,video/avi"
          className="hidden"
          onChange={e => setVideoFile(e.target.files?.[0] ?? null)}
        />
      </div>

      {/* Metadata */}
      <div className="space-y-4">
        <div>
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground block mb-1.5">Title *</label>
          <input
            className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#ff6b1a] transition-colors"
            placeholder="e.g. Full Body HIIT — 20 Minutes"
            value={title}
            onChange={e => setTitle(e.target.value)}
          />
        </div>

        <div>
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground block mb-1.5">Description</label>
          <textarea
            rows={3}
            className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#ff6b1a] transition-colors resize-none"
            placeholder="What's this workout about? Equipment needed, target muscles, intensity level…"
            value={description}
            onChange={e => setDescription(e.target.value)}
          />
        </div>

        <div>
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground block mb-1.5">Audience</label>
          <div className="flex gap-3">
            {(["community", "trainer"] as const).map(opt => (
              <button
                key={opt}
                onClick={() => setAudience(opt)}
                className={`flex-1 py-2.5 rounded-xl text-sm font-bold border transition-colors capitalize ${
                  audience === opt
                    ? "bg-[#ff6b1a] border-[#ff6b1a] text-white"
                    : "bg-background border-border text-muted-foreground hover:border-[#ff6b1a]/50"
                }`}
              >
                {opt === "community" ? "🌍 Community" : "🏋️ Trainers Only"}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-1.5">
            {audience === "community"
              ? "Visible to all app users in the community feed."
              : "Visible only to other trainers and subscribers."}
          </p>
        </div>
      </div>

      {result && (
        <div className={`flex items-start gap-3 p-4 rounded-xl border ${result.ok ? "bg-green-500/10 border-green-500/20 text-green-600" : "bg-red-500/10 border-red-500/20 text-red-500"}`}>
          {result.ok ? <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />}
          <span className="text-sm font-medium">{result.msg}</span>
        </div>
      )}

      <button
        onClick={handleSubmit}
        disabled={submitting || !videoFile || !title.trim() || !trainerId}
        className="w-full py-3.5 rounded-xl font-black text-sm text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        style={{ background: "linear-gradient(135deg, #ff6b1a, #e55a0f)" }}
      >
        {submitting ? (
          <span className="flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Uploading to GCS…</span>
        ) : "Post Video"}
      </button>

      {!trainerId && (
        <p className="text-xs text-amber-500 text-center">Resolving your trainer profile…</p>
      )}
    </div>
  );
}

// ── My Content tab ────────────────────────────────────────────────────────────

interface ContentItem {
  _id: string;
  title: string;
  description: string;
  videoUrl: string;
  thumbnailUrl: string;
  audience: string;
  viewCount: number;
  isPublished: boolean;
  createdAt: string;
}

function MyContentTab({ trainerId }: { trainerId: string | null }) {
  const [items, setItems]   = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState<ContentItem | null>(null);

  useEffect(() => {
    if (!trainerId) return;
    (async () => {
      try {
        const res  = await fetch(`${APP_API}/content/my-content`, { headers: requireApiAuth() });
        const json = await res.json();
        setItems(Array.isArray(json.data) ? json.data : []);
      } catch {}
      setLoading(false);
    })();
  }, [trainerId]);

  if (loading) return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
      {[...Array(6)].map((_, i) => (
        <div key={i} className="bg-card border border-border rounded-2xl overflow-hidden animate-pulse">
          <div className="aspect-video bg-muted" />
          <div className="p-3 space-y-2">
            <div className="h-3 bg-muted rounded w-3/4" />
            <div className="h-2 bg-muted rounded w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );

  if (!items.length) return (
    <div className="text-center py-20">
      <Film className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
      <p className="font-semibold text-foreground mb-1">No videos posted yet</p>
      <p className="text-sm text-muted-foreground">Head to the Post Content tab to upload your first video.</p>
    </div>
  );

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground"><span className="font-bold text-foreground">{items.length}</span> video{items.length !== 1 ? "s" : ""} posted</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map(item => (
          <div
            key={item._id}
            className="group bg-card border border-border rounded-2xl overflow-hidden cursor-pointer hover:border-[#ff6b1a]/40 transition-all hover:shadow-lg"
            onClick={() => setPlaying(item)}
          >
            <div className="relative aspect-video bg-muted overflow-hidden">
              {item.thumbnailUrl ? (
                <img src={item.thumbnailUrl} alt={item.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#ff6b1a]/10 to-[#ff6b1a]/5">
                  <Film className="w-8 h-8 text-[#ff6b1a]/40" />
                </div>
              )}
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/30">
                <div className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center">
                  <Play className="w-4 h-4 text-[#ff6b1a] fill-current ml-0.5" />
                </div>
              </div>
              <span className={`absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-full ${item.audience === "community" ? "bg-blue-500/80 text-white" : "bg-[#ff6b1a]/80 text-white"}`}>
                {item.audience}
              </span>
            </div>
            <div className="p-3">
              <p className="font-semibold text-foreground text-sm line-clamp-1">{item.title}</p>
              <div className="flex items-center gap-3 mt-1.5 text-muted-foreground">
                <span className="flex items-center gap-1 text-[11px]"><Eye className="w-3 h-3" />{item.viewCount}</span>
                <span className="flex items-center gap-1 text-[11px]"><Calendar className="w-3 h-3" />{new Date(item.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Video modal */}
      {playing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80" onClick={() => setPlaying(null)}>
          <div className="w-full max-w-3xl bg-card rounded-2xl overflow-hidden shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-border">
              <div>
                <h3 className="font-black text-foreground text-sm">{playing.title}</h3>
                <p className="text-xs text-muted-foreground mt-0.5 capitalize">{playing.audience} · {new Date(playing.createdAt).toLocaleDateString()}</p>
              </div>
              <button onClick={() => setPlaying(null)} className="p-2 rounded-xl hover:bg-muted transition-colors text-muted-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
            <video src={playing.videoUrl} controls autoPlay className="w-full aspect-video bg-black" />
            {playing.description && (
              <p className="p-4 text-sm text-muted-foreground border-t border-border">{playing.description}</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// ── Main dashboard ────────────────────────────────────────────────────────────

type Tab = "overview" | "post" | "content";

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const name     = user?.name ?? "Employee";
  const initials = name.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase();
  const today    = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [trainerId, setTrainerId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);

  // Resolve the trainer profile from the authenticated JWT. Never search by
  // display name: names are not unique and must not authorize an action.
  useEffect(() => {
    (async () => {
      try {
        const res  = await fetch(`${APP_API}/trainer/me`, { headers: requireApiAuth() });
        const json = await res.json();
        if (res.ok && json.data?._id) setTrainerId(json.data._id);
        const categories = await fetch(`${APP_API}/category/my`, { headers: requireApiAuth() });
        const categoryJson = await categories.json();
        const list = Array.isArray(categoryJson.data) ? categoryJson.data : categoryJson.data?.categories;
        if (categories.ok && list?.[0]?._id) setCategoryId(list[0]._id);
      } catch {}
    })();
  }, []);

  const TABS: { id: Tab; label: string; Icon: React.ElementType }[] = [
    { id: "overview", label: "Overview",      Icon: LayoutGrid },
    { id: "post",     label: "Post Content",  Icon: Upload     },
    { id: "content",  label: "My Content",    Icon: Film       },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">
            Employee Portal · P2P FitTech AI
          </p>
          <h1 className="text-2xl font-bold text-foreground">Welcome back, {name.split(" ")[0]} 👋</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{today}</p>
        </div>
        <div className="flex items-center gap-2 bg-green-500/10 border border-green-500/20 rounded-full px-4 py-2">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-green-600 dark:text-green-400 text-xs font-bold">Active · On Duty</span>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex gap-2 p-1 bg-muted/40 rounded-2xl border border-border w-fit">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
              activeTab === id
                ? "bg-[#ff6b1a] text-white shadow"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* ── Overview tab ── */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Profile card */}
          <div className="bg-card border border-border rounded-2xl p-6 flex flex-col sm:flex-row gap-6">
            <div className="flex-shrink-0 flex flex-col items-center gap-3">
              <div className="w-20 h-20 rounded-2xl bg-[#ff6b1a] flex items-center justify-center shadow-lg">
                <span className="text-white text-2xl font-black">{initials}</span>
              </div>
              <div className="text-center">
                <div className="flex items-center gap-1 justify-center">
                  {[1,2,3,4,5].map(i => (
                    <Star key={i} className="w-3 h-3 text-[#ff6b1a] fill-current" />
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">5.0 · 42 reviews</p>
              </div>
            </div>

            <div className="flex-1 grid sm:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Full Name</p>
                  <div className="flex items-center gap-2"><User className="w-4 h-4 text-[#ff6b1a]" /><span className="font-semibold text-foreground">{name}</span></div>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Role</p>
                  <div className="flex items-center gap-2"><Dumbbell className="w-4 h-4 text-[#ff6b1a]" /><span className="font-semibold text-foreground">{user?.roleLabel ?? "Fitness Trainer"}</span></div>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Email</p>
                  <div className="flex items-center gap-2"><Mail className="w-4 h-4 text-[#ff6b1a]" /><span className="text-sm text-foreground">{user?.email}</span></div>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Username</p>
                  <div className="flex items-center gap-2"><User className="w-4 h-4 text-muted-foreground" /><span className="font-mono text-sm text-foreground">Keithhibbs12</span></div>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Facility</p>
                  <div className="flex items-center gap-2"><MapPin className="w-4 h-4 text-muted-foreground" /><span className="text-sm text-foreground">{user?.facility ?? "P2P FitTech AI"}</span></div>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Employee ID</p>
                  <div className="flex items-center gap-2"><Award className="w-4 h-4 text-muted-foreground" /><span className="font-mono text-sm text-foreground">EMP-{user?.id?.replace("emp_", "").toUpperCase()}-2025</span></div>
                </div>
              </div>
            </div>
          </div>

          {/* KPI stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {STATS.map(k => (
              <div key={k.label} className={`rounded-2xl border p-5 ${k.accent ? "bg-[#ff6b1a] border-[#ff6b1a]" : "bg-card border-border"}`}>
                <div className={`mb-3 ${k.accent ? "text-white/80" : "text-muted-foreground"}`}>{k.icon}</div>
                <div className={`text-2xl font-black mb-0.5 ${k.accent ? "text-white" : "text-foreground"}`}>{k.value}</div>
                <div className={`text-xs font-semibold mb-0.5 ${k.accent ? "text-white" : "text-foreground"}`}>{k.label}</div>
                <div className={`text-[11px] ${k.accent ? "text-white/60" : "text-muted-foreground"}`}>{k.sub}</div>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Schedule */}
            <div className="lg:col-span-2 bg-card border border-border rounded-2xl overflow-hidden">
              <div className="p-5 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-[#ff6b1a]" />
                  <span className="font-bold text-sm text-foreground">Today's Schedule</span>
                </div>
                <span className="text-xs text-muted-foreground bg-muted rounded-full px-3 py-1">{SCHEDULE.length} sessions</span>
              </div>
              <div className="divide-y divide-border">
                {SCHEDULE.map((s, i) => (
                  <div key={i} className="p-4 flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-[#ff6b1a]/10 flex items-center justify-center flex-shrink-0">
                      <Clock className="w-4 h-4 text-[#ff6b1a]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-foreground text-sm">{s.client}</p>
                      <p className="text-xs text-muted-foreground">{s.type} · {s.duration}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-bold text-foreground">{s.time}</p>
                      <span className="text-[10px] font-bold text-amber-500 uppercase">{s.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Certs */}
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <div className="p-5 border-b border-border flex items-center gap-2">
                <Award className="w-4 h-4 text-[#ff6b1a]" />
                <span className="font-bold text-sm text-foreground">Certifications</span>
              </div>
              <div className="p-4 space-y-3">
                {CERTS.map((c, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                    <span className="text-sm text-foreground">{c}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Clients */}
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#ff6b1a]" />
                <span className="font-bold text-sm text-foreground">Active Clients</span>
              </div>
              <button className="flex items-center gap-1 text-xs font-bold text-[#ff6b1a] hover:underline">
                View All <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-border">
                  <th className="text-left p-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Client</th>
                  <th className="text-left p-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Program</th>
                  <th className="text-right p-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Sessions</th>
                  <th className="text-right p-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Adherence</th>
                  <th className="text-right p-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Next Session</th>
                </tr></thead>
                <tbody>
                  {CLIENTS.map((c, i) => (
                    <tr key={i} className="border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="p-4 font-semibold text-foreground">{c.name}</td>
                      <td className="p-4 text-muted-foreground">{c.program}</td>
                      <td className="p-4 text-right text-foreground">{c.sessions}</td>
                      <td className="p-4 text-right">
                        <span className={`font-bold ${c.adherence >= 90 ? "text-green-500" : c.adherence >= 80 ? "text-amber-500" : "text-red-500"}`}>{c.adherence}%</span>
                      </td>
                      <td className="p-4 text-right text-muted-foreground text-xs">{c.nextSession}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Post Content tab ── */}
      {activeTab === "post" && (
        <div className="bg-card border border-border rounded-2xl p-6">
          <PostContentTab trainerId={trainerId} categoryId={categoryId} />
        </div>
      )}

      {/* ── My Content tab ── */}
      {activeTab === "content" && (
        <div className="bg-card border border-border rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,107,26,0.15)", border: "1px solid rgba(255,107,26,0.25)" }}>
              <Film className="w-4 h-4" style={{ color: "#ff6b1a" }} />
            </div>
            <div>
              <h3 className="font-black text-base text-foreground">My Content Wall</h3>
              <p className="text-xs text-muted-foreground">All videos you've posted to the platform</p>
            </div>
          </div>
          <MyContentTab trainerId={trainerId} />
        </div>
      )}

    </div>
  );
}
