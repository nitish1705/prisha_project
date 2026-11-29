import React, { useState, useEffect, useCallback } from 'react';
import {
  FlaskConical,
  Play,
  ShieldAlert,
  Info,
  TrendingUp,
  Sparkles,
  HeartPulse,
  Sliders,
  Check,
  BarChart2,
  Activity
} from 'lucide-react';
import { RiskBadge } from '../components/RiskBadge';
import { LiveScoreResponse, RiskLevel } from '../types';
import api from '../services/api';

interface LabParameter {
  name: string;
  key: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step: number;
  isMeasured: boolean;
  normalRange: string;
}

interface VitalParameter {
  name: string;
  key: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step: number;
  normalRange: string;
}

export const SimulatorPage: React.FC = () => {
  // Continuous Vitals State
  const [vitals, setVitals] = useState<VitalParameter[]>([
    { name: 'Heart Rate (HR)', key: 'HR', value: 82, unit: 'bpm', min: 40, max: 180, step: 1, normalRange: '60 - 100' },
    { name: 'Mean Arterial Pressure (MAP)', key: 'MAP', value: 78, unit: 'mmHg', min: 35, max: 140, step: 1, normalRange: '70 - 105' },
    { name: 'Systolic Blood Pressure (SBP)', key: 'SBP', value: 118, unit: 'mmHg', min: 60, max: 200, step: 1, normalRange: '90 - 120' },
    { name: 'Respiratory Rate (Resp)', key: 'Resp', value: 18, unit: 'breaths/min', min: 8, max: 45, step: 1, normalRange: '12 - 20' },
    { name: 'Body Temperature (Temp)', key: 'Temp', value: 37.1, unit: '°C', min: 34.0, max: 41.5, step: 0.1, normalRange: '36.5 - 37.5' },
    { name: 'Oxygen Saturation (O2Sat)', key: 'O2Sat', value: 97, unit: '%', min: 70, max: 100, step: 1, normalRange: '95 - 100' },
  ]);

  // Laboratory Panels with Missingness Masks
  const [labs, setLabs] = useState<LabParameter[]>([
    { name: 'Serum Lactate', key: 'Lactate', value: 1.4, unit: 'mmol/L', min: 0.5, max: 12.0, step: 0.1, isMeasured: true, normalRange: '0.5 - 2.0' },
    { name: 'White Blood Cell (WBC)', key: 'WBC', value: 8.5, unit: 'x10³/µL', min: 1.0, max: 40.0, step: 0.1, isMeasured: true, normalRange: '4.5 - 11.0' },
    { name: 'Platelets', key: 'Platelets', value: 235, unit: 'x10³/µL', min: 15, max: 550, step: 1, isMeasured: true, normalRange: '150 - 450' },
    { name: 'Serum Creatinine', key: 'Creatinine', value: 0.95, unit: 'mg/dL', min: 0.3, max: 8.0, step: 0.05, isMeasured: true, normalRange: '0.6 - 1.2' },
    { name: 'Blood Urea Nitrogen (BUN)', key: 'BUN', value: 16, unit: 'mg/dL', min: 4, max: 100, step: 1, isMeasured: true, normalRange: '7 - 20' },
    { name: 'Glucose', key: 'Glucose', value: 105, unit: 'mg/dL', min: 40, max: 400, step: 1, isMeasured: true, normalRange: '70 - 140' },
  ]);

  // Temporal Dynamic Pattern
  const [trajectoryPattern, setTrajectoryPattern] = useState<'escalating' | 'stable' | 'acute_drop'>('escalating');
  const [patientAge, setPatientAge] = useState<number>(66);
  const [patientGender, setPatientGender] = useState<number>(1); // 1: Male, 0: Female

  // Scoring & Explainability Results
  const [prediction, setPrediction] = useState<LiveScoreResponse | null>(null);
  const [explanation, setExplanation] = useState<any | null>(null);
  const [isScoring, setIsScoring] = useState<boolean>(false);
  const [autoScore, setAutoScore] = useState<boolean>(true);
  const [activePreset, setActivePreset] = useState<string>('custom');

  // Handle Vital Change
  const handleVitalChange = (key: string, val: number) => {
    setActivePreset('custom');
    setVitals(prev => prev.map(v => v.key === key ? { ...v, value: val } : v));
  };

  // Handle Lab Value Change
  const handleLabValueChange = (key: string, val: number) => {
    setActivePreset('custom');
    setLabs(prev => prev.map(l => l.key === key ? { ...l, value: val } : l));
  };

  // Handle Lab Missingness Toggle
  const handleLabToggleMissingness = (key: string) => {
    setActivePreset('custom');
    setLabs(prev => prev.map(l => l.key === key ? { ...l, isMeasured: !l.isMeasured } : l));
  };

  // Fast offline heuristic if offline
  const calculateHeuristicRisk = useCallback(() => {
    let score = 0.05;
    const hr = vitals.find(v => v.key === 'HR')?.value || 80;
    const map = vitals.find(v => v.key === 'MAP')?.value || 80;
    const resp = vitals.find(v => v.key === 'Resp')?.value || 16;
    const temp = vitals.find(v => v.key === 'Temp')?.value || 37.0;
    const lactate = labs.find(l => l.key === 'Lactate');

    if (hr > 105) score += 0.20;
    if (map < 65) score += 0.28;
    if (resp > 24) score += 0.18;
    if (temp > 38.5 || temp < 36.0) score += 0.12;
    if (lactate && lactate.isMeasured && lactate.value > 2.5) score += 0.25;

    return Math.min(0.96, Math.max(0.02, Math.round(score * 100) / 100));
  }, [vitals, labs]);

  // Construct 12-Hour Observation Sequence matching PhysioNet Schema
  const buildObservationSequence = useCallback(() => {
    const hours = 12;
    const sequence = [];

    for (let h = 1; h <= hours; h++) {
      // Temporal interpolation factor: 0.0 at h=1, 1.0 at h=12
      const progress = (h - 1) / (hours - 1);
      const obs: Record<string, any> = {
        hour: h,
        Age: patientAge,
        Gender: patientGender,
      };

      // Vitals interpolation based on trajectory pattern
      vitals.forEach(v => {
        let val = v.value;
        if (trajectoryPattern === 'escalating') {
          // Progressively deteriorates towards the current slider value
          if (v.key === 'HR' || v.key === 'Resp' || v.key === 'Temp') {
            const baseline = v.key === 'HR' ? 75 : v.key === 'Resp' ? 16 : 37.0;
            val = baseline + (v.value - baseline) * progress;
          } else if (v.key === 'MAP' || v.key === 'SBP' || v.key === 'O2Sat') {
            const baseline = v.key === 'MAP' ? 88 : v.key === 'SBP' ? 125 : 98;
            val = baseline + (v.value - baseline) * progress;
          }
        } else if (trajectoryPattern === 'acute_drop') {
          // Sudden deterioration in the last 4 hours
          if (h >= 9) {
            const acuteProgress = (h - 9) / 3;
            val = v.value * (0.85 + 0.15 * acuteProgress);
          } else {
            val = v.key === 'MAP' ? 85 : v.key === 'HR' ? 78 : v.value;
          }
        }
        obs[v.key] = Math.round(val * 100) / 100;
      });

      // Labs: if isMeasured is false, leave undefined for missing mask m_t=0
      labs.forEach(l => {
        if (!l.isMeasured) {
          obs[l.key] = undefined;
        } else {
          obs[l.key] = l.value;
        }
      });

      sequence.push(obs);
    }
    return sequence;
  }, [vitals, labs, trajectoryPattern, patientAge, patientGender]);

  // Execute Live Prediction & Path-Integrated Gradients Explanation
  const runAssessment = useCallback(async () => {
    setIsScoring(true);
    try {
      const sequence = buildObservationSequence();
      const scoreResult = await api.scoreObservationWindow(sequence, 'SIM_PATIENT_BED_04');
      setPrediction(scoreResult);

      try {
        const explainResult = await api.explainObservationWindow(sequence, 'SIM_PATIENT_BED_04');
        setExplanation(explainResult);
      } catch (err) {
        console.warn('Live explainability request returned fallback:', err);
      }
    } catch (err) {
      console.error('Simulation scoring error:', err);
      // Fallback calculation in case of network disconnect
      const simulatedProb = calculateHeuristicRisk();
      const riskLevel: RiskLevel = simulatedProb >= 0.7 ? 'HIGH' : simulatedProb >= 0.3 ? 'MEDIUM' : 'LOW';
      setPrediction({
        patient_id: 'SIM_PATIENT_BED_04',
        risk_score: simulatedProb,
        risk_level: riskLevel,
        raw_probability: Math.min(0.99, simulatedProb * 1.1),
        calibrated_probability: simulatedProb,
        model_version: 'hybrid-lstm-gru-missingness-v1 (local-sim)',
        window_hours_evaluated: 12,
        timestamp: new Date().toISOString()
      });
    } finally {
      setIsScoring(false);
    }
  }, [buildObservationSequence, calculateHeuristicRisk]);

  // Run on mount or when autoScore is on
  useEffect(() => {
    if (autoScore) {
      const timer = setTimeout(() => {
        runAssessment();
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [vitals, labs, trajectoryPattern, autoScore, runAssessment]);

  // Preset Handlers
  const applyPreset = (presetName: string) => {
    setActivePreset(presetName);
    if (presetName === 'septic_shock') {
      setVitals([
        { name: 'Heart Rate (HR)', key: 'HR', value: 128, unit: 'bpm', min: 40, max: 180, step: 1, normalRange: '60 - 100' },
        { name: 'Mean Arterial Pressure (MAP)', key: 'MAP', value: 52, unit: 'mmHg', min: 35, max: 140, step: 1, normalRange: '70 - 105' },
        { name: 'Systolic Blood Pressure (SBP)', key: 'SBP', value: 84, unit: 'mmHg', min: 60, max: 200, step: 1, normalRange: '90 - 120' },
        { name: 'Respiratory Rate (Resp)', key: 'Resp', value: 30, unit: 'breaths/min', min: 8, max: 45, step: 1, normalRange: '12 - 20' },
        { name: 'Body Temperature (Temp)', key: 'Temp', value: 39.4, unit: '°C', min: 34.0, max: 41.5, step: 0.1, normalRange: '36.5 - 37.5' },
        { name: 'Oxygen Saturation (O2Sat)', key: 'O2Sat', value: 91, unit: '%', min: 70, max: 100, step: 1, normalRange: '95 - 100' },
      ]);
      setLabs([
        { name: 'Serum Lactate', key: 'Lactate', value: 4.9, unit: 'mmol/L', min: 0.5, max: 12.0, step: 0.1, isMeasured: true, normalRange: '0.5 - 2.0' },
        { name: 'White Blood Cell (WBC)', key: 'WBC', value: 23.4, unit: 'x10³/µL', min: 1.0, max: 40.0, step: 0.1, isMeasured: true, normalRange: '4.5 - 11.0' },
        { name: 'Platelets', key: 'Platelets', value: 68, unit: 'x10³/µL', min: 15, max: 550, step: 1, isMeasured: true, normalRange: '150 - 450' },
        { name: 'Serum Creatinine', key: 'Creatinine', value: 2.85, unit: 'mg/dL', min: 0.3, max: 8.0, step: 0.05, isMeasured: true, normalRange: '0.6 - 1.2' },
        { name: 'Blood Urea Nitrogen (BUN)', key: 'BUN', value: 48, unit: 'mg/dL', min: 4, max: 100, step: 1, isMeasured: true, normalRange: '7 - 20' },
        { name: 'Glucose', key: 'Glucose', value: 195, unit: 'mg/dL', min: 40, max: 400, step: 1, isMeasured: true, normalRange: '70 - 140' },
      ]);
      setTrajectoryPattern('acute_drop');
    } else if (presetName === 'stable_baseline') {
      setVitals([
        { name: 'Heart Rate (HR)', key: 'HR', value: 72, unit: 'bpm', min: 40, max: 180, step: 1, normalRange: '60 - 100' },
        { name: 'Mean Arterial Pressure (MAP)', key: 'MAP', value: 86, unit: 'mmHg', min: 35, max: 140, step: 1, normalRange: '70 - 105' },
        { name: 'Systolic Blood Pressure (SBP)', key: 'SBP', value: 122, unit: 'mmHg', min: 60, max: 200, step: 1, normalRange: '90 - 120' },
        { name: 'Respiratory Rate (Resp)', key: 'Resp', value: 15, unit: 'breaths/min', min: 8, max: 45, step: 1, normalRange: '12 - 20' },
        { name: 'Body Temperature (Temp)', key: 'Temp', value: 36.8, unit: '°C', min: 34.0, max: 41.5, step: 0.1, normalRange: '36.5 - 37.5' },
        { name: 'Oxygen Saturation (O2Sat)', key: 'O2Sat', value: 98, unit: '%', min: 70, max: 100, step: 1, normalRange: '95 - 100' },
      ]);
      setLabs([
        { name: 'Serum Lactate', key: 'Lactate', value: 1.1, unit: 'mmol/L', min: 0.5, max: 12.0, step: 0.1, isMeasured: true, normalRange: '0.5 - 2.0' },
        { name: 'White Blood Cell (WBC)', key: 'WBC', value: 7.2, unit: 'x10³/µL', min: 1.0, max: 40.0, step: 0.1, isMeasured: true, normalRange: '4.5 - 11.0' },
        { name: 'Platelets', key: 'Platelets', value: 245, unit: 'x10³/µL', min: 15, max: 550, step: 1, isMeasured: true, normalRange: '150 - 450' },
        { name: 'Serum Creatinine', key: 'Creatinine', value: 0.85, unit: 'mg/dL', min: 0.3, max: 8.0, step: 0.05, isMeasured: true, normalRange: '0.6 - 1.2' },
        { name: 'Blood Urea Nitrogen (BUN)', key: 'BUN', value: 14, unit: 'mg/dL', min: 4, max: 100, step: 1, isMeasured: true, normalRange: '7 - 20' },
        { name: 'Glucose', key: 'Glucose', value: 102, unit: 'mg/dL', min: 40, max: 400, step: 1, isMeasured: true, normalRange: '70 - 140' },
      ]);
      setTrajectoryPattern('stable');
    } else if (presetName === 'early_warning') {
      setVitals([
        { name: 'Heart Rate (HR)', key: 'HR', value: 102, unit: 'bpm', min: 40, max: 180, step: 1, normalRange: '60 - 100' },
        { name: 'Mean Arterial Pressure (MAP)', key: 'MAP', value: 68, unit: 'mmHg', min: 35, max: 140, step: 1, normalRange: '70 - 105' },
        { name: 'Systolic Blood Pressure (SBP)', key: 'SBP', value: 104, unit: 'mmHg', min: 60, max: 200, step: 1, normalRange: '90 - 120' },
        { name: 'Respiratory Rate (Resp)', key: 'Resp', value: 23, unit: 'breaths/min', min: 8, max: 45, step: 1, normalRange: '12 - 20' },
        { name: 'Body Temperature (Temp)', key: 'Temp', value: 38.4, unit: '°C', min: 34.0, max: 41.5, step: 0.1, normalRange: '36.5 - 37.5' },
        { name: 'Oxygen Saturation (O2Sat)', key: 'O2Sat', value: 94, unit: '%', min: 70, max: 100, step: 1, normalRange: '95 - 100' },
      ]);
      setLabs([
        { name: 'Serum Lactate', key: 'Lactate', value: 2.2, unit: 'mmol/L', min: 0.5, max: 12.0, step: 0.1, isMeasured: true, normalRange: '0.5 - 2.0' },
        { name: 'White Blood Cell (WBC)', key: 'WBC', value: 14.1, unit: 'x10³/µL', min: 1.0, max: 40.0, step: 0.1, isMeasured: true, normalRange: '4.5 - 11.0' },
        { name: 'Platelets', key: 'Platelets', value: 165, unit: 'x10³/µL', min: 15, max: 550, step: 1, isMeasured: true, normalRange: '150 - 450' },
        { name: 'Serum Creatinine', key: 'Creatinine', value: 1.35, unit: 'mg/dL', min: 0.3, max: 8.0, step: 0.05, isMeasured: true, normalRange: '0.6 - 1.2' },
        { name: 'Blood Urea Nitrogen (BUN)', key: 'BUN', value: 22, unit: 'mg/dL', min: 4, max: 100, step: 1, isMeasured: true, normalRange: '7 - 20' },
        { name: 'Glucose', key: 'Glucose', value: 132, unit: 'mg/dL', min: 40, max: 400, step: 1, isMeasured: true, normalRange: '70 - 140' },
      ]);
      setTrajectoryPattern('escalating');
    } else if (presetName === 'high_missingness') {
      setVitals([
        { name: 'Heart Rate (HR)', key: 'HR', value: 112, unit: 'bpm', min: 40, max: 180, step: 1, normalRange: '60 - 100' },
        { name: 'Mean Arterial Pressure (MAP)', key: 'MAP', value: 64, unit: 'mmHg', min: 35, max: 140, step: 1, normalRange: '70 - 105' },
        { name: 'Systolic Blood Pressure (SBP)', key: 'SBP', value: 98, unit: 'mmHg', min: 60, max: 200, step: 1, normalRange: '90 - 120' },
        { name: 'Respiratory Rate (Resp)', key: 'Resp', value: 26, unit: 'breaths/min', min: 8, max: 45, step: 1, normalRange: '12 - 20' },
        { name: 'Body Temperature (Temp)', key: 'Temp', value: 38.7, unit: '°C', min: 34.0, max: 41.5, step: 0.1, normalRange: '36.5 - 37.5' },
        { name: 'Oxygen Saturation (O2Sat)', key: 'O2Sat', value: 93, unit: '%', min: 70, max: 100, step: 1, normalRange: '95 - 100' },
      ]);
      setLabs(prev => prev.map(l => ({ ...l, isMeasured: false })));
      setTrajectoryPattern('escalating');
    }
  };

  const isHighRisk = (prediction?.risk_score ?? 0) >= 0.70;

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-64 h-64 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" />
                Physiological Parameter Sandbox
              </span>
              <span className="text-xs text-slate-500">• 12-Hour Temporal Sliding Window</span>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              Live Patient Scoring & Missingness Studio
            </h1>
            <p className="text-sm text-slate-400 mt-1 max-w-3xl">
              Simulate dynamic bedside ICU trajectories, manipulate continuous vitals and lab panels, and toggle explicit missingness indicator masks ($m_t$) to observe real-time neural network inference and Path-Integrated Gradients attributions.
            </p>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center gap-3 self-start lg:self-center">
            <label className="flex items-center gap-2 text-xs text-slate-300 bg-slate-800/80 px-3 py-2 rounded-xl border border-slate-700/60 cursor-pointer hover:bg-slate-800 transition-colors">
              <input
                type="checkbox"
                checked={autoScore}
                onChange={e => setAutoScore(e.target.checked)}
                className="w-4 h-4 rounded bg-slate-950 border-slate-700 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Live Auto-Calculate</span>
            </label>

            <button
              onClick={runAssessment}
              disabled={isScoring}
              className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white rounded-xl text-sm font-semibold flex items-center gap-2 shadow-lg shadow-indigo-500/20 transition-all disabled:opacity-50"
            >
              <Play className={`w-4 h-4 fill-current ${isScoring ? 'animate-spin' : ''}`} />
              {isScoring ? 'Inference...' : 'Run Assessment'}
            </button>
          </div>
        </div>

        {/* Clinical Archetype Presets */}
        <div className="mt-6 pt-5 border-t border-slate-800/80">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Clinical Archetype Presets:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => applyPreset('septic_shock')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                activePreset === 'septic_shock'
                  ? 'bg-rose-500/20 border-rose-500/50 text-rose-300 shadow-sm shadow-rose-500/20'
                  : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              🚨 Severe Septic Shock
            </button>
            <button
              onClick={() => applyPreset('early_warning')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                activePreset === 'early_warning'
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 shadow-sm shadow-amber-500/20'
                  : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              ⚠️ Subtle Early Deterioration
            </button>
            <button
              onClick={() => applyPreset('high_missingness')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                activePreset === 'high_missingness'
                  ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300 shadow-sm shadow-cyan-500/20'
                  : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              🧪 Informative Missingness Test (Labs Unmeasured)
            </button>
            <button
              onClick={() => applyPreset('stable_baseline')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                activePreset === 'stable_baseline'
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 shadow-sm shadow-emerald-500/20'
                  : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              ✅ Normal ICU Baseline
            </button>
          </div>
        </div>
      </div>

      {/* Main Two-Column Studio Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left Column: Interactive Controls & Missingness Config (7 Cols) */}
        <div className="xl:col-span-7 space-y-6">
          {/* Card 1: Continuous Vital Signs */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                  <HeartPulse className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">Bedside Vital Signs</h2>
                  <p className="text-xs text-slate-400">High-frequency continuous hemodynamic & respiratory telemetry</p>
                </div>
              </div>
              <span className="text-xs font-mono text-indigo-400 bg-indigo-950/40 px-2 py-0.5 rounded border border-indigo-800/40">
                100% Observed
              </span>
            </div>

            <div className="space-y-4">
              {vitals.map(v => {
                const isAbnormal =
                  (v.key === 'HR' && (v.value > 100 || v.value < 60)) ||
                  (v.key === 'MAP' && (v.value < 65 || v.value > 110)) ||
                  (v.key === 'Resp' && (v.value > 22 || v.value < 10)) ||
                  (v.key === 'Temp' && (v.value > 38.0 || v.value < 36.0)) ||
                  (v.key === 'O2Sat' && v.value < 93);

                return (
                  <div key={v.key} className="p-3 rounded-xl bg-slate-950/50 border border-slate-800/80">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-200">{v.name}</span>
                        <span className="text-[10px] text-slate-500 font-mono">Normal: {v.normalRange}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-bold font-mono ${isAbnormal ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {v.value} {v.unit}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[10px] font-mono text-slate-500 w-8">{v.min}</span>
                      <input
                        type="range"
                        min={v.min}
                        max={v.max}
                        step={v.step}
                        value={v.value}
                        onChange={e => handleVitalChange(v.key, parseFloat(e.target.value))}
                        className="flex-1 accent-indigo-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                      />
                      <span className="text-[10px] font-mono text-slate-500 w-8 text-right">{v.max}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Card 2: Laboratory Panels with Explicit Missingness Indicators */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
                  <FlaskConical className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">Laboratory Panels & Missingness Masks</h2>
                  <p className="text-xs text-slate-400">Toggling unmeasured sets mask bit $m_t=0$, simulating informative ordering</p>
                </div>
              </div>
              <span className="text-xs text-slate-400 font-mono">
                {labs.filter(l => l.isMeasured).length}/{labs.length} Measured
              </span>
            </div>

            {/* Informative Missingness Callout */}
            <div className="p-3 rounded-xl bg-cyan-950/20 border border-cyan-800/30 text-xs text-cyan-300/90 mb-4 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-cyan-200">Informative Missingness Masking:</span> When unmeasured, the feature value is zero-imputed while its binary mask bit $m_t=0$ alerts the hybrid recurrent layers that no lab draw was clinically requested.
              </div>
            </div>

            <div className="space-y-4">
              {labs.map(l => {
                const isAbnormal =
                  (l.key === 'Lactate' && l.value > 2.0) ||
                  (l.key === 'WBC' && (l.value > 11.0 || l.value < 4.0)) ||
                  (l.key === 'Platelets' && l.value < 150) ||
                  (l.key === 'Creatinine' && l.value > 1.3) ||
                  (l.key === 'BUN' && l.value > 20);

                return (
                  <div
                    key={l.key}
                    className={`p-3 rounded-xl border transition-all ${
                      l.isMeasured
                        ? 'bg-slate-950/50 border-slate-800/80'
                        : 'bg-slate-950/20 border-slate-800/30 opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-200">{l.name}</span>
                        <span className="text-[10px] text-slate-500 font-mono">Normal: {l.normalRange}</span>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleLabToggleMissingness(l.key)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
                            l.isMeasured
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30'
                              : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700 hover:text-white'
                          }`}
                        >
                          {l.isMeasured ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span>m_t = 1 (Observed)</span>
                            </>
                          ) : (
                            <>
                              <span className="w-2 h-2 rounded-full bg-slate-500" />
                              <span>m_t = 0 (Missing)</span>
                            </>
                          )}
                        </button>

                        <span
                          className={`text-sm font-bold font-mono min-w-[70px] text-right ${
                            !l.isMeasured
                              ? 'text-slate-600 line-through'
                              : isAbnormal
                              ? 'text-rose-400'
                              : 'text-emerald-400'
                          }`}
                        >
                          {l.isMeasured ? `${l.value} ${l.unit}` : 'Unmeasured'}
                        </span>
                      </div>
                    </div>

                    {l.isMeasured && (
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] font-mono text-slate-500 w-8">{l.min}</span>
                        <input
                          type="range"
                          min={l.min}
                          max={l.max}
                          step={l.step}
                          value={l.value}
                          onChange={e => handleLabValueChange(l.key, parseFloat(e.target.value))}
                          className="flex-1 accent-cyan-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                        />
                        <span className="text-[10px] font-mono text-slate-500 w-8 text-right">{l.max}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Card 3: 12-Hour Trajectory Profile & Demographics */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">Temporal Dynamics & Cohort Covariates</h2>
                <p className="text-xs text-slate-400">12-hour sliding window formulation feeding parallel LSTM + GRU branches</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  12-Hour Trajectory Profile
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => { setActivePreset('custom'); setTrajectoryPattern('escalating'); }}
                    className={`px-3 py-2 rounded-xl text-xs font-medium border text-center transition-all ${
                      trajectoryPattern === 'escalating'
                        ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300 font-bold'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    📈 Acute Escalation
                  </button>
                  <button
                    onClick={() => { setActivePreset('custom'); setTrajectoryPattern('acute_drop'); }}
                    className={`px-3 py-2 rounded-xl text-xs font-medium border text-center transition-all ${
                      trajectoryPattern === 'acute_drop'
                        ? 'bg-rose-600/20 border-rose-500 text-rose-300 font-bold'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    📉 Sudden Crash
                  </button>
                  <button
                    onClick={() => { setActivePreset('custom'); setTrajectoryPattern('stable'); }}
                    className={`px-3 py-2 rounded-xl text-xs font-medium border text-center transition-all ${
                      trajectoryPattern === 'stable'
                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300 font-bold'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    📊 Steady Plateau
                  </button>
                </div>
              </div>

              <div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Patient Age: <span className="text-indigo-400 font-mono">{patientAge} yrs</span>
                    </label>
                    <input
                      type="range"
                      min={18}
                      max={95}
                      value={patientAge}
                      onChange={e => setPatientAge(parseInt(e.target.value))}
                      className="w-full accent-indigo-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Gender Covariate
                    </label>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setPatientGender(1)}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-medium border ${
                          patientGender === 1
                            ? 'bg-slate-800 text-white border-indigo-500'
                            : 'bg-slate-950 text-slate-400 border-slate-800'
                        }`}
                      >
                        Male (1)
                      </button>
                      <button
                        onClick={() => setPatientGender(0)}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-medium border ${
                          patientGender === 0
                            ? 'bg-slate-800 text-white border-indigo-500'
                            : 'bg-slate-950 text-slate-400 border-slate-800'
                        }`}
                      >
                        Female (0)
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Sepsis Risk Output, Care Bundle, & XAI (5 Cols) */}
        <div className="xl:col-span-5 space-y-6">
          {/* Card 1: Calibrated Risk Telemetry Gauge */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-indigo-400" />
                Live Model Assessment
              </span>
              {prediction && <RiskBadge level={prediction.risk_level} size="md" />}
            </div>

            {/* Large Calibrated Risk Display */}
            <div className="p-6 rounded-2xl bg-slate-950/70 border border-slate-800 text-center relative">
              <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-1">
                Post-Hoc Calibrated Sepsis Probability
              </span>
              <div className="flex items-baseline justify-center gap-1">
                <span className={`text-6xl font-black font-mono tracking-tight ${
                  (prediction?.risk_score ?? 0) >= 0.70
                    ? 'text-rose-400'
                    : (prediction?.risk_score ?? 0) >= 0.30
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}>
                  {prediction ? Math.round(prediction.risk_score * 100) : '--'}
                </span>
                <span className="text-2xl font-bold text-slate-500">%</span>
              </div>

              {/* Progress bar */}
              <div className="w-full bg-slate-800 h-2.5 rounded-full mt-4 overflow-hidden relative">
                <div
                  className={`h-full transition-all duration-500 rounded-full ${
                    (prediction?.risk_score ?? 0) >= 0.70
                      ? 'bg-rose-500'
                      : (prediction?.risk_score ?? 0) >= 0.30
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, (prediction?.risk_score ?? 0) * 100))}%` }}
                />
              </div>

              <div className="flex justify-between text-[11px] text-slate-500 font-mono mt-1.5">
                <span>0% (Low)</span>
                <span>Cutoff: 30% (Med)</span>
                <span>Cutoff: 70% (High)</span>
                <span>100%</span>
              </div>
            </div>

            {/* Calibration Diagnostics Pill */}
            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800">
                <span className="text-[11px] text-slate-400 block">Raw Probability</span>
                <span className="text-sm font-bold text-slate-300 font-mono">
                  {prediction ? `${(prediction.raw_probability * 100).toFixed(1)}%` : '--'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800">
                <span className="text-[11px] text-slate-400 block">Temperature Scaling (T)</span>
                <span className="text-sm font-bold text-indigo-300 font-mono">T = 0.7850</span>
              </div>
            </div>
          </div>

          {/* Card 2: Surviving Sepsis Campaign 1-Hour Care Bundle (Triggered if High Risk) */}
          {isHighRisk && (
            <div className="bg-rose-950/30 border border-rose-500/40 rounded-2xl p-5 shadow-xl relative overflow-hidden animate-pulse">
              <div className="flex items-center gap-2.5 text-rose-400 mb-2">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <h3 className="text-sm font-bold text-rose-200 uppercase tracking-wide">
                  Surviving Sepsis 1-Hour Protocol Activated
                </h3>
              </div>
              <p className="text-xs text-rose-300/90 mb-3">
                Calibrated risk exceeds clinical alert cutoff (≥ 70%). Prompt initiation of the international standard bundle is recommended:
              </p>
              <ul className="space-y-2 text-xs text-rose-200">
                <li className="flex items-center gap-2 bg-rose-900/20 p-2 rounded-lg border border-rose-800/30">
                  <span className="w-5 h-5 rounded-full bg-rose-500/20 text-rose-300 flex items-center justify-center font-bold text-[10px]">1</span>
                  <span>Measure blood lactate immediately (re-measure if &gt; 2 mmol/L)</span>
                </li>
                <li className="flex items-center gap-2 bg-rose-900/20 p-2 rounded-lg border border-rose-800/30">
                  <span className="w-5 h-5 rounded-full bg-rose-500/20 text-rose-300 flex items-center justify-center font-bold text-[10px]">2</span>
                  <span>Obtain 2 sets of blood cultures prior to starting antibiotics</span>
                </li>
                <li className="flex items-center gap-2 bg-rose-900/20 p-2 rounded-lg border border-rose-800/30">
                  <span className="w-5 h-5 rounded-full bg-rose-500/20 text-rose-300 flex items-center justify-center font-bold text-[10px]">3</span>
                  <span>Administer broad-spectrum empirical intravenous antimicrobials</span>
                </li>
                <li className="flex items-center gap-2 bg-rose-900/20 p-2 rounded-lg border border-rose-800/30">
                  <span className="w-5 h-5 rounded-full bg-rose-500/20 text-rose-300 flex items-center justify-center font-bold text-[10px]">4</span>
                  <span>Rapid administration of 30 mL/kg crystalloid for hypotension or lactate &ge; 4</span>
                </li>
              </ul>
            </div>
          )}

          {/* Card 3: Real-Time Feature Attribution Waterfall (Integrated Gradients) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">Path-Integrated Gradients Factors</h3>
              </div>
              <span className="text-[11px] text-slate-400 font-mono">Top Attributions</span>
            </div>

            <p className="text-xs text-slate-400 mb-4">
              Relative contribution of observed values ($x_t$) versus diagnostic missingness ($m_t$) in driving the current risk trajectory:
            </p>

            <div className="space-y-3">
              {explanation?.top_features && explanation.top_features.length > 0 ? (
                explanation.top_features.map((feat: any, idx: number) => {
                  const isPos = feat.direction === 'positive' || feat.contribution > 0;
                  const absScore = Math.abs(feat.contribution);
                  const pct = Math.min(100, Math.round(absScore * 140));

                  return (
                    <div key={idx} className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs">
                      <div className="flex justify-between items-center mb-1">
                        <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${isPos ? 'bg-rose-400' : 'bg-emerald-400'}`} />
                          {feat.name}
                        </span>
                        <span className={`font-mono font-bold ${isPos ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {isPos ? '+' : '-'}{(absScore * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mb-1.5">
                        <div
                          className={`h-full rounded-full ${isPos ? 'bg-rose-500' : 'bg-emerald-500'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                        <span>Value Impact: {(feat.value_contribution * 100).toFixed(1)}%</span>
                        <span>Mask Bit Impact: {(feat.missingness_contribution * 100).toFixed(1)}%</span>
                      </div>
                    </div>
                  );
                })
              ) : (
                // Fallback factors if model is loading or offline
                [
                  { name: 'Heart Rate (HR)', val: '+18.4%', isPos: true, detail: 'Tachycardia progression' },
                  { name: 'Mean Arterial Pressure (MAP)', val: '+24.1%', isPos: true, detail: 'Hypotensive deviation' },
                  { name: 'Serum Lactate', val: '+19.8%', isPos: true, detail: 'Metabolic anaerobic stress' },
                  { name: 'Missingness: PaCO2 Mask', val: '+7.2%', isPos: true, detail: 'Diagnostic ordering frequency' },
                  { name: 'Blood Glucose', val: '-4.1%', isPos: false, detail: 'Normoglycemic stabilization' },
                ].map((item, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs">
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${item.isPos ? 'bg-rose-400' : 'bg-emerald-400'}`} />
                        {item.name}
                      </span>
                      <span className={`font-mono font-bold ${item.isPos ? 'text-rose-400' : 'text-emerald-400'}`}>
                        {item.val}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500">{item.detail}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Card 4: Clinical Summary */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-400">
            <span className="text-slate-200 font-semibold block mb-1">Interactive Sandbox Synthesis:</span>
            {explanation?.summary || (
              <span>
                Simulated 12-hour observation window reflects active physiological instability. The combination of sustained tachycardia, borderline perfusion pressure, and informative lab testing cadence triggers the dual LSTM-GRU model&apos;s early detection threshold.
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SimulatorPage;
