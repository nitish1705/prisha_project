import React, { useState } from 'react';
import { AlertTriangle, AlertOctagon, CheckCircle2, Check, ArrowUpRight } from 'lucide-react';
import { AlertItem } from '../types';
import RiskBadge from './RiskBadge';

interface AlertCardProps {
  alert: AlertItem;
  onAcknowledge?: (id: string) => Promise<void>;
  onResolve?: (id: string) => Promise<void>;
  onViewPatient?: (patientId: string) => void;
}

export const AlertCard: React.FC<AlertCardProps> = ({
  alert,
  onAcknowledge,
  onResolve,
  onViewPatient,
}) => {
  const [loading, setLoading] = useState(false);

  const handleAcknowledge = async () => {
    if (!onAcknowledge) return;
    setLoading(true);
    try {
      await onAcknowledge(alert.id);
    } finally {
      setLoading(false);
    }
  };

  const handleResolve = async () => {
    if (!onResolve) return;
    setLoading(true);
    try {
      await onResolve(alert.id);
    } finally {
      setLoading(false);
    }
  };

  const isHigh = alert.severity === 'HIGH';
  const isActive = alert.status === 'ACTIVE';
  const isAck = alert.status === 'ACKNOWLEDGED';
  const isResolved = alert.status === 'RESOLVED';

  return (
    <div
      className={`p-4 rounded-xl border transition duration-200 ${
        isActive
          ? isHigh
            ? 'bg-rose-950/20 border-rose-900/50 shadow-md shadow-rose-950/30'
            : 'bg-amber-950/20 border-amber-900/50'
          : isAck
          ? 'bg-slate-900/80 border-slate-800'
          : 'bg-slate-900/40 border-slate-800/60 opacity-75'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          {isHigh ? (
            <div className="p-1.5 bg-rose-500/20 text-rose-400 rounded-lg">
              <AlertOctagon className="w-4 h-4 animate-pulse" />
            </div>
          ) : (
            <div className="p-1.5 bg-amber-500/20 text-amber-400 rounded-lg">
              <AlertTriangle className="w-4 h-4" />
            </div>
          )}
          <button
            onClick={() => onViewPatient && onViewPatient(alert.patient_id)}
            className="text-sm font-bold text-white hover:text-indigo-400 flex items-center gap-1 transition"
          >
            <span>{alert.patient_code}</span>
            <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
          </button>
          <RiskBadge level={alert.severity} score={alert.risk_score} size="sm" />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide uppercase ${
              isActive
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                : isAck
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
            }`}
          >
            {alert.status}
          </span>
          {alert.created_at && (
            <span className="text-slate-400 text-[11px]">
              {new Date(alert.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-300 leading-relaxed font-sans">{alert.message}</p>

      {/* Action Footer */}
      <div className="mt-3 pt-2.5 flex items-center justify-between text-xs">
        <div className="text-[11px] text-slate-400 font-mono">
          Calibrated Risk: <span className="text-white font-bold">{Math.round(alert.risk_score * 100)}%</span>
        </div>

        <div className="flex items-center gap-2">
          {isActive && onAcknowledge && (
            <button
              disabled={loading}
              onClick={handleAcknowledge}
              className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs rounded-lg transition flex items-center gap-1 font-medium disabled:opacity-50"
            >
              <Check className="w-3 h-3 text-amber-400" />
              <span>Acknowledge</span>
            </button>
          )}

          {!isResolved && onResolve && (
            <button
              disabled={loading}
              onClick={handleResolve}
              className="px-3 py-1 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs rounded-lg transition flex items-center gap-1 font-medium disabled:opacity-50"
            >
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              <span>Resolve</span>
            </button>
          )}

          {isResolved && (
            <span className="text-[11px] text-emerald-400/80 flex items-center gap-1 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Resolved</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default AlertCard;
