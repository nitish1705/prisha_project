import React from 'react';
import {
  Activity,
  Users,
  AlertTriangle,
  BrainCircuit,
  BarChart3,
  PlayCircle,
  Settings,
  HeartPulse,
  Layers,
  Sparkles
} from 'lucide-react';

export type TabType = 'dashboard' | 'patients' | 'alerts' | 'explainability' | 'performance' | 'simulator' | 'settings';

interface SidebarProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  activeAlertCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  activeAlertCount = 0
}) => {
  const navItems = [
    { id: 'dashboard' as TabType, label: 'Clinical Dashboard', icon: Activity },
    { id: 'patients' as TabType, label: 'ICU Census', icon: Users },
    {
      id: 'alerts' as TabType,
      label: 'Risk Alerts',
      icon: AlertTriangle,
      badge: activeAlertCount > 0 ? activeAlertCount : undefined
    },
    { id: 'explainability' as TabType, label: 'Explainable AI', icon: BrainCircuit },
    { id: 'performance' as TabType, label: 'Model Benchmarks', icon: BarChart3 },
    { id: 'simulator' as TabType, label: 'Live Scoring Studio', icon: PlayCircle },
    { id: 'settings' as TabType, label: 'Settings & Protocols', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between select-none shrink-0">
      <div>
        {/* Brand Header */}
        <div className="p-5 border-b border-slate-800 flex items-center gap-3">
          <div className="p-2.5 bg-indigo-600/20 text-indigo-400 rounded-xl border border-indigo-500/30 shadow-inner">
            <HeartPulse className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="font-bold text-sm tracking-wider text-white">SEPSIS-AI</h1>
              <span className="px-1.5 py-0.2 bg-indigo-500/20 text-indigo-300 rounded text-[9px] font-mono font-bold">2.0</span>
            </div>
            <p className="text-[11px] text-slate-400">Clinical Decision Support</p>
          </div>
        </div>

        {/* Navigation Section */}
        <div className="px-3 pt-4 pb-2">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Clinical Workflows
          </p>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition duration-150 ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25 font-semibold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="ml-auto px-1.5 py-0.5 bg-rose-500/20 border border-rose-500/40 text-rose-300 rounded-full text-[10px] font-bold font-mono">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Model Spec Card in Sidebar Footer */}
      <div className="p-4 border-t border-slate-800">
        <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400 flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              <span>Model Core</span>
            </span>
            <span className="text-[10px] text-emerald-400 font-mono font-medium flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> Active
            </span>
          </div>

          <div className="space-y-1 text-[10px] font-mono text-slate-400">
            <div className="flex justify-between">
              <span className="text-slate-500">Arch:</span>
              <span className="text-slate-300 font-sans">LSTM-GRU Hybrid</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Inputs:</span>
              <span className="text-indigo-300">80 dims (40x + 40m)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Calibrated:</span>
              <span className="text-emerald-400">T = 0.785</span>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-[10px] text-slate-500">
          <span>PhysioNet 2019</span>
          <span className="flex items-center gap-1 text-indigo-400 font-medium">
            <Sparkles className="w-3 h-3" /> Research v1.0
          </span>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
