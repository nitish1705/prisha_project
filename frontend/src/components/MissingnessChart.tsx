import React, { useState } from 'react';
import { PatientMissingness, FeatureMissingnessItem } from '../types';
import { Layers, Activity, FlaskConical, User } from 'lucide-react';

interface MissingnessChartProps {
  missingness: PatientMissingness;
}

export const MissingnessChart: React.FC<MissingnessChartProps> = ({ missingness }) => {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'vital' | 'lab' | 'demographic'>('ALL');

  const filteredFeatures = missingness.features.filter((f) => {
    if (categoryFilter === 'ALL') return true;
    return f.category === categoryFilter;
  });

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 backdrop-blur space-y-5">
      {/* Header & Category Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-400" />
            <span>Patient Observation Completeness & Missingness Mask</span>
          </h4>
          <p className="text-[11px] text-slate-400">
            Granular measurement frequency across all 40 PhysioNet clinical variables
          </p>
        </div>

        {/* Filter Buttons */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-lg">
          <button
            onClick={() => setCategoryFilter('ALL')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition ${
              categoryFilter === 'ALL' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All (40)
          </button>
          <button
            onClick={() => setCategoryFilter('vital')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition flex items-center gap-1 ${
              categoryFilter === 'vital' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-3 h-3" />
            <span>Vitals (8)</span>
          </button>
          <button
            onClick={() => setCategoryFilter('lab')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition flex items-center gap-1 ${
              categoryFilter === 'lab' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FlaskConical className="w-3 h-3" />
            <span>Labs (26)</span>
          </button>
          <button
            onClick={() => setCategoryFilter('demographic')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition flex items-center gap-1 ${
              categoryFilter === 'demographic' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <User className="w-3 h-3" />
            <span>Demo (6)</span>
          </button>
        </div>
      </div>

      {/* Aggregate KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
        <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
          <p className="text-[10px] text-slate-500 uppercase font-sans">Overall Completeness</p>
          <p className="text-lg font-bold text-white mt-1">{missingness.overall_completeness_pct}%</p>
        </div>
        <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
          <p className="text-[10px] text-slate-500 uppercase font-sans">Total Stay Hours</p>
          <p className="text-lg font-bold text-indigo-400 mt-1">{missingness.total_hours} hrs</p>
        </div>
        <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
          <p className="text-[10px] text-slate-500 uppercase font-sans">Vitals Missingness</p>
          <p className="text-lg font-bold text-amber-400 mt-1">{missingness.vitals_missingness_pct}%</p>
        </div>
        <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
          <p className="text-[10px] text-slate-500 uppercase font-sans">Labs Missingness</p>
          <p className="text-lg font-bold text-rose-400 mt-1">{missingness.labs_missingness_pct}%</p>
        </div>
      </div>

      {/* Ranked Variable Completeness List */}
      <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
        {filteredFeatures.map((item: FeatureMissingnessItem) => {
          const isVital = item.category === 'vital';
          const isLab = item.category === 'lab';
          const barColor = item.observed_pct > 70 ? 'bg-emerald-500' : item.observed_pct > 20 ? 'bg-amber-400' : 'bg-rose-500';

          return (
            <div
              key={item.feature}
              className="bg-slate-950/40 border border-slate-800/60 rounded-lg p-2.5 flex items-center justify-between gap-4 text-xs font-mono hover:bg-slate-950/80 transition"
            >
              {/* Feature Name & Category */}
              <div className="w-36 flex items-center gap-2">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isVital ? 'bg-cyan-400' : isLab ? 'bg-amber-400' : 'bg-slate-400'
                  }`}
                />
                <span className="font-bold text-white">{item.feature}</span>
                <span className="text-[9px] text-slate-500 uppercase font-sans">
                  {item.category.slice(0, 3)}
                </span>
              </div>

              {/* Completeness Bar */}
              <div className="flex-1 space-y-1">
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden flex">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${Math.max(item.observed_pct, 1)}%` }}
                  />
                </div>
              </div>

              {/* Exact Count & Ratio */}
              <div className="w-40 text-right flex items-center justify-end gap-3 text-[11px]">
                <span className="text-slate-400">
                  {item.observed_count} / {missingness.total_hours} hrs
                </span>
                <span className="font-bold text-white w-12 text-right">
                  {item.observed_pct}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default MissingnessChart;
