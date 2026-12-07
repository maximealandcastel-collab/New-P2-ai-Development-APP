import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, TrendingUp, ChevronRight, Activity, Flame, Zap, Droplets, Target, User, BarChart3, ListChecks, ArrowUpRight } from 'lucide-react';

export function PhoneMockup({ children, className = "" }: { children: React.ReactNode, className?: string }) {
  return (
    <div className={`relative mx-auto border-[#0E0E1A] border-[14px] rounded-[3rem] h-[650px] w-[310px] bg-[#0A0A10] shadow-[0_0_40px_rgba(255,107,0,0.15)] overflow-hidden ${className}`}>
      {/* Dynamic Island / Notch */}
      <div className="absolute top-2 inset-x-0 h-7 bg-[#0E0E1A] rounded-full w-28 mx-auto z-20 flex items-center justify-between px-3">
        <div className="w-2 h-2 rounded-full bg-white/10"></div>
        <div className="w-2 h-2 rounded-full bg-white/10"></div>
      </div>
      
      {/* Screen Content */}
      <div className="w-full h-full relative z-10 overflow-hidden bg-[#0A0A10] text-white">
        {children}
      </div>
      
      {/* Home Indicator */}
      <div className="absolute bottom-2 inset-x-0 h-1.5 bg-white/20 rounded-full w-32 mx-auto z-20"></div>
    </div>
  );
}

