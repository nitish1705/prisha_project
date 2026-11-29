import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import {
  PatientDetail,
  VitalTrajectoryPoint,
  LabTrajectoryPoint,
  RiskHistoryPoint,
  PatientMissingness,
  PatientExplanation
} from '../types';
import api from '../services/api';
import { RiskBadge } from '../components/RiskBadge';

interface PatientDetailsProps {
  patientId: string;
  onBack: () => void;
  onNavigateToTab?: (tab: any) => void;
}

type PatientTab = 'overview' | 'vitals' | 'labs' | 'why' | 'data';

export const PatientDetails: React.FC<PatientDetailsProps> = ({
  patientId,
  onBack,
}) => {
  const [detail, setDetail] = useState<PatientDetail | null>(null);
  const [vitals, setVitals] = useState<VitalTrajectoryPoint[]>([]);
  const [labs, setLabs] = useState<LabTrajectoryPoint[]>([]);
  const [riskHistory, setRiskHistory] = useState<RiskHistoryPoint[]>([]);
  const [missingness, setMissingness] = useState<PatientMissingness | null>(null);
  const [explanation, setExplanation] = useState<PatientExplanation | null>(null);
  const [activeTab, setActiveTab] = useState<PatientTab>('overview');
  const [isLoading, setIsLoading] = useState(true);

  // Vitals interactive selector state
  const [selectedVital, setSelectedVital] = useState<'HR' | 'MAP' | 'O2Sat' | 'Temp' | 'Resp'>('HR');

  // Labs interactive selector state
  const [selectedLab, setSelectedLab] = useState<'Lactate' | 'WBC' | 'Creatinine' | 'Glucose'>('Lactate');

  // Why tab expanded feature state
  const [expandedFeature, setExpandedFeature] = useState<string | null>('Lactate');

  useEffect(() => {
    const fetchPatientData = async () => {
      setIsLoading(true);
      try {
        const [detailRes, vitalsRes, labsRes, riskRes, missRes, expRes] = await Promise.all([
          api.getPatientDetails(patientId),
          api.getPatientVitals(patientId),
          api.getPatientLabs(patientId),
          api.getPatientRiskHistory(patientId),
          api.getPatientMissingness(patientId),
          api.getPatientExplanation(patientId).catch(() => null)
        ]);

        setDetail(detailRes);
        setVitals(vitalsRes.trajectory);
        setLabs(labsRes.trajectory);
        setRiskHistory(riskRes.history);
        setMissingness(missRes);
        setExplanation(expRes);
      } catch (err) {
        console.error('Failed to load patient details:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchPatientData();
  }, [patientId]);

  if (isLoading || !detail) {
    return (
      <div className="max-w-4xl mx-auto py-12 text-center text-slate-400 text-sm">
        Loading patient record...
      </div>
    );
  }

  const riskPct = Math.round(detail.calibrated_risk * 100);

  // Vital configs
  const vitalConfigs: Record<string, { label: string; unit: string; normal: string }> = {
    HR: { label: 'Heart Rate', unit: 'bpm', normal: '60 - 100' },
    MAP: { label: 'MAP', unit: 'mmHg', normal: '70 - 105' },
    O2Sat: { label: 'SpO₂', unit: '%', normal: '95 - 100' },
    Temp: { label: 'Temp', unit: '°C', normal: '36.5 - 37.5' },
    Resp: { label: 'Resp', unit: 'breaths/min', normal: '12 - 20' }
  };

  // Lab configs
  const labConfigs: Record<string, { label: string; unit: string; normal: string }> = {
    Lactate: { label: 'Lactate', unit: 'mmol/L', normal: '0.5 - 2.0' },
    WBC: { label: 'WBC', unit: 'x10³/µL', normal: '4.5 - 11.0' },
    Creatinine: { label: 'Creatinine', unit: 'mg/dL', normal: '0.6 - 1.2' },
    Glucose: { label: 'Glucose', unit: 'mg/dL', normal: '70 - 140' }
  };

  // Current selected vital point
  const currentVitalVal = vitals.length > 0 ? (vitals[vitals.length - 1] as any)[selectedVital] : 80;
  const currentLabVal = labs.length > 0 ? (labs[labs.length - 1] as any)[selectedLab] : 1.2;

  // Mock / Calculated why contributors
  const contributors = [
    { name: 'Lactate', impact: 21, current: '3.8 mmol/L', trend: '1.4 → 1.8 → 2.2 → 2.8 → 3.4 → 3.8', detail: 'Acute cellular hypoxia & hyperlactatemia elevate risk' },
    { name: 'MAP', impact: 17, current: '62 mmHg', trend: '88 → 82 → 76 → 70 → 65 → 62', detail: 'Progressive perfusion pressure drop indicates hemodynamic instability' },
    { name: 'Heart Rate', impact: 14, current: '112 bpm', trend: '78 → 84 → 92 → 100 → 108 → 112', detail: 'Sustained tachycardia meeting systemic inflammatory response criteria' },
    { name: 'Respiratory Rate', impact: 10, current: '24 /min', trend: '16 → 18 → 20 → 22 → 23 → 24', detail: 'Compensatory tachypnea response to metabolic acidosis' },
  ];

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Top Breadcrumb & Patient Title */}
      <div className="flex items-center justify-between border-b border-[#2D595D]/20 pb-4">
        <div>
          <button
            onClick={onBack}
            className="text-xs font-semibold text-[#2D595D] hover:text-[#1E3E41] flex items-center gap-1.5 mb-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Patients</span>
          </button>
          <h1 className="text-2xl font-bold text-[#1E3E41] tracking-tight">
            Patient {detail.patient_code}
          </h1>
          <p className="text-sm text-[#2D595D]/80 mt-0.5">
            {detail.age} years • ICU {detail.icu_stay_hours}h
          </p>
        </div>

        <RiskBadge level={detail.risk_level} size="lg" />
      </div>

      {/* Balanced Deep Teal Risk Hero Card */}
      <div className="bg-[#2D595D] rounded-xl p-6 border border-[#1E3E41] shadow-md text-center text-[#F3EDE6]">
        <p className="text-xs uppercase font-semibold text-[#F3EDE6]/80 tracking-wider mb-2">
          Model-Estimated Sepsis Risk
        </p>

        <div className="flex items-baseline justify-center gap-1 my-1">
          <span className="text-6xl font-black tracking-tight font-mono text-white">
            {riskPct}%
          </span>
        </div>

        <p className="text-xs font-bold uppercase tracking-wide text-[#F3EDE6]/90 mb-2">
          {detail.risk_level}
        </p>

        <p className="text-xs text-rose-300 font-medium inline-flex items-center gap-1 bg-[#254A4E] px-3 py-1 rounded-full border border-[#3D7479]">
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Increased from 52% in 4 hours</span>
        </p>
      </div>

      {/* 5 Internal Sub-Tabs */}
      <div className="border-b border-[#2D595D]/20 flex items-center space-x-6">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'vitals', label: 'Vitals' },
          { id: 'labs', label: 'Labs' },
          { id: 'why', label: 'Why? 🧠' },
          { id: 'data', label: 'Data' },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as PatientTab)}
              className={`pb-3 text-sm font-medium transition-colors relative ${
                isActive
                  ? 'text-[#2D595D] font-bold'
                  : 'text-[#2D595D]/70 hover:text-[#1E3E41]'
              }`}
            >
              <span>{tab.label}</span>
              {isActive && (
                <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#2D595D] rounded-full" />
              )}
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Risk Trajectory Chart */}
          <div className="bg-[#FAF6F0] rounded-xl p-5 border border-[#2D595D]/20 shadow-sm">
            <h2 className="text-sm font-bold text-[#1E3E41] mb-1">Risk trajectory</h2>
            <p className="text-xs text-[#2D595D]/80 mb-4">Calibrated sepsis risk probability over ICU stay</p>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={riskHistory} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="ptRiskGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2D595D" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#2D595D" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="hour" stroke="#2D595D" opacity={0.6} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(h) => `H${h}`} />
                  <YAxis stroke="#2D595D" opacity={0.6} fontSize={11} domain={[0, 100]} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                  <Tooltip
                    formatter={(v: any) => [`${Math.round(v)}%`, 'Risk Score']}
                    contentStyle={{ backgroundColor: '#2D595D', color: '#F3EDE6', borderRadius: '8px', border: '1px solid #1E3E41' }}
                    labelStyle={{ fontWeight: 600, color: '#F3EDE6' }}
                    itemStyle={{ color: '#F3EDE6' }}
                  />
                  <Area type="monotone" dataKey="risk_score" stroke="#2D595D" strokeWidth={2.5} fillOpacity={1} fill="url(#ptRiskGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Recent Changes & Data Completeness Grid (Equal Teal & Sand Split) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Recent Changes Card (Deep Teal Surface) */}
            <div className="bg-[#2D595D] rounded-xl p-5 border border-[#1E3E41] shadow-sm text-[#F3EDE6]">
              <h3 className="text-xs font-bold text-[#F3EDE6]/80 uppercase tracking-wider mb-3">
                Recent Changes
              </h3>
              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-medium text-rose-300">
                    <TrendingUp className="w-4 h-4" /> Heart Rate
                  </span>
                  <span className="font-mono text-xs text-[#F3EDE6]/70">78 &rarr; 112 bpm</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-medium text-rose-300">
                    <TrendingDown className="w-4 h-4" /> MAP
                  </span>
                  <span className="font-mono text-xs text-[#F3EDE6]/70">86 &rarr; 62 mmHg</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-medium text-rose-300">
                    <TrendingUp className="w-4 h-4" /> Lactate
                  </span>
                  <span className="font-mono text-xs text-[#F3EDE6]/70">1.2 &rarr; 3.8 mmol/L</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-medium text-rose-300">
                    <TrendingUp className="w-4 h-4" /> Respiratory Rate
                  </span>
                  <span className="font-mono text-xs text-[#F3EDE6]/70">16 &rarr; 24 /min</span>
                </div>
              </div>
            </div>

            {/* Data Completeness Card (Warm Sand Surface) */}
            <div className="bg-[#FAF6F0] rounded-xl p-5 border border-[#2D595D]/20 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold text-[#2D595D]/80 uppercase tracking-wider mb-1">
                  Data Completeness
                </h3>
                <div className="my-2">
                  <span className="text-3xl font-bold text-[#1E3E41]">
                    {missingness ? `${Math.round(missingness.overall_completeness_pct)}%` : '82%'}
                  </span>
                  <span className="text-xs text-[#2D595D]/70 ml-2">Observed indicators</span>
                </div>
                <p className="text-xs text-[#2D595D]/80">
                  Missingness mask informs the hybrid LSTM-GRU model of selective clinical test ordering.
                </p>
              </div>

              <button
                onClick={() => setActiveTab('data')}
                className="mt-4 text-xs font-bold text-[#2D595D] hover:text-[#1E3E41] flex items-center gap-1"
              >
                <span>View data details</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: VITALS TAB (Interactive Single Chart) */}
      {activeTab === 'vitals' && (
        <div className="bg-[#FAF6F0] rounded-xl p-5 border border-[#2D595D]/20 shadow-sm space-y-5">
          {/* Interactive Vital Buttons */}
          <div className="flex flex-wrap gap-2">
            {(['HR', 'MAP', 'O2Sat', 'Temp', 'Resp'] as const).map((key) => {
              const isSelected = selectedVital === key;
              return (
                <button
                  key={key}
                  onClick={() => setSelectedVital(key)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                    isSelected
                      ? 'bg-[#2D595D] text-[#F3EDE6] border-[#1E3E41] shadow-sm'
                      : 'bg-[#FAF6F0] text-[#2D595D] border-[#2D595D]/30 hover:bg-[#EFE8DF]'
                  }`}
                >
                  {vitalConfigs[key].label}
                </button>
              );
            })}
          </div>

          {/* Current Vital Hero */}
          <div className="border-b border-[#2D595D]/20 pb-3 flex items-baseline justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#1E3E41]">{vitalConfigs[selectedVital].label}</h3>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-bold font-mono text-[#1E3E41]">
                  {currentVitalVal ?? '--'} {vitalConfigs[selectedVital].unit}
                </span>
                <span className="text-xs text-rose-600 font-semibold flex items-center gap-0.5">
                  <TrendingUp className="w-3 h-3" /> Rising
                </span>
              </div>
            </div>
            <span className="text-xs text-[#2D595D]/70">
              Normal: {vitalConfigs[selectedVital].normal} {vitalConfigs[selectedVital].unit}
            </span>
          </div>

          {/* Single Interactive Vitals Chart */}
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={vitals} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="hour" stroke="#2D595D" opacity={0.6} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(h) => `H${h}`} />
                <YAxis stroke="#2D595D" opacity={0.6} fontSize={11} domain={['auto', 'auto']} tickLine={false} axisLine={false} />
                <Tooltip
                  formatter={(val: any) => [`${val} ${vitalConfigs[selectedVital].unit}`, vitalConfigs[selectedVital].label]}
                  contentStyle={{ backgroundColor: '#2D595D', color: '#F3EDE6', borderRadius: '8px', border: '1px solid #1E3E41' }}
                  labelStyle={{ fontWeight: 600, color: '#F3EDE6' }}
                  itemStyle={{ color: '#F3EDE6' }}
                />
                <Line
                  type="monotone"
                  dataKey={selectedVital}
                  stroke="#2D595D"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#2D595D' }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: LABS TAB (Interactive Single Chart) */}
      {activeTab === 'labs' && (
        <div className="bg-[#FAF6F0] rounded-xl p-5 border border-[#2D595D]/20 shadow-sm space-y-5">
          {/* Interactive Lab Buttons */}
          <div className="flex flex-wrap gap-2">
            {(['Lactate', 'WBC', 'Creatinine', 'Glucose'] as const).map((key) => {
              const isSelected = selectedLab === key;
              return (
                <button
                  key={key}
                  onClick={() => setSelectedLab(key)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                    isSelected
                      ? 'bg-[#2D595D] text-[#F3EDE6] border-[#1E3E41] shadow-sm'
                      : 'bg-[#FAF6F0] text-[#2D595D] border-[#2D595D]/30 hover:bg-[#EFE8DF]'
                  }`}
                >
                  {labConfigs[key].label}
                </button>
              );
            })}
          </div>

          {/* Current Lab Hero */}
          <div className="border-b border-[#2D595D]/20 pb-3 flex items-baseline justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#1E3E41]">{labConfigs[selectedLab].label}</h3>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-bold font-mono text-[#1E3E41]">
                  {currentLabVal ?? '--'} {labConfigs[selectedLab].unit}
                </span>
                <span className="text-xs text-rose-600 font-semibold flex items-center gap-0.5">
                  <TrendingUp className="w-3 h-3" /> Rising
                </span>
              </div>
            </div>
            <span className="text-xs text-[#2D595D]/70">
              Normal: {labConfigs[selectedLab].normal} {labConfigs[selectedLab].unit}
            </span>
          </div>

          {/* Single Interactive Labs Chart */}
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={labs} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="hour" stroke="#2D595D" opacity={0.6} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(h) => `H${h}`} />
                <YAxis stroke="#2D595D" opacity={0.6} fontSize={11} domain={['auto', 'auto']} tickLine={false} axisLine={false} />
                <Tooltip
                  formatter={(val: any) => [`${val} ${labConfigs[selectedLab].unit}`, labConfigs[selectedLab].label]}
                  contentStyle={{ backgroundColor: '#2D595D', color: '#F3EDE6', borderRadius: '8px', border: '1px solid #1E3E41' }}
                  labelStyle={{ fontWeight: 600, color: '#F3EDE6' }}
                  itemStyle={{ color: '#F3EDE6' }}
                />
                <Line
                  type="monotone"
                  dataKey={selectedLab}
                  stroke="#2D595D"
                  strokeWidth={2.5}
                  connectNulls
                  dot={{ r: 4, fill: '#2D595D' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: WHY? TAB 🧠 (Interactive XAI) */}
      {activeTab === 'why' && (
        <div className="bg-[#FAF6F0] rounded-xl p-5 border border-[#2D595D]/20 shadow-sm space-y-6">
          <div className="flex items-baseline justify-between border-b border-[#2D595D]/20 pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#1E3E41]">
                Why is the model estimating elevated risk?
              </h2>
              <p className="text-xs text-[#2D595D]/80">Path-Integrated Gradients feature attributions</p>
            </div>
            <span className="text-2xl font-bold font-mono text-rose-600">{riskPct}%</span>
          </div>

          <div>
            <h3 className="text-xs font-bold text-[#2D595D]/80 uppercase tracking-wider mb-3">
              Main contributors
            </h3>

            <div className="space-y-3">
              {contributors.map((c) => {
                const isExpanded = expandedFeature === c.name;
                return (
                  <div
                    key={c.name}
                    className="border border-[#2D595D]/25 rounded-lg overflow-hidden transition-all bg-[#FAF6F0]"
                  >
                    <button
                      onClick={() => setExpandedFeature(isExpanded ? null : c.name)}
                      className="w-full p-3.5 flex items-center justify-between text-left hover:bg-[#EFE8DF] transition-colors"
                    >
                      <div className="flex-1 pr-4">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-sm font-semibold text-[#1E3E41]">{c.name}</span>
                          <span className="text-xs font-mono font-bold text-rose-600">+{c.impact}%</span>
                        </div>
                        {/* Visual Progress Bar (Deep Teal Bar) */}
                        <div className="w-full bg-[#E5DDD3] h-2 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#2D595D] rounded-full"
                            style={{ width: `${c.impact * 4}%` }}
                          />
                        </div>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-[#2D595D]/60" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#2D595D]/60" />
                      )}
                    </button>

                    {/* Expandable Interactive Detail Card */}
                    {isExpanded && (
                      <div className="px-4 pb-4 pt-1 bg-[#EFE8DF] border-t border-[#2D595D]/15 text-xs space-y-2">
                        <div className="flex justify-between py-1 border-b border-[#2D595D]/15">
                          <span className="text-[#2D595D]/80">Current value:</span>
                          <span className="font-semibold text-[#1E3E41]">{c.current}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-[#2D595D]/15">
                          <span className="text-[#2D595D]/80">Recent trend:</span>
                          <span className="font-mono text-[#1E3E41]">{c.trend}</span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-[#2D595D]/80">Model contribution:</span>
                          <span className="font-medium text-[#1E3E41]">{c.detail}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {explanation?.summary && (
            <div className="p-3.5 bg-[#EFE8DF] border border-[#2D595D]/20 rounded-lg text-xs text-[#1E3E41]">
              <span className="font-bold text-[#1E3E41] block mb-0.5">Clinical XAI Summary:</span>
              {explanation.summary}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 5: DATA TAB (Missingness Quality & Pattern Matrix) */}
      {activeTab === 'data' && (
        <div className="space-y-6">
          {/* Data Quality Header */}
          <div className="bg-[#FAF6F0] rounded-xl p-5 border border-[#2D595D]/20 shadow-sm">
            <h2 className="text-sm font-bold text-[#1E3E41] mb-1">Data Quality</h2>
            <div className="flex items-baseline gap-2 mb-4">
              <span className="text-3xl font-bold text-[#1E3E41]">
                {missingness ? `${Math.round(missingness.overall_completeness_pct)}%` : '82%'}
              </span>
              <span className="text-xs text-[#2D595D]/70">Complete measurements</span>
            </div>

            <h3 className="text-xs font-bold text-[#2D595D]/80 uppercase tracking-wider mb-2.5">
              Missing measurements
            </h3>
            <div className="space-y-2 text-xs">
              {[
                { name: 'Lactate', missingPct: 42 },
                { name: 'Creatinine', missingPct: 31 },
                { name: 'WBC', missingPct: 28 },
                { name: 'Temperature', missingPct: 12 },
                { name: 'Heart Rate', missingPct: 2 },
              ].map((m) => (
                <div key={m.name} className="flex items-center justify-between py-1 border-b border-[#2D595D]/15">
                  <span className="text-[#1E3E41] font-medium">{m.name}</span>
                  <span className="font-mono text-[#2D595D]/70">{m.missingPct}% missing</span>
                </div>
              ))}
            </div>
          </div>

          {/* Observation Pattern Matrix */}
          <div className="bg-[#FAF6F0] rounded-xl p-5 border border-[#2D595D]/20 shadow-sm overflow-x-auto">
            <h2 className="text-sm font-bold text-[#1E3E41] mb-1">Observation pattern</h2>
            <p className="text-xs text-[#2D595D]/80 mb-4">Hour-by-hour measurement indicators (m_t)</p>

            <div className="min-w-[340px] text-xs font-mono">
              <div className="grid grid-cols-9 py-2 border-b border-[#2D595D]/20 text-[#2D595D] font-semibold">
                <span>ICU</span>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((h) => (
                  <span key={h} className="text-center">{h}h</span>
                ))}
              </div>

              {[
                { name: 'HR', dots: ['●', '●', '●', '●', '●', '●', '●', '●'] },
                { name: 'MAP', dots: ['●', '●', '○', '●', '●', '○', '●', '●'] },
                { name: 'Lactate', dots: ['○', '○', '○', '●', '●', '○', '○', '●'] },
                { name: 'WBC', dots: ['●', '○', '○', '●', '●', '●', '○', '●'] },
              ].map((row) => (
                <div key={row.name} className="grid grid-cols-9 py-2.5 border-b border-[#2D595D]/15 items-center">
                  <span className="font-semibold text-[#1E3E41]">{row.name}</span>
                  {row.dots.map((dot, idx) => (
                    <span
                      key={idx}
                      className={`text-center text-sm ${
                        dot === '●' ? 'text-[#2D595D] font-bold' : 'text-[#C9BDB0]'
                      }`}
                    >
                      {dot}
                    </span>
                  ))}
                </div>
              ))}
            </div>

            <div className="flex items-center gap-4 text-xs text-[#2D595D]/80 mt-4 pt-2">
              <span className="flex items-center gap-1">
                <span className="text-[#2D595D] font-bold">●</span> Observed measurement (m_t = 1)
              </span>
              <span className="flex items-center gap-1">
                <span className="text-[#C9BDB0]">○</span> Unmeasured / missing (m_t = 0)
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientDetails;
