import { Building2, Users, DollarSign, Activity, Plus, MapPin } from "lucide-react";

const FACILITIES = [
  { name: "Riverside Rehab Center", location: "New York, NY", type: "Rehab Center", patients: 247, staff: 18, license: "$150,000/yr", health: 94, status: "active", enrolled: "Mar 2024" },
  { name: "Summit Medical Gym", location: "Chicago, IL", type: "Gym / Fitness", patients: 183, staff: 12, license: "$150,000/yr", health: 88, status: "active", enrolled: "Jun 2024" },
  { name: "Coastal Care Hospital", location: "Miami, FL", type: "Hospital", patients: 412, staff: 31, license: "$150,000/yr", health: 97, status: "active", enrolled: "Aug 2024" },
  { name: "Northside Nursing Home", location: "Boston, MA", type: "Nursing Home", patients: 89, staff: 9, license: "Trial", health: 72, status: "trial", enrolled: "Jan 2025" },
];

export default function FacilitiesPage() {
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Super Admin · Platform</p>
          <h1 className="text-2xl font-bold text-foreground">Facilities</h1>
        </div>
        <button className="flex items-center gap-2 bg-[#ff6b1a] hover:bg-[#e55e10] text-white font-bold text-sm px-4 py-2.5 rounded-xl transition-colors">
          <Plus className="w-4 h-4" /> Onboard Facility
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Facilities", value: "4", icon: <Building2 className="w-5 h-5" /> },
          { label: "Total Patients", value: "931", icon: <Users className="w-5 h-5" /> },
          { label: "Active Revenue", value: "$450K ARR", icon: <DollarSign className="w-5 h-5" /> },
          { label: "Avg Health Score", value: "88%", icon: <Activity className="w-5 h-5" /> },
        ].map(k => (
          <div key={k.label} className="bg-card border border-border rounded-2xl p-5">
            <div className="text-muted-foreground mb-3">{k.icon}</div>
            <div className="text-2xl font-black text-foreground mb-0.5">{k.value}</div>
            <div className="text-xs text-muted-foreground">{k.label}</div>
          </div>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {FACILITIES.map(f => (
          <div key={f.name} className="bg-card border border-border rounded-2xl p-5 hover:border-[#ff6b1a]/30 transition-all">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#ff6b1a]/10 flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-5 h-5 text-[#ff6b1a]" />
                </div>
                <div>
                  <div className="font-bold text-sm text-foreground">{f.name}</div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="w-3 h-3" />{f.location}
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">{f.type}</div>
                </div>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${
                f.status === "active" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
              }`}>{f.status}</span>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              {[
                { label: "Patients", value: f.patients.toString() },
                { label: "Staff", value: f.staff.toString() },
                { label: "License", value: f.license },
              ].map(s => (
                <div key={s.label} className="bg-secondary/50 rounded-xl p-2.5 text-center">
                  <div className="text-sm font-bold text-foreground">{s.value}</div>
                  <div className="text-[10px] text-muted-foreground">{s.label}</div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between">
              <div className="flex-1 mr-3">
                <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                  <span>Health Score</span><span className="font-bold text-foreground">{f.health}%</span>
                </div>
                <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${f.health}%`, background: f.health >= 90 ? "#22c55e" : f.health >= 75 ? "#f59e0b" : "#ef4444" }} />
                </div>
              </div>
              <button className="text-xs text-[#ff6b1a] font-semibold hover:underline">Manage →</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