export function MockupAppUI({ activeTab }: { activeTab: number }) {
  return (
    <div className="flex flex-col h-full w-full pt-12 px-5 pb-8 relative">
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
          transition={{ duration: 0.2 }}
          className="flex-1 flex flex-col h-full"
        >
          {activeTab === 0 && (
            <div className="flex flex-col gap-4 h-full">
              <div className="flex justify-between items-center mb-2">
                <div>
                  <h3 className="text-white font-bold text-xl">Hypertrophy</h3>
                  <p className="text-white/50 text-sm">Week 3 • Day 2</p>
                </div>
                <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-primary to-[#FF6B00] p-[2px]">
                  <div className="h-full w-full bg-[#0A0A10] rounded-full flex items-center justify-center">
                    <User className="w-5 h-5 text-white" />
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-r from-primary/20 to-[#FF6B00]/20 border border-white/10 rounded-2xl p-5 mb-2 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/30 blur-2xl rounded-full -mr-10 -mt-10"></div>
                <div className="relative z-10">
                  <div className="flex items-center gap-2 mb-2">
                    <Flame className="w-4 h-4 text-[#FF6B00]" />
                    <span className="text-xs font-bold text-[#FF6B00] uppercase tracking-wider">Warmup Ready</span>
                  </div>
                  <h4 className="text-lg font-bold text-white mb-1">Upper Body Power</h4>
                  <p className="text-white/60 text-sm mb-4">45 mins • 6 exercises</p>
                  <button className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors">
                    <Play className="w-4 h-4 fill-current" /> Start Session
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-hidden flex flex-col gap-3">
                <div className="flex justify-between items-center">
                  <h4 className="font-semibold text-white text-sm">Movement Prep</h4>
                  <span className="text-xs text-white/40">3 blocks</span>
                </div>
                
                {[
                  { icon: Activity, title: "Band Pull-Aparts", sets: "3 sets x 15 reps", color: "text-blue-400", bg: "bg-blue-400/10" },
                  { icon: Target, title: "DB Bench Press", sets: "4 sets x 8-10 reps", color: "text-primary", bg: "bg-primary/10" },
                  { icon: Zap, title: "Incline Flys", sets: "3 sets x 12 reps", color: "text-[#FF6B00]", bg: "bg-[#FF6B00]/10" }
                ].map((item, i) => (
                  <div key={i} className="glass-card rounded-xl p-3 flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-xl ${item.bg} flex items-center justify-center shrink-0`}>
                      <item.icon className={`w-5 h-5 ${item.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h5 className="font-semibold text-sm text-white truncate">{item.title}</h5>
                      <p className="text-xs text-white/50">{item.sets}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-white/20 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 1 && (
            <div className="flex flex-col gap-4 h-full">
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-white font-bold text-xl">Clients</h3>
                <button className="h-8 w-8 rounded-full bg-white/10 flex items-center justify-center text-white">
                  <ListChecks className="w-4 h-4" />
                </button>
              </div>

              <div className="flex gap-2 mb-2 overflow-x-auto pb-1 scrollbar-hide">
                {['All Active', 'Needs Review', 'Completed'].map((t, i) => (
                  <button key={i} className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap ${i === 0 ? 'bg-primary text-white' : 'bg-white/5 text-white/60'}`}>
                    {t}
                  </button>
                ))}
              </div>

              <div className="flex-1 flex flex-col gap-3">
                {[
                  { name: "Sarah Jenkins", prog: "Post-Op Knee", status: "Active", avatar: "bg-gradient-to-br from-pink-500 to-rose-500", dot: "bg-green-500" },
                  { name: "Mike Chen", prog: "Strength Phase", status: "Review", avatar: "bg-gradient-to-br from-blue-500 to-cyan-500", dot: "bg-amber-500" },
                  { name: "Alex Rivera", prog: "Mobility", status: "Active", avatar: "bg-gradient-to-br from-purple-500 to-indigo-500", dot: "bg-green-500" },
                  { name: "Emma Wilson", prog: "Hypertrophy", status: "Missed", avatar: "bg-gradient-to-br from-emerald-500 to-teal-500", dot: "bg-red-500" }
                ].map((client, i) => (
                  <div key={i} className="glass-card rounded-xl p-3 flex items-center gap-3">
                    <div className="relative shrink-0">
                      <div className={`w-10 h-10 rounded-full ${client.avatar} flex items-center justify-center text-white font-bold text-base`}>
                        {client.name.charAt(0)}
                      </div>
                      <div className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[#0A0A10] ${client.dot}`}></div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h5 className="font-semibold text-sm text-white truncate">{client.name}</h5>
                      <p className="text-xs text-white/50 truncate">{client.prog}</p>
                    </div>
                    <div className={`px-2 py-1 rounded-md text-[10px] font-bold ${
                      client.status === 'Active' ? 'bg-green-500/10 text-green-400' :
                      client.status === 'Review' ? 'bg-amber-500/10 text-amber-400' :
                      'bg-red-500/10 text-red-400'
                    }`}>
                      {client.status}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 2 && (
            <div className="flex flex-col gap-4 h-full">
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-white font-bold text-xl">Analytics</h3>
                <span className="text-white/50 text-sm">This Week</span>
              </div>

              <div className="glass-card rounded-2xl p-6 flex flex-col items-center justify-center relative overflow-hidden mb-2">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-primary/20 blur-2xl rounded-full"></div>
                <div className="relative w-36 h-36">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle cx="72" cy="72" r="60" stroke="currentColor" strokeWidth="12" fill="transparent" className="text-white/5" />
                    <circle cx="72" cy="72" r="60" stroke="currentColor" strokeWidth="12" fill="transparent" strokeDasharray="377" strokeDashoffset="40" className="text-primary drop-shadow-[0_0_8px_rgba(123,63,228,0.8)]" strokeLinecap="round" />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-bold text-white tracking-tighter">92<span className="text-xl">%</span></span>
                    <span className="text-[10px] text-white/50 uppercase font-bold tracking-widest">Compliance</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-2">
                <div className="glass-card rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-6 h-6 rounded-full bg-green-500/20 flex items-center justify-center">
                      <TrendingUp className="w-3 h-3 text-green-400" />
                    </div>
                    <span className="text-xs font-semibold text-white/60">Volume</span>
                  </div>
                  <div className="text-xl font-bold text-white">24.5k <span className="text-xs font-normal text-white/40">lbs</span></div>
                </div>
                <div className="glass-card rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-6 h-6 rounded-full bg-[#FF6B00]/20 flex items-center justify-center">
                      <Flame className="w-3 h-3 text-[#FF6B00]" />
                    </div>
                    <span className="text-xs font-semibold text-white/60">Streak</span>
                  </div>
                  <div className="text-xl font-bold text-white">12 <span className="text-xs font-normal text-white/40">days</span></div>
                </div>
              </div>

              <div className="glass-card rounded-xl p-4 flex-1 flex flex-col">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-xs font-semibold text-white/60">Workload Trend</span>
                  <BarChart3 className="w-4 h-4 text-white/40" />
                </div>
                <div className="flex-1 flex items-end justify-between gap-2 px-1 pb-1">
                  {[40, 60, 45, 80, 50, 90, 70].map((h, i) => (
                    <div key={i} className="w-full bg-white/5 rounded-t-sm relative group h-full flex items-end">
                      <div className="w-full bg-primary rounded-t-sm" style={{ height: `${h}%` }}></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 3 && (
            <div className="flex flex-col gap-4 h-full">
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-white font-bold text-xl">AI Insights</h3>
                <div className="px-3 py-1 rounded-full bg-primary/20 text-primary text-xs font-bold border border-primary/30 flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></div> Active
                </div>
              </div>

              <div className="bg-gradient-to-br from-[#FF6B00]/20 to-transparent border border-[#FF6B00]/30 rounded-2xl p-5 mb-4 relative overflow-hidden">
                <div className="absolute -bottom-4 -right-4 w-24 h-24 bg-[#FF6B00]/20 blur-xl rounded-full"></div>
                <div className="flex items-start gap-3 mb-4 relative z-10">
                  <div className="w-8 h-8 rounded-full bg-[#FF6B00]/20 flex items-center justify-center shrink-0">
                    <Droplets className="w-4 h-4 text-[#FF6B00]" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white text-sm">Recovery Alert</h4>
                    <p className="text-xs text-white/70 mt-1.5 leading-relaxed">High CNS fatigue detected from yesterday's session. Volume reduced by 15% for today.</p>
                  </div>
                </div>
                <button className="w-full py-2.5 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-bold text-white transition-colors relative z-10">
                  View Adjusted Plan
                </button>
              </div>

              <h4 className="font-semibold text-white text-sm mb-1">Auto-Adjustments</h4>
              
              <div className="flex-1 flex flex-col gap-3">
                {[
                  { label: "Squat Intensity", old: "85%", new: "75%", trend: "down" },
                  { label: "Rest Periods", old: "60s", new: "90s", trend: "up" },
                  { label: "Mobility Work", old: "10m", new: "15m", trend: "up" }
                ].map((adj, i) => (
                  <div key={i} className="glass-card rounded-xl p-3.5 flex items-center justify-between">
                    <span className="text-sm font-medium text-white">{adj.label}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-white/40 line-through">{adj.old}</span>
                      <ArrowUpRight className={`w-3.5 h-3.5 ${adj.trend === 'down' ? 'text-green-400 rotate-90' : 'text-[#FF6B00] rotate-45'}`} />
                      <span className="text-sm font-bold text-white">{adj.new}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
