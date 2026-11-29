import React, { useState, useEffect } from 'react';
import { CheckCircle2, Mail, Send, RefreshCw, AlertTriangle, ShieldCheck, Clock } from 'lucide-react';
import api from '../services/api';
import { EmailLogItem } from '../types';

export const SettingsPage: React.FC = () => {
  // Account
  const [name, setName] = useState<string>('Alex');
  const [email, setEmail] = useState<string>(() => {
    return localStorage.getItem('sepsis_alert_email') || 'alex@sepsis.org';
  });

  // Notifications
  const [highRiskAlerts, setHighRiskAlerts] = useState<boolean>(true);
  const [riskUpdates, setRiskUpdates] = useState<boolean>(true);

  // Email Alert Testing & Audit Logs
  const [emailLogs, setEmailLogs] = useState<EmailLogItem[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);
  const [isSendingTest, setIsSendingTest] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; status?: string } | null>(null);

  // Appearance
  const [appearance, setAppearance] = useState<'light' | 'dark' | 'system'>('system');

  // Clinical Alert Thresholds (persisted in localStorage)
  const [highThreshold, setHighThreshold] = useState<number>(() => {
    const saved = localStorage.getItem('sepsis_high_threshold');
    return saved ? parseFloat(saved) : 0.70;
  });

  const [mediumThreshold, setMediumThreshold] = useState<number>(() => {
    const saved = localStorage.getItem('sepsis_med_threshold');
    return saved ? parseFloat(saved) : 0.30;
  });

  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  const fetchEmailLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const res = await api.getEmailAlertLogs(10);
      setEmailLogs(res.logs || []);
    } catch (err) {
      console.error('Failed to load email logs:', err);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  useEffect(() => {
    fetchEmailLogs();
  }, []);

  const handleSendTestEmail = async () => {
    setIsSendingTest(true);
    setTestResult(null);
    try {
      const res = await api.sendTestEmailAlert({
        recipient_email: email,
        patient_id: 'P016609',
        risk_score: 0.88,
        patient_bed: 'ICU-Bed-04'
      });
      setTestResult({
        success: true,
        message: `Alert triggered to ${res.recipient_email}`,
        status: res.delivery_status
      });
      // Refresh audit logs
      fetchEmailLogs();
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || 'Failed to dispatch test email alert.'
      });
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleSave = () => {
    localStorage.setItem('sepsis_high_threshold', highThreshold.toString());
    localStorage.setItem('sepsis_med_threshold', mediumThreshold.toString());
    localStorage.setItem('sepsis_alert_email', email);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="border-b border-[#2D595D]/20 pb-4">
        <h1 className="text-2xl font-bold text-[#1E3E41] tracking-tight">Hospital Settings & Alert Protocols</h1>
        <p className="text-sm text-[#2D595D]/80 mt-0.5">
          Registered staff credentials, automated ICU sepsis email triggers, and clinical risk thresholds
        </p>
      </div>

      {saveSuccess && (
        <div className="p-3.5 rounded-lg bg-[#EFE8DF] border border-[#2D595D]/30 text-xs font-semibold text-[#1E3E41] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>Settings saved successfully. Registered email and alert thresholds updated.</span>
        </div>
      )}

      {/* 1. Account & Registered Clinical Personnel */}
      <div className="bg-[#FAF6F0] rounded-xl p-6 border border-[#2D595D]/20 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#1E3E41]">Clinical User Profile</h2>
          <span className="text-[11px] font-semibold text-[#2D595D] bg-[#EFE8DF] px-2 py-0.5 rounded border border-[#2D595D]/20 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#2D595D]" />
            Registered ICU Attending
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-[#2D595D] mb-1">
              Clinician / Staff Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF6F0] border border-[#2D595D]/30 rounded-lg text-[#1E3E41] focus:outline-none focus:ring-2 focus:ring-[#2D595D]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#2D595D] mb-1">
              Registered Alert Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF6F0] border border-[#2D595D]/30 rounded-lg text-[#1E3E41] focus:outline-none focus:ring-2 focus:ring-[#2D595D]"
            />
          </div>
        </div>
      </div>

      {/* 2. Automated High-Risk Email Trigger System */}
      <div className="bg-[#FAF6F0] rounded-xl p-6 border border-[#2D595D]/20 shadow-sm space-y-5">
        <div className="divide-y divide-[#2D595D]/10">
          <div className="pb-3 flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#2D595D]" />
                <h2 className="text-sm font-bold text-[#1E3E41]">Automated High-Risk Email Alerts</h2>
              </div>
              <p className="text-xs text-[#2D595D]/80">
                When a patient's predicted sepsis risk reaches or exceeds the High threshold (≥ {Math.round(highThreshold * 100)}%), an immediate clinical notification is dispatched to the registered email with Surviving Sepsis 1-Hour Care Bundle instructions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHighRiskAlerts(!highRiskAlerts)}
              className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors shrink-0 ml-4 ${
                highRiskAlerts ? 'bg-[#2D595D]' : 'bg-[#C9BDB0]'
              }`}
            >
              <div
                className={`bg-[#FAF6F0] w-4 h-4 rounded-full shadow-md transform transition-transform ${
                  highRiskAlerts ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="pt-3 flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#2D595D]" />
                <h2 className="text-sm font-bold text-[#1E3E41]">Hourly Trajectory Digest</h2>
              </div>
              <p className="text-xs text-[#2D595D]/80">
                Receive scheduled hourly risk trajectory summary reports across the active ICU census.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRiskUpdates(!riskUpdates)}
              className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors shrink-0 ml-4 ${
                riskUpdates ? 'bg-[#2D595D]' : 'bg-[#C9BDB0]'
              }`}
            >
              <div
                className={`bg-[#FAF6F0] w-4 h-4 rounded-full shadow-md transform transition-transform ${
                  riskUpdates ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Test Alert Dispatcher Bar */}
        <div className="p-4 rounded-xl bg-[#F3EDE6] border border-[#2D595D]/25 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#1E3E41]">Verify Notification Pipeline</p>
              <p className="text-[11px] text-[#2D595D]/80">
                Trigger a simulated high-severity sepsis alert (Patient P016609, 88% Risk) to <span className="font-semibold text-[#1E3E41]">{email}</span>.
              </p>
            </div>
            <button
              type="button"
              disabled={isSendingTest}
              onClick={handleSendTestEmail}
              className="px-4 py-2 text-xs font-bold text-[#F3EDE6] bg-[#2D595D] hover:bg-[#1E3E41] disabled:opacity-50 rounded-lg shadow-sm transition-colors border border-[#1E3E41] flex items-center justify-center gap-2 shrink-0"
            >
              {isSendingTest ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Dispatching...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Test Clinical Alert</span>
                </>
              )}
            </button>
          </div>

          {testResult && (
            <div
              className={`p-3 rounded-lg border text-xs font-medium flex items-center justify-between gap-2 ${
                testResult.success
                  ? 'bg-[#E5DDD3] border-emerald-600/40 text-[#1E3E41]'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <div className="flex items-center gap-2">
                {testResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span>
                  {testResult.message}
                  {testResult.status && (
                    <span className="ml-2 font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-[#FAF6F0] border border-[#2D595D]/20 text-[#2D595D]">
                      Status: {testResult.status}
                    </span>
                  )}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Email Delivery Audit Trail */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#2D595D] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#2D595D]" />
              Recent Clinical Email Alert Logs
            </h3>
            <button
              onClick={fetchEmailLogs}
              disabled={isLoadingLogs}
              className="text-[11px] text-[#2D595D] hover:text-[#1E3E41] flex items-center gap-1 font-semibold"
            >
              <RefreshCw className={`w-3 h-3 ${isLoadingLogs ? 'animate-spin' : ''}`} />
              Refresh Logs
            </button>
          </div>

          {isLoadingLogs && emailLogs.length === 0 ? (
            <div className="text-center py-6 text-xs text-[#2D595D]/70">
              Loading email audit logs...
            </div>
          ) : emailLogs.length === 0 ? (
            <div className="p-4 rounded-lg bg-[#F3EDE6]/60 border border-[#2D595D]/15 text-center text-xs text-[#2D595D]/80">
              No clinical email alerts dispatched yet. Click "Send Test Clinical Alert" above or run bedside scoring to generate triggers.
            </div>
          ) : (
            <div className="divide-y divide-[#2D595D]/10 rounded-lg border border-[#2D595D]/20 bg-[#FAF6F0] overflow-hidden">
              {emailLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#F3EDE6]/50 transition-colors">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#1E3E41]">{log.patient_id}</span>
                      <span className="text-[11px] text-[#2D595D]/70">({log.patient_bed})</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 border border-rose-200">
                        {Math.round(log.risk_score * 100)}% Risk
                      </span>
                    </div>
                    <p className="text-[11px] text-[#2D595D]/80 truncate max-w-md">
                      To: <span className="font-medium text-[#1E3E41]">{log.recipient}</span> &bull; {log.subject}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 sm:self-center shrink-0">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                      log.status === 'SENT'
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : 'bg-[#EFE8DF] text-[#1E3E41] border-[#2D595D]/30'
                    }`}>
                      {log.status === 'SENT' ? '✓ SENT' : 'SIMULATED DISPATCH'}
                    </span>
                    <span className="text-[10px] text-[#2D595D]/60 font-mono">
                      {log.timestamp ? new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '--'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. Clinical Alert Thresholds */}
      <div className="bg-[#FAF6F0] rounded-xl p-6 border border-[#2D595D]/20 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-[#1E3E41]">Clinical Alert Thresholds</h2>

        <div className="space-y-4 text-sm">
          <div>
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs font-semibold text-[#2D595D]">High Risk Trigger</span>
              <span className="text-xs font-bold font-mono text-rose-600">&ge; {Math.round(highThreshold * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.50"
              max="0.95"
              step="0.05"
              value={highThreshold}
              onChange={(e) => setHighThreshold(parseFloat(e.target.value))}
              className="w-full accent-[#2D595D] h-1.5 bg-[#E5DDD3] rounded-lg cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs font-semibold text-[#2D595D]">Medium Risk Trigger</span>
              <span className="text-xs font-bold font-mono text-amber-600">&ge; {Math.round(mediumThreshold * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.15"
              max="0.50"
              step="0.05"
              value={mediumThreshold}
              onChange={(e) => setMediumThreshold(parseFloat(e.target.value))}
              className="w-full accent-[#2D595D] h-1.5 bg-[#E5DDD3] rounded-lg cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* 4. Appearance */}
      <div className="bg-[#FAF6F0] rounded-xl p-6 border border-[#2D595D]/20 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-[#1E3E41]">Appearance</h2>

        <div className="flex items-center gap-6 text-sm">
          {(['light', 'dark', 'system'] as const).map((mode) => (
            <label key={mode} className="flex items-center gap-2 cursor-pointer capitalize text-[#1E3E41] font-medium">
              <input
                type="radio"
                name="appearance"
                value={mode}
                checked={appearance === mode}
                onChange={() => setAppearance(mode)}
                className="text-[#2D595D] focus:ring-[#2D595D]"
              />
              <span>{mode}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-end pt-2">
        <button
          onClick={handleSave}
          className="px-6 py-2.5 text-xs font-bold text-[#F3EDE6] bg-[#2D595D] hover:bg-[#1E3E41] rounded-lg shadow-sm transition-colors border border-[#1E3E41]"
        >
          Save Changes
        </button>
      </div>
    </div>
  );
};

export default SettingsPage;
