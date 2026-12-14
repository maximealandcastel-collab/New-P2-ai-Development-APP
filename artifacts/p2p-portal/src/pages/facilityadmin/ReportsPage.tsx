import { BarChart3, TrendingUp, TrendingDown, FileText } from "lucide-react";

const OUTCOMES = [
  { condition: "Post-op Knee Rehab", patients: 58, completion: 91, avgPainReduction: "6.2 pts", avgMobility: "+48%", readmission: "2%", roi: "$94K saved" },
  { condition: "Cardiac Recovery", patients: 34, completion: 79, avgPainReduction: "N/A", avgMobility: "+31%", readmission: "4%", roi: "$68K saved" },
  { condition: "Stroke Rehab", patients: 22, completion: 68, avgPainReduction: "3.1 pts", avgMobility: "+22%", readmission: "6%", roi: "$41K saved" },
  { condition: "Diabetes Management", patients: 71, completion: 85, avgPainReduction: "N/A", avgMobility: "+18%", readmission: "3%", roi: "$112K saved" },
  { condition: "Obesity / Weight Loss", patients: 62, completion: 72, avgPainReduction: "2.8 pts", avgMobility: "+27%", readmission: "1%", roi: "$78K saved" },
];

export default function ReportsPage() {
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Facility Reports</p>
          <h1 className="text-2xl font-bold text-foreground">Outcomes & Analytics</h1>
        </div>
        <button className="flex items-center gap-2 border border-border bg-card hover:bg-accent/50 text-foreground font-semibold text-sm px-4 py-2.5 rounded-xl transition-colors">
          <FileText className="w-4 h-4" /> Export PDF
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Cost Savings", value: "$393K", sub: "vs. no-program baseline", positive: true },
          { label: "Avg Completion Rate", value: "79%", sub: "Across all conditions", positive: true },
          { label: "Readmission Rate", value: "3.2%", sub: "Industry avg: 14%", positive: true },
          { label: "Patient Satisfaction", value: "4.7/5", sub: "Based on 214 surveys", positive: true },
        ].map(k => (
          <div key={k.label} className="bg-card border border-border rounded-2xl p-5">
            <div className="flex items-center gap-1 mb-1">
              {k.positive ? <TrendingUp className="w-4 h-4 text-green-500" /> : <TrendingDown className="w-4 h-4 text-red-500" />}
            </div>
            <div className="text-2xl font-black text-foreground mb-0.5">{k.value}</div>
            <div className="text-xs font-semibold text-foreground">{k.label}</div>
            <div className="text-[11px] text-muted-foreground mt-0.5">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Outcomes table */}
      <div className="bg-card border border-border rounded-2xl overflow-x-auto">
        <div className="px-5 py-4 border-b border-border flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#ff6b1a]" />
          <h2 className="font-bold text-sm text-foreground">Outcomes by Condition</h2>
        </div>
        <table className="w-full">
          <thead>
            <tr className="bg-secondary/30 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              <th className="text-left px-5 py-3">Condition</th>
              <th className="text-center px-4 py-3">Patients</th>
              <th className="text-center px-4 py-3">Completion</th>
              <th className="text-center px-4 py-3">Pain Reduction</th>
              <th className="text-center px-4 py-3">Mobility Gain</th>
              <th className="text-center px-4 py-3">Readmission</th>
              <th className="text-right px-5 py-3">Est. ROI</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {OUTCOMES.map(o => (
              <tr key={o.condition} className="hover:bg-accent/20 transition-colors">
                <td className="px-5 py-4 text-sm font-semibold text-foreground">{o.condition}</td>
                <td className="px-4 py-4 text-center text-sm text-muted-foreground">{o.patients}</td>
                <td className="px-4 py-4 text-center">
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-16 h-1.5 bg-secondary rounded-full overflow-hidden">
                      <div className="h-full bg-[#ff6b1a] rounded-full" style={{ width: `${o.completion}%` }} />
                    </div>
                    <span className="text-xs font-bold text-foreground">{o.completion}%</span>
                  </div>
                </td>
                <td className="px-4 py-4 text-center text-sm text-muted-foreground">{o.avgPainReduction}</td>
                <td className="px-4 py-4 text-center text-sm font-semibold text-green-600">{o.avgMobility}</td>
                <td className="px-4 py-4 text-center text-sm text-muted-foreground">{o.readmission}</td>
                <td className="px-5 py-4 text-right text-sm font-bold text-[#ff6b1a]">{o.roi}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-card border border-border rounded-2xl p-5">
        <h2 className="font-bold text-sm text-foreground mb-4">Monthly Adherence Trend</h2>
        <div className="flex items-end gap-2 h-24">
          {[
            { m: "Aug", val: 71 }, { m: "Sep", val: 74 }, { m: "Oct", val: 78 },
            { m: "Nov", val: 76 }, { m: "Dec", val: 80 }, { m: "Jan", val: 84 },
          ].map(b => (
            <div key={b.m} className="flex-1 flex flex-col items-center gap-1">
              <span className="text-[10px] font-bold text-[#ff6b1a]">{b.val}%</span>
              <div className="w-full rounded-t-lg bg-[#ff6b1a]/15" style={{ height: `${(b.val / 100) * 80}px` }}>
                <div className="w-full h-1/2 bg-[#ff6b1a] rounded-t-lg" />
              </div>
              <span className="text-[9px] text-muted-foreground">{b.m}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
