import React, { useState, useEffect } from 'react';
import { ArrowRight, CheckCircle2, RefreshCw, Mail } from 'lucide-react';
import { AlertItem, AlertStatus, RiskLevel } from '../types';
import api from '../services/api';

interface AlertsPageProps {
  onSelectPatient: (patientId: string) => void;
  onNavigateToTab?: (tab: any) => void;
}

export const Alerts: React.FC<AlertsPageProps> = ({ onSelectPatient }) => {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'HIGH' | 'MEDIUM' | 'RESOLVED'>('ALL');
  const [activeCount, setActiveCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchAlerts = async () => {
    setIsLoading(true);
    try {
      const statusParam: AlertStatus | undefined =
        filter === 'RESOLVED' ? 'RESOLVED' : undefined;
      const severityParam: RiskLevel | undefined =
        filter === 'HIGH' ? 'HIGH' : filter === 'MEDIUM' ? 'MEDIUM' : undefined;

      const data = await api.getAlerts({
        status: statusParam,
        severity: severityParam,
        limit: 50,
      });

      setAlerts(data.alerts);
      setActiveCount(data.active_count);
    } catch (err) {
      console.error('Failed to load alerts:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, [filter]);

  const handleResolveAlert = async (alertId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.resolveAlert(alertId);
      setAlerts(prev => prev.map(a => a.id === alertId ? { ...a, status: 'RESOLVED' as AlertStatus } : a));
      setActiveCount(prev => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to resolve alert:', err);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-baseline justify-between border-b border-[#2D595D]/20 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E3E41] tracking-tight">Alerts</h1>
          <p className="text-sm text-[#2D595D]/80 mt-0.5">
            {activeCount} active alerts
          </p>
        </div>

        <button
          onClick={fetchAlerts}
          className="text-xs text-[#F3EDE6] hover:text-white flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1E3E41] bg-[#2D595D] hover:bg-[#1E3E41] transition-colors shadow-sm"
        >
          <RefreshCw className="w-3 h-3" />
          Refresh
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        {(['ALL', 'HIGH', 'MEDIUM', 'RESOLVED'] as const).map((key) => {
          const isSelected = filter === key;
          const labels = {
            ALL: 'All',
            HIGH: 'High',
            MEDIUM: 'Medium',
            RESOLVED: 'Resolved',
          };

          return (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                isSelected
                  ? 'bg-[#2D595D] text-[#F3EDE6] border-[#1E3E41] shadow-sm'
                  : 'bg-[#FAF6F0] text-[#2D595D] border-[#2D595D]/30 hover:bg-[#EFE8DF]'
              }`}
            >
              {labels[key]}
            </button>
          );
        })}
      </div>

      {/* Alerts List */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="text-center py-10 text-[#2D595D]/70 text-xs">
            Loading alerts...
          </div>
        ) : alerts.length === 0 ? (
          <div className="bg-[#FAF6F0] rounded-xl border border-[#2D595D]/20 p-8 text-center text-[#2D595D] text-sm">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2 opacity-80" />
            No {filter !== 'ALL' ? filter.toLowerCase() : ''} alerts requiring attention.
          </div>
        ) : (
          alerts.map((alert) => {
            const isHigh = alert.severity === 'HIGH';
            const isResolved = alert.status === 'RESOLVED';
            const riskPct = Math.round(alert.risk_score * 100);

            return (
              <div
                key={alert.id}
                onClick={() => onSelectPatient(alert.patient_id)}
                className={`bg-[#FAF6F0] rounded-xl p-5 border shadow-sm cursor-pointer transition-all hover:border-[#2D595D] ${
                  isResolved
                    ? 'border-[#2D595D]/15 opacity-60'
                    : isHigh
                    ? 'border-[#2D595D]/30 hover:border-rose-300'
                    : 'border-[#2D595D]/30 hover:border-amber-300'
                }`}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm">{isHigh ? '🔴' : '🟠'}</span>
                    <span className={`text-xs font-bold uppercase tracking-wider ${
                      isHigh ? 'text-rose-600' : 'text-amber-600'
                    }`}>
                      {alert.severity}
                    </span>
                    {isHigh && !isResolved && (
                      <span className="text-[11px] font-semibold text-[#2D595D] bg-[#EFE8DF] px-2 py-0.5 rounded border border-[#2D595D]/25 flex items-center gap-1">
                        <Mail className="w-3 h-3 text-[#2D595D]" />
                        Email Dispatched to Staff
                      </span>
                    )}
                    {isResolved && (
                      <span className="text-[11px] font-semibold text-[#2D595D]/70 bg-[#EFE8DF] px-2 py-0.5 rounded">
                        Resolved
                      </span>
                    )}
                  </div>

                  <span className="text-xs text-[#2D595D]/60 font-mono">
                    {alert.created_at ? new Date(alert.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--'}
                  </span>
                </div>

                <div className="mb-4">
                  <h3 className="text-lg font-bold text-[#1E3E41]">
                    {alert.patient_code}
                  </h3>
                  <p className="text-sm font-semibold text-[#2D595D] mt-0.5">
                    {riskPct}% model-estimated risk
                  </p>
                  <p className="text-xs text-[#2D595D]/80 mt-1">
                    {alert.message || (isHigh ? 'Risk increased rapidly' : 'Elevated risk')}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#2D595D]/15 flex items-center justify-between">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectPatient(alert.patient_id);
                    }}
                    className="text-xs font-bold text-[#2D595D] hover:text-[#1E3E41] flex items-center gap-1"
                  >
                    <span>View patient</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>

                  {!isResolved && (
                    <button
                      onClick={(e) => handleResolveAlert(alert.id, e)}
                      className="text-xs text-[#2D595D] hover:text-[#1E3E41] px-2.5 py-1 rounded border border-[#2D595D]/30 bg-[#FAF6F0] hover:bg-[#EFE8DF] transition-colors"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default Alerts;
