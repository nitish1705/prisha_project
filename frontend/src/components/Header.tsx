import React, { useState, useEffect } from 'react';
import { Search, Clock, LogOut, LogIn, Bell } from 'lucide-react';
import { User } from '../types';
import { TabType } from './Sidebar';

interface HeaderProps {
  activeTab: TabType;
  user?: User | null;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onLoginClick?: () => void;
  onLogoutClick?: () => void;
  activeAlertCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  user,
  searchQuery,
  onSearchChange,
  onLoginClick,
  onLogoutClick,
  activeAlertCount = 0,
}) => {
  const [timeStr, setTimeStr] = useState('');

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) + ' UTC');
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  const titles: Record<TabType, { title: string; desc: string }> = {
    dashboard: { title: 'Clinical Risk Overview', desc: 'Real-time ICU census risk stratification and active telemetry' },
    patients: { title: 'ICU Patient Directory', desc: 'Longitudinal vital trajectories and lab observation records' },
    alerts: { title: 'Active Risk Alerts', desc: 'Bedside triage queue for elevated early sepsis probability' },
    explainability: { title: 'Path-Integrated Gradients XAI', desc: 'Observation value vs. missingness mask feature attributions' },
    performance: { title: 'Empirical Model Benchmarks', desc: '5-model ablation study, ROC/PR curves, and temperature calibration' },
    simulator: { title: 'Live Patient Scoring Studio', desc: 'Interactive physiological parameter tuning and early warning simulation' },
    settings: { title: 'Clinical Protocols & Configuration', desc: 'Alert thresholds, missingness parameters, and API health status' },
  };

  const current = titles[activeTab] || titles.dashboard;

  return (
    <header className="h-16 bg-slate-900/70 backdrop-blur border-b border-slate-800 px-6 flex items-center justify-between z-10 select-none shrink-0">
      {/* Page Title & Status */}
      <div className="flex items-center gap-4">
        <div>
          <h2 className="text-sm lg:text-base font-bold text-white tracking-wide">{current.title}</h2>
          <p className="text-[11px] text-slate-400 hidden sm:block">{current.desc}</p>
        </div>
      </div>

      {/* Right Controls: Clock, Search, Profile */}
      <div className="flex items-center gap-3">
        {/* Real-time Clock */}
        <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 bg-slate-950/60 border border-slate-800 rounded-lg text-xs font-mono text-slate-300">
          <Clock className="w-3.5 h-3.5 text-indigo-400" />
          <span>{timeStr}</span>
        </div>

        {/* Quick Search */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search patient code..."
            className="bg-slate-950/60 border border-slate-800 text-xs text-white placeholder-slate-500 rounded-lg pl-8 pr-3 py-1.5 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 w-48 sm:w-60 transition"
          />
        </div>

        {/* Alert Bell Pill */}
        <div className="relative p-2 bg-slate-800/80 hover:bg-slate-800 rounded-lg border border-slate-700/60 text-slate-300 transition cursor-pointer">
          <Bell className="w-4 h-4" />
          {activeAlertCount > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-white rounded-full text-[9px] font-bold flex items-center justify-center font-mono animate-pulse">
              {activeAlertCount}
            </span>
          )}
        </div>

        {/* User Account / Profile */}
        {user ? (
          <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-semibold text-white leading-tight">{user.name}</p>
              <p className="text-[10px] text-indigo-400 uppercase font-mono font-medium">{user.role}</p>
            </div>
            <button
              onClick={onLogoutClick}
              title="Logout"
              className="p-2 bg-slate-800/60 hover:bg-rose-950/40 hover:text-rose-300 text-slate-400 rounded-lg border border-slate-700/60 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={onLoginClick}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-md shadow-indigo-600/20 transition"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </header>
  );
};

export default Header;
