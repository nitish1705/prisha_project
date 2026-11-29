import React from 'react';
import { ChevronRight, AlertCircle, Clock, ShieldCheck, User } from 'lucide-react';
import { PatientSummary, RiskLevel } from '../types';
import RiskBadge from './RiskBadge';

interface PatientTableProps {
  patients: PatientSummary[];
  isLoading?: boolean;
  onSelectPatient?: (patientId: string) => void;
  selectedRiskFilter?: RiskLevel | 'ALL';
  onRiskFilterChange?: (filter: RiskLevel | 'ALL') => void;
}

export const PatientTable: React.FC<PatientTableProps> = ({
  patients,
  isLoading = false,
  onSelectPatient,
  selectedRiskFilter = 'ALL',
  onRiskFilterChange,
}) => {
  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-xl overflow-hidden shadow-lg backdrop-blur">
      {/* Table Header & Risk Filter Tabs */}
      <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white tracking-wide">ICU Patient Census</h3>
          <p className="text-[11px] text-slate-400">Continuous 12-hour recurrent risk assessment per patient</p>
        </div>

        {onRiskFilterChange && (
          <div className="flex items-center gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-lg">
            {(['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((filter) => {
              const active = selectedRiskFilter === filter;
              return (
                <button
                  key={filter}
                  onClick={() => onRiskFilterChange(filter)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition ${
                    active
                      ? filter === 'HIGH'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        : filter === 'MEDIUM'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        : filter === 'LOW'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {filter}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Table Viewport */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="bg-slate-950/60 text-slate-400 font-mono uppercase text-[10px] tracking-wider border-b border-slate-800">
            <tr>
              <th className="px-4 py-3">Patient Code</th>
              <th className="px-4 py-3">Demographics</th>
              <th className="px-4 py-3">ICU Stay</th>
              <th className="px-4 py-3">Calibrated Risk</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Alerts</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-sans">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin"></div>
                    <span>Loading ICU census data...</span>
                  </div>
                </td>
              </tr>
            ) : patients.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  <ShieldCheck className="w-8 h-8 mx-auto mb-2 opacity-50 text-slate-400" />
                  <span>No monitored patients match the selected criteria.</span>
                </td>
              </tr>
            ) : (
              patients.map((p) => {
                const isHigh = p.risk_level === 'HIGH';
                const isMedium = p.risk_level === 'MEDIUM';
                const probPct = Math.round(p.calibrated_risk * 100);

                return (
                  <tr
                    key={p.id}
                    onClick={() => onSelectPatient && onSelectPatient(p.id)}
                    className={`hover:bg-slate-800/40 transition cursor-pointer ${
                      isHigh ? 'bg-rose-950/10' : isMedium ? 'bg-amber-950/5' : ''
                    }`}
                  >
                    {/* Patient Code */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-2 h-2 rounded-full ${
                            isHigh ? 'bg-rose-500 animate-ping' : isMedium ? 'bg-amber-400' : 'bg-emerald-400'
                          }`}
                        />
                        <div>
                          <span className="font-bold text-white font-mono">{p.patient_code}</span>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {p.unit1 ? 'MICU (Unit 1)' : p.unit2 ? 'SICU (Unit 2)' : 'General ICU'}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Demographics */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5 text-slate-300">
                        <User className="w-3.5 h-3.5 text-slate-500" />
                        <span>
                          {Math.round(p.age)} yrs, {p.gender === 1 ? 'Male' : 'Female'}
                        </span>
                      </div>
                    </td>

                    {/* ICU Stay Hours */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5 text-slate-300 font-mono">
                        <Clock className="w-3.5 h-3.5 text-slate-500" />
                        <span>{p.icu_stay_hours}h elapsed</span>
                      </div>
                    </td>

                    {/* Calibrated Risk Bar */}
                    <td className="px-4 py-3.5">
                      <div className="w-36 space-y-1">
                        <div className="flex justify-between items-baseline text-[11px] font-mono">
                          <span
                            className={`font-bold ${
                              isHigh ? 'text-rose-400' : isMedium ? 'text-amber-400' : 'text-emerald-400'
                            }`}
                          >
                            {probPct}%
                          </span>
                          <span className="text-[9px] text-slate-500">calibrated</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isHigh ? 'bg-rose-500' : isMedium ? 'bg-amber-400' : 'bg-emerald-400'
                            }`}
                            style={{ width: `${Math.max(5, probPct)}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Status Badge */}
                    <td className="px-4 py-3.5">
                      <RiskBadge level={p.risk_level} size="sm" />
                    </td>

                    {/* Active Alerts */}
                    <td className="px-4 py-3.5">
                      {p.active_alerts_count > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded-full text-[10px] font-bold font-mono">
                          <AlertCircle className="w-3 h-3" />
                          <span>{p.active_alerts_count} active</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500">—</span>
                      )}
                    </td>

                    {/* Action Button */}
                    <td className="px-4 py-3.5 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onSelectPatient) onSelectPatient(p.id);
                        }}
                        className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-indigo-300 rounded-lg transition"
                        title="View Patient Trajectory"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default PatientTable;
