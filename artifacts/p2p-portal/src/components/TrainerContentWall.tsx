import { useState, useEffect, useRef, useCallback } from "react";
import {
  Search, Play, Eye, Calendar, Film, X, RefreshCw,
  Video, AlertCircle, ChevronLeft, ChevronRight,
} from "lucide-react";
import { requireApiAuth } from "@/lib/apiAuth";
import { P2P_API_BASE } from "@/lib/p2pApi";

const APP_API = P2P_API_BASE;
const PAGE_SIZE = 24;

interface TrainerRef {
  _id: string;
  name: string;
  profileImage?: string;
}

interface ContentItem {
  _id: string;
  title: string;
  videoUrl: string;
  thumbnailUrl?: string;
  viewCount: number;
  isPublished: boolean;
  audience: string;
  difficulty?: string;
  createdAt: string;
  trainerId: TrainerRef | null;
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function initials(name: string) {
  const parts = name.trim().split(" ");
  return parts.length >= 2
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

const AVATAR_COLORS = [
  "#ff6b1a", "#06b6d4", "#a78bfa", "#22c55e",
  "#f59e0b", "#ec4899", "#3b82f6", "#14b8a6",
];

// ── Video Modal ───────────────────────────────────────────────────────────────
function VideoModal({ item, onClose }: { item: ContentItem; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trainerName = item.trainerId?.name ?? "Unknown Trainer";
  const avatarColor = AVATAR_COLORS[trainerName.charCodeAt(0) % AVATAR_COLORS.length];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.88)", backdropFilter: "blur(8px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="relative w-full max-w-3xl rounded-2xl overflow-hidden flex flex-col"
        style={{ background: "#0f1117", border: "1px solid rgba(255,255,255,0.10)", maxHeight: "90vh" }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-white font-black text-xs"
            style={{ background: avatarColor }}
          >
            {initials(trainerName)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-black text-white truncate">{item.title}</div>
            <div className="text-[11px] font-semibold" style={{ color: "rgba(255,255,255,0.4)" }}>
              {trainerName} · {timeAgo(item.createdAt)}
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors"
            style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.5)" }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Video */}
        <div className="relative bg-black" style={{ aspectRatio: "16/9" }}>
          <video
            ref={videoRef}
            src={item.videoUrl}
            controls
            autoPlay
            playsInline
            className="w-full h-full object-contain"
            style={{ maxHeight: "55vh" }}
          />
        </div>

        {/* Stats footer */}
        <div className="flex items-center gap-6 px-5 py-4 flex-wrap" style={{ borderTop: "1px solid rgba(255,255,255,0.07)" }}>
          <div className="flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" style={{ color: "#ff6b1a" }} />
            <span className="text-xs font-black text-white">{item.viewCount.toLocaleString()}</span>
            <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.35)" }}>views</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" style={{ color: "#06b6d4" }} />
            <span className="text-xs font-semibold" style={{ color: "rgba(255,255,255,0.5)" }}>
              {new Date(item.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
            </span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span
              className="text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-full"
              style={item.isPublished
                ? { background: "rgba(34,197,94,0.12)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.3)" }
                : { background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.3)", border: "1px solid rgba(255,255,255,0.1)" }
              }
            >
              {item.isPublished ? "Published" : "Draft"}
            </span>
            {item.audience && (
              <span
                className="text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-full"
                style={{ background: "rgba(255,107,26,0.12)", color: "#ff6b1a", border: "1px solid rgba(255,107,26,0.25)" }}
              >
                {item.audience}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Content Card ──────────────────────────────────────────────────────────────
function ContentCard({ item, onClick }: { item: ContentItem; onClick: () => void }) {
  const [thumbError, setThumbError] = useState(false);
  const [hovered, setHovered] = useState(false);
  const trainerName = item.trainerId?.name ?? "Unknown Trainer";
  const avatarColor = AVATAR_COLORS[trainerName.charCodeAt(0) % AVATAR_COLORS.length];
  const hasThumbnail = item.thumbnailUrl && !thumbError;

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="rounded-xl overflow-hidden cursor-pointer transition-all"
      style={{
        background: "#111827",
        border: hovered ? "1px solid rgba(255,107,26,0.45)" : "1px solid rgba(255,255,255,0.07)",
        transform: hovered ? "translateY(-2px)" : "translateY(0)",
        boxShadow: hovered ? "0 8px 32px rgba(0,0,0,0.4)" : "0 2px 8px rgba(0,0,0,0.2)",
        transition: "all 0.18s ease",
      }}
    >
      {/* Thumbnail */}
      <div className="relative overflow-hidden" style={{ aspectRatio: "16/9", background: "#0a0f1a" }}>
        {hasThumbnail ? (
          <img
            src={item.thumbnailUrl}
            alt={item.title}
            className="w-full h-full object-cover transition-transform duration-300"
            style={{ transform: hovered ? "scale(1.04)" : "scale(1)" }}
            onError={() => setThumbError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Video className="w-8 h-8" style={{ color: "rgba(255,255,255,0.1)" }} />
          </div>
        )}

        {/* Play overlay on hover */}
        <div
          className="absolute inset-0 flex items-center justify-center transition-opacity duration-200"
          style={{ background: "rgba(0,0,0,0.45)", opacity: hovered ? 1 : 0 }}
        >
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center"
            style={{ background: "rgba(255,107,26,0.9)", boxShadow: "0 4px 20px rgba(255,107,26,0.5)" }}
          >
            <Play className="w-5 h-5 text-white ml-0.5" fill="white" />
          </div>
        </div>

        {/* Published badge */}
        <div className="absolute top-2 right-2">
          <span
            className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-full"
            style={item.isPublished
              ? { background: "rgba(34,197,94,0.85)", color: "#fff" }
              : { background: "rgba(0,0,0,0.65)", color: "rgba(255,255,255,0.45)", border: "1px solid rgba(255,255,255,0.15)" }
            }
          >
            {item.isPublished ? "Live" : "Draft"}
          </span>
        </div>

        {/* View count */}
        <div className="absolute bottom-2 left-2 flex items-center gap-1">
          <Eye className="w-3 h-3 text-white/70" />
          <span className="text-[10px] font-bold text-white/70">{item.viewCount.toLocaleString()}</span>
        </div>
      </div>

      {/* Card body */}
      <div className="p-3">
        <p className="text-xs font-black text-white leading-snug line-clamp-2 mb-2">{item.title}</p>
        <div className="flex items-center gap-2">
          <div
            className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 text-white font-black"
            style={{ background: avatarColor, fontSize: "7px" }}
          >
            {initials(trainerName)}
          </div>
          <span className="text-[10px] font-semibold truncate flex-1" style={{ color: "rgba(255,255,255,0.45)" }}>
            {trainerName}
          </span>
          <span className="text-[9px] flex-shrink-0" style={{ color: "rgba(255,255,255,0.25)" }}>
            {timeAgo(item.createdAt)}
          </span>
        </div>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function TrainerContentWall() {
  const [items, setItems]       = useState<ContentItem[]>([]);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [search, setSearch]     = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");
  const [modal, setModal]       = useState<ContentItem | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pageCount = Math.ceil(total / PAGE_SIZE);

  const fetchContent = useCallback(async (p: number, q: string) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(p),
        limit: String(PAGE_SIZE),
        ...(q ? { search: q } : {}),
      });
      const res = await fetch(`${APP_API}/content/admin-all?${params}`, {
        headers: requireApiAuth(),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load content");
      setItems(json.data?.content ?? []);
      setTotal(json.data?.total ?? 0);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounce search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [search]);

  useEffect(() => {
    fetchContent(page, debouncedSearch);
  }, [page, debouncedSearch, fetchContent]);

  return (
    <div className="space-y-5">
      {/* Controls row */}
      <div className="flex items-center gap-3 flex-wrap">
        <div
          className="flex items-center gap-2 flex-1 min-w-[200px] rounded-xl px-3 py-2.5"
          style={{ background: "#111827", border: "1px solid rgba(255,255,255,0.08)" }}
        >
          <Search className="w-4 h-4 flex-shrink-0" style={{ color: "rgba(255,255,255,0.3)" }} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by title or trainer…"
            className="flex-1 bg-transparent outline-none text-sm text-white placeholder:text-white/25"
          />
          {search && (
            <button onClick={() => setSearch("")} className="flex-shrink-0">
              <X className="w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.3)" }} />
            </button>
          )}
        </div>

        <button
          onClick={() => fetchContent(page, debouncedSearch)}
          className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex-shrink-0"
          style={{ background: "rgba(255,107,26,0.12)", border: "1px solid rgba(255,107,26,0.25)", color: "#ff6b1a" }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>

        <div
          className="px-3 py-2.5 rounded-xl text-xs font-black flex-shrink-0"
          style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)" }}
        >
          {total.toLocaleString()} video{total !== 1 ? "s" : ""}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div
          className="flex items-center gap-3 rounded-xl px-4 py-3"
          style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-400" />
          <span className="text-xs font-semibold text-red-400">{error}</span>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && items.length === 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-xl overflow-hidden animate-pulse" style={{ background: "#111827", border: "1px solid rgba(255,255,255,0.06)" }}>
              <div className="bg-white/5" style={{ aspectRatio: "16/9" }} />
              <div className="p-3 space-y-2">
                <div className="h-3 bg-white/5 rounded-md w-4/5" />
                <div className="h-3 bg-white/5 rounded-md w-3/5" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && items.length === 0 && !error && (
        <div
          className="flex flex-col items-center justify-center py-20 rounded-2xl text-center"
          style={{ background: "#111827", border: "1px dashed rgba(255,255,255,0.08)" }}
        >
          <Film className="w-10 h-10 mb-3" style={{ color: "rgba(255,255,255,0.12)" }} />
          <p className="text-sm font-black text-white/30">
            {debouncedSearch ? "No videos match your search" : "No trainer content posted yet"}
          </p>
          {debouncedSearch && (
            <button onClick={() => setSearch("")} className="mt-3 text-xs font-bold" style={{ color: "#ff6b1a" }}>
              Clear search
            </button>
          )}
        </div>
      )}

      {/* Grid */}
      {items.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map(item => (
            <ContentCard key={item._id} item={item} onClick={() => setModal(item)} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {pageCount > 1 && (
        <div className="flex items-center justify-between gap-2 pt-2">
          <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>
            {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total.toLocaleString()}
          </p>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="flex items-center gap-1 px-3 h-8 rounded-lg text-xs font-bold transition-colors disabled:opacity-30"
              style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.5)", border: "1px solid rgba(255,255,255,0.08)" }}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Prev
            </button>
            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(5, pageCount) }, (_, i) => {
                let pg: number;
                if (pageCount <= 5) pg = i + 1;
                else if (page <= 3) pg = i + 1;
                else if (page >= pageCount - 2) pg = pageCount - 4 + i;
                else pg = page - 2 + i;
                return (
                  <button
                    key={pg}
                    onClick={() => setPage(pg)}
                    className="w-8 h-8 rounded-lg text-xs font-black transition-all"
                    style={page === pg
                      ? { background: "#ff6b1a", color: "#fff", border: "1px solid #ff6b1a" }
                      : { background: "transparent", color: "rgba(255,255,255,0.35)", border: "1px solid rgba(255,255,255,0.08)" }
                    }
                  >
                    {pg}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setPage(p => Math.min(pageCount, p + 1))}
              disabled={page === pageCount}
              className="flex items-center gap-1 px-3 h-8 rounded-lg text-xs font-bold transition-colors disabled:opacity-30"
              style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.5)", border: "1px solid rgba(255,255,255,0.08)" }}
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Video Modal */}
      {modal && <VideoModal item={modal} onClose={() => setModal(null)} />}
    </div>
  );
}
