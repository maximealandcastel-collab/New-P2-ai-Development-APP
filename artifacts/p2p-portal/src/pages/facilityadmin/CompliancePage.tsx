import { Shield, TrendingUp, TrendingDown, AlertCircle, CheckCircle2, FileText, DollarSign, BarChart3 } from "lucide-react";

const CMS_METRICS = [
  { label: "60% Rule Compliance", value: "94%", target: "≥60% qualifying conditions", status: "pass", trend: "+2%", desc: "Patients with qualifying conditions exceeding minimum threshold" },
  { label: "3-Hour Rule Adherence", value: "91%", target: "≥3 hrs therapy/day", status: "pass", trend: "+1%", desc: "Patients receiving minimum 3 hours of combined therapy per day" },
  { label: "FIM Score Avg (Admission)", value: "48.2", target: "Baseline documented", status: "pass", trend: "+1.4", desc: "Functional Independence Measure at admission — used for case-mix groups" },
  { label: "FIM Score Avg (Discharge)", value: "72.8", target: "Improvement tracked", status: "pass", trend: "+5.1", desc: "FIM at discharge — demonstrates rehabilitation effectiveness" },
  { label: "Length of Stay (Avg)", value: "14.2 days", target: "CMG benchmark: 13.8", status: "watch", trend: "+0.4 days", desc: "Average inpatient stay — above CMG benchmark, monitor closely" },
  { label: "Denial Rate", value: "3.1%", target: "<5% target", status: "pass", trend: "-0.8%", desc: "Insurance denial rate for rehab admissions and services" },
];

const PREADMISSION = [
  { id: "PA-2841", patient: "Carlos R.", insurer: "Medicare Part A", condition: "Obesity/Weight Loss", submitted: "Mar 20", status: "approved", days: 2 },
  { id: "PA-2842", patient: "Helen M.", insurer: "Medicaid", condition: "Stroke Rehab", submitted: "Mar 22", status: "pending", days: 4 },
  { id: "PA-2843", patient: "Frank D.", insurer: "Blue Shield", condition: "Post-op Hip", submitted: "Mar 23", status: "approved", days: 1 },
  { id: "PA-2844", patient: "Alice T.", insurer: "UnitedHealth", condition: "Cardiac Recovery", submitted: "Mar 24", status: "denied", days: 3 },
  { id: "PA-2845", patient: "George P.", insurer: "Medicare Part A", condition: "Parkinson's", submitted: "Mar 24", status: "pending", days: 1 },
];

const PAC_SCORING = [
  { group: "CMG 0102 — Orthopedic", patients: 58, avgWeight: 1.34, reimbursement: "$14,280/case", variance: "+$420" },
  { group: "CMG 0301 — Neurological", patients: 22, avgWeight: 1.72, reimbursement: "$18,640/case", variance: "+$1,100" },
  { group: "CMG 0501 — Cardiac", patients: 34, avgWeight: 1.18, reimbursement: "$12,740/case", variance: "-$180" },
  { group: "CMG 0901 — Debility", patients: 45, avgWeight: 0.98, reimbursement: "$10,580/case", variance: "+$210" },
];

