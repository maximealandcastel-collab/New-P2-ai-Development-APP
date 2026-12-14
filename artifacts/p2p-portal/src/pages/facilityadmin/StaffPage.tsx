import { useState, useEffect, useRef } from "react";
import { UserCheck, Users, CalendarCheck, Star, Plus, Camera, X, Trash2, Edit2, CheckCircle } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const API = `${BASE}/api/enterprise`;

interface Trainer {
  id: number; name: string; email?: string; phone?: string; photo_url?: string;
  specialties?: string; bio?: string; rating: string | number; review_count: number;
  is_active: boolean; created_at: string;
}

function StarRating({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <Star key={i} className={`w-3 h-3 ${i <= Math.round(value) ? "text-[#ff6b1a] fill-current" : "text-gray-300 dark:text-gray-600"}`} />
      ))}
      <span className="text-xs font-bold text-foreground ml-1">{Number(value).toFixed(1)}</span>
    </div>
  );
}

export default function StaffPage() {
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editTrainer, setEditTrainer] = useState<Trainer | null>(null);
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [successId, setSuccessId] = useState<number | null>(null);
  const photoRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const [form, setForm] = useState({ name: "", email: "", phone: "", specialties: "", bio: "", rating: "4.8" });

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch(API + "/trainers");
      const d = await r.json();
      setTrainers(d.trainers || []);
    } catch {} finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleAdd = async () => {
    if (!form.name) return;
    const r = await fetch(API + "/trainers", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, rating: parseFloat(form.rating) || 4.8 }),
    });
    if (r.ok) { setAddOpen(false); setForm({ name: "", email: "", phone: "", specialties: "", bio: "", rating: "4.8" }); load(); }
  };

  const handleSave = async () => {
    if (!editTrainer) return;
    await fetch(`${API}/trainers/${editTrainer.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editTrainer.name, email: editTrainer.email, phone: editTrainer.phone, specialties: editTrainer.specialties, bio: editTrainer.bio, rating: parseFloat(String(editTrainer.rating)) }),
    });
    setEditTrainer(null); load();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Remove this trainer?")) return;
    await fetch(`${API}/trainers/${id}`, { method: "DELETE" });
    load();
  };

  const handlePhotoUpload = async (id: number, file: File) => {
    setUploadingId(id);
    const fd = new FormData();
    fd.append("photo", file);
    const r = await fetch(`${API}/trainers/${id}/photo`, { method: "POST", body: fd });
    if (r.ok) {
      setSuccessId(id);
      setTimeout(() => setSuccessId(null), 2000);
      load();
    }
    setUploadingId(null);
  };

  const active = trainers.filter(t => t.is_active);
  const avgRating = active.length ? active.reduce((a, t) => a + Number(t.rating || 0), 0) / active.length : 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Staff Management</p>
          <h1 className="text-2xl font-bold text-foreground">Trainer Profiles</h1>
        </div>
        <button
          onClick={() => setAddOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-[#ff6b1a] text-white rounded-xl font-bold text-sm hover:bg-[#e55a0f] transition-colors"
        >
          <Plus className="w-4 h-4" />Add Trainer
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Total Trainers", value: trainers.length, icon: <Users className="w-5 h-5" /> },
          { label: "Active", value: active.length, icon: <UserCheck className="w-5 h-5" /> },
          { label: "Avg Rating", value: avgRating.toFixed(1) + " ★", icon: <Star className="w-5 h-5" /> },
        ].map(k => (
          <div key={k.label} className="bg-card border border-border rounded-2xl p-5">
            <div className="text-muted-foreground mb-3">{k.icon}</div>
            <div className="text-2xl font-black text-foreground">{k.value}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{k.label}</div>
          </div>
        ))}
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h2 className="font-bold text-sm text-foreground">Trainer Roster</h2>
          <span className="text-xs text-muted-foreground">{active.length} active</span>
        </div>
        {loading ? (
          <div className="p-10 text-center text-muted-foreground text-sm">Loading trainers...</div>
        ) : trainers.length === 0 ? (
          <div className="p-10 text-center">
            <div className="text-muted-foreground text-sm mb-3">No trainers yet.</div>
            <button onClick={() => setAddOpen(true)} className="text-[#ff6b1a] text-sm font-bold hover:underline">Add your first trainer →</button>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {trainers.map(t => (
              <div key={t.id} className="flex items-center gap-4 px-5 py-4 hover:bg-accent/20 transition-colors">
                {/* Photo */}
                <div className="relative flex-shrink-0">
                  {t.photo_url ? (
                    <img src={t.photo_url} alt={t.name} className="w-12 h-12 rounded-full object-cover border-2 border-border" />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[#ff6b1a]/10 flex items-center justify-center border-2 border-border">
                      <span className="text-[#ff6b1a] font-bold text-lg">{t.name.charAt(0)}</span>
                    </div>
                  )}
                  {/* Camera overlay */}
                  <button
                    onClick={() => photoRefs.current[t.id]?.click()}
                    disabled={uploadingId === t.id}
                    className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#ff6b1a] flex items-center justify-center shadow-md hover:scale-110 transition-transform"
                    title="Upload photo"
                  >
                    {uploadingId === t.id ? (
                      <div className="w-3 h-3 border border-white/50 border-t-white rounded-full animate-spin" />
                    ) : successId === t.id ? (
                      <CheckCircle className="w-3 h-3 text-white" />
                    ) : (
                      <Camera className="w-3 h-3 text-white" />
                    )}
                  </button>
                  <input
                    type="file" accept="image/jpeg,image/png" style={{ display: "none" }}
                    ref={el => { photoRefs.current[t.id] = el; }}
                    onChange={e => { const f = e.target.files?.[0]; if (f) handlePhotoUpload(t.id, f); }}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-foreground">{t.name}</span>
                    {!t.is_active && <span className="text-[10px] bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400 px-1.5 py-0.5 rounded">inactive</span>}
                  </div>
                  {t.email && <div className="text-xs text-muted-foreground">{t.email}</div>}
                  {t.specialties && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {t.specialties.split(",").filter(Boolean).map(sp => (
                        <span key={sp} className="text-[10px] bg-secondary text-muted-foreground px-1.5 py-0.5 rounded">{sp.trim()}</span>
                      ))}
                    </div>
                  )}
                  {t.bio && <div className="text-xs text-muted-foreground mt-1 truncate max-w-xs">{t.bio}</div>}
                </div>

                <div className="flex-shrink-0 text-center">
                  <StarRating value={Number(t.rating)} />
                  <div className="text-[10px] text-muted-foreground">{t.review_count} reviews</div>
                </div>

                <div className="flex gap-2 flex-shrink-0">
                  <button
                    onClick={() => setEditTrainer({ ...t })}
                    className="p-2 rounded-lg bg-muted hover:bg-accent transition-colors"
                    title="Edit"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-foreground" />
                  </button>
                  <button
                    onClick={() => handleDelete(t.id)}
                    className="p-2 rounded-lg bg-muted hover:bg-red-100 dark:hover:bg-red-900/20 transition-colors"
                    title="Remove"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-red-500" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ADD TRAINER MODAL */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-lg">Add Trainer</h2>
              <button onClick={() => setAddOpen(false)} className="p-1.5 rounded-full hover:bg-muted"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3">
              {[["name","Full Name *"],["email","Email"],["phone","Phone"],["specialties","Specialties (comma-separated)"]] .map(([k, label]) => (
                <div key={k}>
                  <label className="block text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1">{label}</label>
                  <input
                    value={(form as any)[k]} onChange={e => setForm(p => ({ ...p, [k]: e.target.value }))}
                    className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30"
                    placeholder={k === "specialties" ? "e.g. Strength, HIIT, Yoga" : ""}
                  />
                </div>
              ))}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1">Bio</label>
                <textarea
                  value={form.bio} onChange={e => setForm(p => ({ ...p, bio: e.target.value }))} rows={3}
                  className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1">Initial Rating (0–5)</label>
                <input
                  type="number" min="0" max="5" step="0.1" value={form.rating}
                  onChange={e => setForm(p => ({ ...p, rating: e.target.value }))}
                  className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30"
                />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setAddOpen(false)} className="flex-1 py-2.5 bg-muted text-foreground rounded-xl font-bold text-sm hover:bg-accent transition-colors">Cancel</button>
              <button onClick={handleAdd} disabled={!form.name} className="flex-1 py-2.5 bg-[#ff6b1a] text-white rounded-xl font-bold text-sm hover:bg-[#e55a0f] transition-colors disabled:opacity-40">Add Trainer</button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT TRAINER MODAL */}
      {editTrainer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-lg">Edit Trainer</h2>
              <button onClick={() => setEditTrainer(null)} className="p-1.5 rounded-full hover:bg-muted"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3">
              {([["name","Full Name"],["email","Email"],["phone","Phone"],["specialties","Specialties"]] as [keyof Trainer, string][]).map(([k, label]) => (
                <div key={k}>
                  <label className="block text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1">{label}</label>
                  <input
                    value={String(editTrainer[k] || "")}
                    onChange={e => setEditTrainer(p => p ? { ...p, [k]: e.target.value } : null)}
                    className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30"
                  />
                </div>
              ))}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1">Bio</label>
                <textarea
                  value={editTrainer.bio || ""} onChange={e => setEditTrainer(p => p ? { ...p, bio: e.target.value } : null)} rows={3}
                  className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30 resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1">Rating</label>
                <input
                  type="number" min="0" max="5" step="0.1"
                  value={String(editTrainer.rating || "")}
                  onChange={e => setEditTrainer(p => p ? { ...p, rating: e.target.value } : null)}
                  className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b1a]/30"
                />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setEditTrainer(null)} className="flex-1 py-2.5 bg-muted text-foreground rounded-xl font-bold text-sm hover:bg-accent transition-colors">Cancel</button>
              <button onClick={handleSave} className="flex-1 py-2.5 bg-[#ff6b1a] text-white rounded-xl font-bold text-sm hover:bg-[#e55a0f] transition-colors">Save Changes</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
