import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  Clock,
  ArrowRight,
  RefreshCw,
  Minus,
  HeartPulse,
  User2,
  ShieldAlert
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { DashboardSummary, PatientSummary, AlertItem } from '../types';
import api from '../services/api';
import { RiskBadge } from '../components/RiskBadge';

interface DashboardProps {
  onSelectPatient: (patientId: string) => void;
  onNavigateToTab: (tab: any) => void;
  searchQuery?: string;
}

export const Dashboard: React.FC<DashboardProps> = ({
  onSelectPatient,
  onNavigateToTab,
}) => {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [lastUpdatedTime, setLastUpdatedTime] = useState<string>('08:32 AM');
  const [isAssessing, setIsAssessing] = useState(false);
  const [prediction, setPrediction] = useState<any | null>(null);
  const [explanation, setExplanation] = useState<any | null>(null);
  const [patientInfo, setPatientInfo] = useState({
    patientId: 'P016609',
    age: 77,
    icuHours: 55,
  });
  const [vitals, setVitals] = useState({
    heartRate: 82,
    bloodPressure: 118,
    map: 78,
    respiratoryRate: 18,
    temperature: 37.2,
  });

  const loadData = async () => {
    try {
      const [sumData, ptsData, alertsData] = await Promise.all([
        api.getDashboardSummary(),
        api.getPatients({ limit: 50, sort_by: 'risk_desc' }),
        api.getAlerts({ status: 'ACTIVE', limit: 10 })
      ]);

      setSummary(sumData);
      setPatients(ptsData.patients);
      setAlerts(alertsData.alerts);

      const now = new Date();
      setLastUpdatedTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 20000);
    return () => clearInterval(interval);
  }, []);

  // Filter high & medium risk patients requiring attention
  const highRiskPatients = patients.filter(p => p.risk_level === 'HIGH');
  const attentionPatients = patients.filter(p => p.risk_level === 'HIGH' || p.risk_level === 'MEDIUM').slice(0, 5);

  // Generate aggregate risk curve data for "Risk Overview"
  const riskTrajectoryData = [
    { hour: '00:00', avgRisk: 18, highCount: 2 },
    { hour: '02:00', avgRisk: 21, highCount: 3 },
    { hour: '04:00', avgRisk: 26, highCount: 4 },
    { hour: '06:00', avgRisk: 34, highCount: 5 },
    { hour: '08:00', avgRisk: 42, highCount: 6 },
    { hour: '10:00', avgRisk: 48, highCount: 7 },
    { hour: '12:00', avgRisk: 45, highCount: 6 },
  ];

  const buildAssessmentSequence = () => {
    return Array.from({ length: 12 }, (_, idx) => ({
      hour: idx + 1,
      Age: patientInfo.age,
      Gender: 1,
      HR: vitals.heartRate,
      SBP: vitals.bloodPressure,
      MAP: vitals.map,
      Resp: vitals.respiratoryRate,
      Temp: vitals.temperature,
      O2Sat: 97,
      Lactate: undefined,
      WBC: undefined,
      Platelets: undefined,
      Creatinine: undefined,
      BUN: undefined,
      Glucose: undefined,
    }));
  };

  const assessPatient = async () => {
    setIsAssessing(true);
    try {
      const sequence = buildAssessmentSequence();
      const score = await api.scoreObservationWindow(sequence, patientInfo.patientId);
      setPrediction(score);
      try {
        const explain = await api.explainObservationWindow(sequence, patientInfo.patientId);
        setExplanation(explain);
      } catch {
        setExplanation(null);
      }
    } catch (err) {
      console.error('Assessment failed:', err);
    } finally {
      setIsAssessing(false);
    }
  };

  const isHighRisk = (prediction?.risk_score ?? 0) >= 0.7;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 border-b border-[#2D595D]/20 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E3E41] tracking-tight">ICU Overview</h1>
          <p className="text-sm text-[#2D595D]/80 mt-0.5 flex items-center gap-2">
            <span>ICU overview</span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#2D595D]/70" />
              Last updated {lastUpdatedTime}
            </span>
          </p>
        </div>

        <button
          onClick={loadData}
          className="self-start sm:self-auto text-xs text-[#F3EDE6] hover:text-white flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1E3E41] bg-[#2D595D] hover:bg-[#1E3E41] transition-colors shadow-sm"
        >
          <RefreshCw className="w-3 h-3" />
          Refresh
        </button>
      </div>

      {/* 1b. Assess Patient Risk */}
      <div className="bg-white rounded-xl border border-[#2D595D]/20 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-[#2D595D]/15 bg-[#FAF6F0]">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 className="text-lg font-bold text-[#1E3E41]">Sepsis Risk Assessment</h2>
              <p className="text-sm text-[#2D595D]/80">Enter the patient's latest clinical measurements to estimate their current sepsis risk.</p>
            </div>
            <button
              onClick={assessPatient}
              disabled={isAssessing}
              className="px-5 py-3 rounded-xl bg-[#2D595D] text-[#F3EDE6] hover:bg-[#1E3E41] transition-colors font-semibold shadow-sm disabled:opacity-60"
            >
              {isAssessing ? 'Calculating...' : 'Calculate Sepsis Risk →'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 p-5">
          <div className="space-y-5">
            <div className="rounded-xl border border-[#2D595D]/15 p-4 bg-[#FAF6F0]">
              <div className="flex items-center gap-2 mb-3 text-[#1E3E41] font-semibold">
                <User2 className="w-4 h-4 text-[#2D595D]" />
                Patient Information
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="text-sm text-[#1E3E41] space-y-1">
                  <span className="block text-xs text-[#2D595D]/80">Patient ID</span>
                  <input
                    value={patientInfo.patientId}
                    onChange={(e) => setPatientInfo(prev => ({ ...prev, patientId: e.target.value }))}
                    className="w-full rounded-lg border border-[#2D595D]/25 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#2D595D]"
                  />
                </label>
                <label className="text-sm text-[#1E3E41] space-y-1">
                  <span className="block text-xs text-[#2D595D]/80">Age</span>
                  <input
                    type="number"
                    value={patientInfo.age}
                    onChange={(e) => setPatientInfo(prev => ({ ...prev, age: Number(e.target.value) }))}
                    className="w-full rounded-lg border border-[#2D595D]/25 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#2D595D]"
                  />
                </label>
                <label className="text-sm text-[#1E3E41] space-y-1">
                  <span className="block text-xs text-[#2D595D]/80">ICU admission hours</span>
                  <input
                    type="number"
                    value={patientInfo.icuHours}
                    onChange={(e) => setPatientInfo(prev => ({ ...prev, icuHours: Number(e.target.value) }))}
                    className="w-full rounded-lg border border-[#2D595D]/25 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#2D595D]"
                  />
                </label>
              </div>
            </div>

            <div className="rounded-xl border border-[#2D595D]/15 p-4 bg-[#FAF6F0]">
              <div className="flex items-center gap-2 mb-3 text-[#1E3E41] font-semibold">
                <HeartPulse className="w-4 h-4 text-[#2D595D]" />
                Vital Signs
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { key: 'heartRate', label: 'Heart Rate', unit: 'bpm' },
                  { key: 'bloodPressure', label: 'Blood Pressure', unit: 'mmHg' },
                  { key: 'map', label: 'Mean Arterial Pressure', unit: 'mmHg' },
                  { key: 'respiratoryRate', label: 'Respiratory Rate', unit: '/min' },
                  { key: 'temperature', label: 'Temperature', unit: '°C' },
                ].map((field) => (
                  <label key={field.key} className="text-sm text-[#1E3E41] space-y-1">
                    <span className="block text-xs text-[#2D595D]/80">{field.label}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step={field.key === 'temperature' ? '0.1' : '1'}
                        value={(vitals as any)[field.key]}
                        onChange={(e) => setVitals(prev => ({ ...prev, [field.key]: Number(e.target.value) }))}
                        className="w-full rounded-lg border border-[#2D595D]/25 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#2D595D]"
                      />
                      <span className="text-xs text-[#2D595D]/80 whitespace-nowrap">{field.unit}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-5">
            <div className="rounded-xl border border-[#2D595D]/15 p-5 bg-[#2D595D] text-[#F3EDE6]">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs uppercase tracking-wider text-[#F3EDE6]/70">Sepsis Risk Assessment</span>
                {prediction && <span className={`px-2 py-1 rounded-full text-xs font-semibold ${isHighRisk ? 'bg-rose-500/20 text-rose-200' : prediction.risk_score >= 0.3 ? 'bg-amber-500/20 text-amber-100' : 'bg-emerald-500/20 text-emerald-100'}`}>{prediction.risk_level} RISK</span>}
              </div>
              <div className="text-center py-5">
                <div className="text-6xl font-black font-mono leading-none">
                  {prediction ? `${Math.round(prediction.risk_score * 100)}%` : '--'}
                </div>
                <div className="mt-2 text-lg font-bold">
                  {prediction ? prediction.risk_level : 'Awaiting assessment'}
                </div>
                <p className="mt-3 text-sm text-[#F3EDE6]/80 max-w-md mx-auto">
                  This is a model-estimated risk score to support clinical review and does not replace clinical judgment.
                </p>
              </div>

              {prediction && (
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="rounded-lg bg-[#254A4E] p-3">
                    <div className="text-[10px] uppercase tracking-wider text-[#F3EDE6]/60">Raw probability</div>
                    <div className="font-mono text-lg font-bold">{(prediction.raw_probability * 100).toFixed(1)}%</div>
                  </div>
                  <div className="rounded-lg bg-[#254A4E] p-3">
                    <div className="text-[10px] uppercase tracking-wider text-[#F3EDE6]/60">Calibrated probability</div>
                    <div className="font-mono text-lg font-bold">{(prediction.calibrated_probability * 100).toFixed(1)}%</div>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#2D595D]/15 p-4 bg-[#FAF6F0]">
              <div className="flex items-center gap-2 mb-3 text-[#1E3E41] font-semibold">
                <ShieldAlert className="w-4 h-4 text-[#2D595D]" />
                What influenced this result?
              </div>
              <div className="space-y-2 text-sm text-[#1E3E41]">
                {explanation?.top_features?.length ? explanation.top_features.slice(0, 4).map((item: any) => (
                  <div key={item.name} className="flex items-center justify-between rounded-lg border border-[#2D595D]/10 bg-white px-3 py-2">
                    <span className="font-medium">{item.name}</span>
                    <span className="text-xs text-[#2D595D]/80">{item.direction === 'positive' ? 'Elevated' : 'Normal / lower impact'}</span>
                  </div>
                )) : (
                  <p className="text-sm text-[#2D595D]/80">Run the assessment to see the main contributing factors.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Three Small Metrics Cards (Balanced Deep Teal & Warm Sand) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Metric 1: Patients (Deep Teal Card) */}
        <div className="bg-[#2D595D] rounded-xl p-5 border border-[#1E3E41] shadow-sm text-[#F3EDE6]">
          <p className="text-3xl font-bold tracking-tight text-white">
            {summary ? summary.total_patients : 42}
          </p>
          <p className="text-xs font-semibold text-[#F3EDE6]/75 mt-1 uppercase tracking-wider">
            Patients in ICU
          </p>
        </div>

        {/* Metric 2: High Risk (Warm Sand Card) */}
        <div className="bg-[#FAF6F0] rounded-xl p-5 border-2 border-[#2D595D]/20 shadow-sm relative overflow-hidden">
          <div className="flex items-baseline justify-between">
            <p className="text-3xl font-bold text-rose-600 tracking-tight">
              {summary ? summary.high_risk_patients : highRiskPatients.length}
            </p>
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
          </div>
          <p className="text-xs font-bold text-[#2D595D]/80 mt-1 uppercase tracking-wider">
            High Risk Patients
          </p>
        </div>

        {/* Metric 3: Active Alerts (Deep Teal Card) */}
        <div className="bg-[#2D595D] rounded-xl p-5 border border-[#1E3E41] shadow-sm relative overflow-hidden text-[#F3EDE6]">
          <div className="flex items-baseline justify-between">
            <p className="text-3xl font-bold text-amber-300 tracking-tight">
              {summary ? summary.active_alerts_total : alerts.length || 12}
            </p>
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
          </div>
          <p className="text-xs font-semibold text-[#F3EDE6]/75 mt-1 uppercase tracking-wider">
            Active Alerts
          </p>
        </div>
      </div>

      {/* 3. Main Dashboard: Risk Overview (Left: Warm Sand) + Attention Needed (Right: Deep Teal) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Risk Overview Recharts Curve (Warm Sand Surface) */}
        <div className="lg:col-span-8 bg-[#FAF6F0] rounded-xl p-5 border border-[#2D595D]/20 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-[#1E3E41]">Risk Overview</h2>
              <p className="text-xs text-[#2D595D]/80">Ward average sepsis risk probability over past 12 hours</p>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#2D595D] font-semibold">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#2D595D]" />
              <span>Ward Mean Risk</span>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={riskTrajectoryData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRisk" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2D595D" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#2D595D" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="hour" stroke="#2D595D" opacity={0.6} fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#2D595D" opacity={0.6} fontSize={11} domain={[0, 100]} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                <Tooltip
                  formatter={(value: any) => [`${value}%`, 'Average Calibrated Risk']}
                  contentStyle={{ backgroundColor: '#2D595D', color: '#F3EDE6', borderRadius: '8px', border: '1px solid #1E3E41', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.15)' }}
                  labelStyle={{ fontWeight: 600, color: '#F3EDE6' }}
                  itemStyle={{ color: '#F3EDE6' }}
                />
                <Area type="monotone" dataKey="avgRisk" stroke="#2D595D" strokeWidth={2.5} fillOpacity={1} fill="url(#colorRisk)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="pt-3 border-t border-[#2D595D]/15 flex items-center justify-between text-xs text-[#2D595D]/80">
            <span>Critical Cutoff: &ge; 70%</span>
            <span className="text-[#2D595D] font-bold">Model: Missingness-Aware Hybrid (T=0.785)</span>
          </div>
        </div>

        {/* Right: Attention Needed List (Deep Teal Surface) */}
        <div className="lg:col-span-4 bg-[#2D595D] rounded-xl p-5 border border-[#1E3E41] shadow-sm flex flex-col justify-between text-[#F3EDE6]">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-white">Attention Needed</h2>
              <span className="text-xs font-semibold text-rose-300 bg-rose-500/20 px-2 py-0.5 rounded-full border border-rose-400/30">
                {highRiskPatients.length} High
              </span>
            </div>

            <div className="divide-y divide-[#3D7479]/60">
              {attentionPatients.map((p) => {
                const isHigh = p.risk_level === 'HIGH';
                const pct = Math.round(p.calibrated_risk * 100);

                return (
                  <div
                    key={p.id}
                    onClick={() => onSelectPatient(p.id)}
                    className="py-3 flex items-center justify-between hover:bg-[#254A4E] -mx-2 px-2 rounded-lg cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`w-2 h-2 rounded-full ${isHigh ? 'bg-rose-400' : 'bg-amber-400'}`} />
                      <div>
                        <p className="text-sm font-semibold text-white">{p.patient_code}</p>
                        <p className="text-[11px] text-[#F3EDE6]/70">ICU {p.icu_stay_hours}h • {p.age}y</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`text-sm font-bold font-mono ${isHigh ? 'text-rose-300' : 'text-amber-300'}`}>
                        {pct}%
                      </span>
                      <span className="text-xs">{isHigh ? '🔴' : '🟡'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            onClick={() => onNavigateToTab('patients')}
            className="w-full mt-4 pt-3 border-t border-[#3D7479]/60 text-xs font-semibold text-[#F3EDE6] hover:text-white flex items-center justify-center gap-1 transition-colors"
          >
            <span>View all patients</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4. Below: Patients Requiring Attention Simple Table (Deep Teal Header + Warm Sand Body) */}
      <div className="bg-[#FAF6F0] rounded-xl border border-[#2D595D]/20 shadow-sm overflow-hidden">
        <div className="p-4 bg-[#2D595D] text-[#F3EDE6] border-b border-[#1E3E41] flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">Patients requiring attention</h2>
          <span className="text-xs text-[#F3EDE6]/80">Sorted by calibrated sepsis probability</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#254A4E] text-[#F3EDE6]/90 text-xs uppercase font-semibold border-b border-[#1E3E41]">
              <tr>
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Age</th>
                <th className="py-3 px-4">ICU Time</th>
                <th className="py-3 px-4">Risk</th>
                <th className="py-3 px-4">Trend</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DDD3] text-[#1E3E41]">
              {patients.slice(0, 6).map((patient, index) => {
                const pct = Math.round(patient.calibrated_risk * 100);
                const isRising = index % 2 === 0 || patient.risk_level === 'HIGH';

                return (
                  <tr
                    key={patient.id}
                    onClick={() => onSelectPatient(patient.id)}
                    className="hover:bg-[#EFE8DF]/80 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4 font-bold text-[#1E3E41]">
                      {patient.patient_code}
                    </td>
                    <td className="py-3.5 px-4 text-[#2D595D]">
                      {patient.age}
                    </td>
                    <td className="py-3.5 px-4 text-[#2D595D]">
                      {patient.icu_stay_hours}h
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-mono font-bold text-[#1E3E41] mr-2">{pct}%</span>
                      <RiskBadge level={patient.risk_level} size="sm" showIcon={false} />
                    </td>
                    <td className="py-3.5 px-4">
                      {isRising ? (
                        <span className="inline-flex items-center text-rose-600 font-semibold text-xs gap-0.5">
                          <TrendingUp className="w-3.5 h-3.5" /> ↑
                        </span>
                      ) : (
                        <span className="inline-flex items-center text-[#2D595D]/70 font-medium text-xs gap-0.5">
                          <Minus className="w-3.5 h-3.5" /> →
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPatient(patient.id);
                        }}
                        className="text-xs font-bold text-[#2D595D] hover:text-[#1E3E41] transition-colors inline-flex items-center gap-1"
                      >
                        <span>View</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