export default function CompliancePage() {
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Compliance & Profitability</p>
        <h1 className="text-2xl font-bold text-foreground">CMS Compliance Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">Real-time tracking of CMS regulatory metrics, preadmission workflows, and PAC payment scoring.</p>
      </div>

      {/* Compliance alert */}
      <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/40 rounded-xl px-4 py-3 flex items-start gap-3">
        <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-bold text-amber-800 dark:text-amber-300">Action Required: Length of Stay Above CMG Benchmark</p>
          <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">Avg LOS is 14.2 days vs CMG benchmark of 13.8. Review discharge planning protocols for CMG 0102 (orthopedic) cases. 3 cases flagged for care conference review.</p>
        </div>
      </div>

      {/* CMS Metrics */}
      <div>
        <h2 className="font-bold text-sm text-foreground mb-3 flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#ff6b1a]" /> CMS Regulatory Indicators
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CMS_METRICS.map(m => (
            <div key={m.label} className={`bg-card border rounded-2xl p-5 ${m.status === "pass" ? "border-border" : m.status === "watch" ? "border-amber-300 dark:border-amber-700/60" : "border-red-300 dark:border-red-700/60"}`}>
              <div className="flex items-start justify-between mb-2">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${m.status === "pass" ? "bg-green-100 dark:bg-green-900/30" : m.status === "watch" ? "bg-amber-100 dark:bg-amber-900/30" : "bg-red-100 dark:bg-red-900/30"}`}>
                  {m.status === "pass" ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <AlertCircle className={`w-4 h-4 ${m.status === "watch" ? "text-amber-600" : "text-red-600"}`} />}
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  m.status === "pass" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" :
                  m.status === "watch" ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" :
                  "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                }`}>{m.status === "pass" ? "COMPLIANT" : m.status === "watch" ? "MONITOR" : "ACTION"}</span>
              </div>
              <div className="text-2xl font-black text-foreground mb-0.5">{m.value}</div>
              <div className="text-xs font-semibold text-foreground mb-0.5">{m.label}</div>
              <div className="text-[10px] text-muted-foreground mb-2">Target: {m.target}</div>
              <div className="text-[11px] text-muted-foreground leading-relaxed border-t border-border pt-2">{m.desc}</div>
              <div className={`flex items-center gap-1 mt-2 text-xs font-semibold ${m.trend.startsWith("+") ? (m.label.includes("Stay") ? "text-amber-600" : "text-green-600") : "text-green-600"}`}>
                {m.trend.startsWith("-") ? <TrendingDown className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
                {m.trend} vs last period
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Preadmission Queue */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
            <FileText className="w-4 h-4 text-[#ff6b1a]" />
            <h2 className="font-bold text-sm text-foreground">Preadmission Authorization Queue</h2>
            <span className="ml-auto text-[10px] bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 font-bold px-2 py-0.5 rounded-full">2 Pending</span>
          </div>
          <div className="divide-y divide-border">
            {PREADMISSION.map(p => (
              <div key={p.id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-accent/20 transition-colors">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-foreground">{p.patient}</span>
                    <span className="text-[10px] text-muted-foreground font-mono">{p.id}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">{p.condition} · {p.insurer}</div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="text-[10px] text-muted-foreground">Submitted {p.submitted}</div>
                  <div className="text-[10px] text-muted-foreground">{p.days}d in queue</div>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${
                  p.status === "approved" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" :
                  p.status === "denied" ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" :
                  "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                }`}>{p.status}</span>
              </div>
            ))}
          </div>
        </div>

        {/* PAC Payment Scoring */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
            <DollarSign className="w-4 h-4 text-[#ff6b1a]" />
            <h2 className="font-bold text-sm text-foreground">PAC Payment Scoring (CMG)</h2>
          </div>
          <div className="divide-y divide-border">
            {PAC_SCORING.map(g => (
              <div key={g.group} className="px-5 py-4 hover:bg-accent/20 transition-colors">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <div className="font-semibold text-xs text-foreground">{g.group}</div>
                    <div className="text-[10px] text-muted-foreground">{g.patients} patients · CMG weight: {g.avgWeight}</div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="text-sm font-bold text-foreground">{g.reimbursement}</div>
                    <div className={`text-[11px] font-semibold ${g.variance.startsWith("+") ? "text-green-600" : "text-red-500"}`}>{g.variance} vs target</div>
                  </div>
                </div>
                <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                  <div className="h-full bg-[#ff6b1a] rounded-full" style={{ width: `${(g.avgWeight / 2) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Reimbursement summary */}
      <div className="bg-card border border-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-sm text-foreground flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#ff6b1a]" /> Monthly Reimbursement vs. Target
          </h2>
          <span className="text-sm font-black text-green-600">+$18,400 YTD surplus</span>
        </div>
        <div className="flex items-end gap-3 h-28">
          {[
            { m: "Aug", actual: 142, target: 140 },
            { m: "Sep", actual: 138, target: 140 },
            { m: "Oct", actual: 151, target: 143 },
            { m: "Nov", actual: 147, target: 143 },
            { m: "Dec", actual: 155, target: 145 },
            { m: "Jan", actual: 163, target: 148 },
          ].map(b => (
            <div key={b.m} className="flex-1 flex flex-col items-center gap-1">
              <span className={`text-[10px] font-bold ${b.actual >= b.target ? "text-green-600" : "text-red-500"}`}>${b.actual}K</span>
              <div className="w-full flex gap-0.5 items-end">
                <div className="flex-1 bg-[#ff6b1a] rounded-t-sm" style={{ height: `${(b.actual / 163) * 80}px` }} />
                <div className="flex-1 bg-border rounded-t-sm" style={{ height: `${(b.target / 163) * 80}px` }} />
              </div>
              <span className="text-[9px] text-muted-foreground">{b.m}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-4 mt-3">
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-[#ff6b1a]" /><span className="text-[11px] text-muted-foreground">Actual</span></div>
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-border" /><span className="text-[11px] text-muted-foreground">Target</span></div>
        </div>
      </div>
    </div>
  );
}
