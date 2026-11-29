import React, { useState, useEffect } from 'react';
import {
  BrainCircuit,
  User,
  RefreshCw,
  Info,
  Layers,
  ArrowRight,
  Calculator
} from 'lucide-react';
import { PatientSummary, PatientExplanation } from '../types';
import api from '../services/api';
import RiskBadge from '../components/RiskBadge';
import ExplanationChart from '../components/ExplanationChart';

interface ExplainabilityPageProps {
  selectedPatientId?: string | null;
  onSelectPatient?: (patientId: string) => void;
  onNavigateToTab?: (tab: any) => void;
}

export const Explainability: React.FC<ExplainabilityPageProps> = ({
  selectedPatientId,
  onSelectPatient,
  onNavigateToTab,
}) => {
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [activePatientId, setActivePatientId] = useState<string>('');
  const [explanation, setExplanation] = useState<PatientExplanation | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPatientsLoading, setIsPatientsLoading] = useState(true);

  // Load patient list for selector dropdown
  useEffect(() => {
    const fetchPatientsList = async () => {
      setIsPatientsLoading(true);
      try {
        const data = await api.getPatients({ limit: 50, sort_by: 'risk_desc' });
        setPatients(data.patients);
        if (data.patients.length > 0) {
          // If selectedPatientId was passed, use it, otherwise pick first patient
          const target = selectedPatientId && data.patients.some((p) => p.id === selectedPatientId)
            ? selectedPatientId
            : data.patients[0].id;
          setActivePatientId(target);
        }
      } catch (err) {
        console.error('Failed to load patient list for XAI:', err);
      } finally {
        setIsPatientsLoading(false);
      }
    };
    fetchPatientsList();
  }, [selectedPatientId]);

  // Load explanation for active patient
  const fetchExplanation = async () => {
    if (!activePatientId) return;
    setIsLoading(true);
    try {
      const expRes = await api.getPatientExplanation(activePatientId);
      setExplanation(expRes);
    } catch (err) {
      console.error('Failed to fetch explanation:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchExplanation();
  }, [activePatientId]);

  const activePatient = patients.find((p) => p.id === activePatientId);

  return (
    <div className="space-y-6">
      {/* Header & Patient Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <BrainCircuit className="w-5 h-5 text-indigo-400" />
            <span>Path-Integrated Gradients Explainability (XAI)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Axiomatic feature attribution across 12-hour recurrent ICU observation windows
          </p>
        </div>

        {/* Patient Selector Dropdown */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl text-xs">
            <User className="w-4 h-4 text-slate-400" />
            <span className="text-slate-400 font-medium">Patient:</span>
            {isPatientsLoading ? (
              <span className="text-slate-500">Loading...</span>
            ) : (
              <select
                value={activePatientId}
                onChange={(e) => {
                  setActivePatientId(e.target.value);
                  if (onSelectPatient) onSelectPatient(e.target.value);
                }}
                className="bg-transparent text-white font-mono font-bold focus:outline-none cursor-pointer"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id} className="bg-slate-900 text-white">
                    {p.patient_code} ({Math.round(p.calibrated_risk * 100)}% - {p.risk_level})
                  </option>
                ))}
              </select>
            )}
          </div>

          <button
            onClick={fetchExplanation}
            disabled={isLoading}
            className="p-2 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 rounded-xl transition disabled:opacity-50"
            title="Recalculate Attributions"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-indigo-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Patient Risk Profile Overview Banner */}
      {activePatient && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 backdrop-blur shadow-xl space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-600/20 text-indigo-400 rounded-xl border border-indigo-500/30">
                <BrainCircuit className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-white font-mono">{activePatient.patient_code}</h3>
                  <RiskBadge level={activePatient.risk_level} score={activePatient.calibrated_risk} size="sm" />
                </div>
                <p className="text-xs text-slate-400">
                  {Math.round(activePatient.age)} yrs, {activePatient.gender === 1 ? 'Male' : 'Female'} • {activePatient.icu_stay_hours}h stay duration
                </p>
              </div>
            </div>

            {onNavigateToTab && (
              <button
                onClick={() => onNavigateToTab('patients')}
                className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1 transition"
              >
                <span>View Full Trajectory</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Clinical Natural-Language Attribution Summary */}
          {explanation && (
            <div className="p-3 bg-indigo-950/20 border border-indigo-900/30 rounded-lg text-xs text-indigo-200/90 leading-relaxed font-sans">
              <strong>Clinical Attribution Summary:</strong> {explanation.summary}
            </div>
          )}
        </div>
      )}

      {/* Main Explanation Chart */}
      {isLoading ? (
        <div className="p-16 text-center text-slate-400 space-y-3 bg-slate-900/40 border border-slate-800 rounded-2xl">
          <div className="w-8 h-8 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin mx-auto"></div>
          <p className="text-xs font-mono">Computing 20-step Path-Integrated Gradients over [12, 80] tensor...</p>
        </div>
      ) : explanation && explanation.top_features.length > 0 ? (
        <div className="space-y-6">
          <ExplanationChart
            features={explanation.top_features}
            riskScore={explanation.risk_score}
          />

          {/* Detailed Feature Decomposition Table */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl overflow-hidden shadow-lg backdrop-blur">
            <div className="p-4 border-b border-slate-800">
              <h4 className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
                <Calculator className="w-4 h-4 text-indigo-400" />
                <span>Granular Feature Attribution Breakdown Table</span>
              </h4>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300 font-mono">
                <thead className="bg-slate-950/60 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Feature Name</th>
                    <th className="px-4 py-3">Observed Value</th>
                    <th className="px-4 py-3">Value Attribution ($x_t$)</th>
                    <th className="px-4 py-3">Missingness Attribution ($m_t$)</th>
                    <th className="px-4 py-3">Net Contribution</th>
                    <th className="px-4 py-3 text-right">Risk Direction</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {explanation.top_features.map((feat) => {
                    const isPositive = feat.direction === 'positive' || feat.contribution > 0;
                    return (
                      <tr key={feat.name} className="hover:bg-slate-800/40 transition">
                        <td className="px-4 py-3 font-bold text-white">{feat.name}</td>
                        <td className="px-4 py-3 text-slate-400">
                          {feat.observed_value !== null && feat.observed_value !== undefined
                            ? `${feat.observed_value.toFixed(1)} ${feat.unit}`
                            : 'Unobserved (Imputed)'}
                        </td>
                        <td className="px-4 py-3 text-slate-300">
                          {feat.value_contribution > 0 ? '+' : ''}
                          {feat.value_contribution.toFixed(4)}
                        </td>
                        <td className="px-4 py-3 text-indigo-300">
                          {feat.missingness_contribution > 0 ? '+' : ''}
                          {feat.missingness_contribution.toFixed(4)}
                        </td>
                        <td
                          className={`px-4 py-3 font-bold ${
                            isPositive ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          {isPositive ? '+' : ''}
                          {feat.contribution.toFixed(4)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-sans font-semibold uppercase ${
                              isPositive
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            }`}
                          >
                            {isPositive ? 'Increases Risk' : 'Protective'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-12 text-center bg-slate-900/40 border border-slate-800 rounded-2xl text-slate-400 space-y-2">
          <p>No feature attributions available for this patient.</p>
        </div>
      )}

      {/* Methodological Deep-Dive: Path-Integrated Gradients Axiomatics */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-indigo-400 font-semibold text-xs uppercase tracking-wider">
          <Info className="w-4 h-4" />
          <span>Mathematical Formulation & Explainability Rationale</span>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed">
          Standard SHAP or gradient-times-input methods fail on recurrent architectures due to saturation and baseline ambiguity. Our implementation computes <strong>Path-Integrated Gradients</strong> along a straight-line trajectory from an uninformative clinical baseline x̄ (population-median forward-filled values with neutral observation masks) to the patient’s observed 12-hour window x:
        </p>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 text-xs font-mono text-indigo-300 text-center overflow-x-auto">
          {'Attr_i(x) = (x_i - x̄_i) × ∫ [∂F(x̄ + α(x - x̄)) / ∂x_i] dα'}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 text-xs text-slate-400">
          <div className="p-3 bg-slate-950/60 rounded-lg border border-slate-800/80">
            <h5 className="font-bold text-white text-xs mb-1 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              <span>Axiom of Completeness</span>
            </h5>
            <p className="text-[11px] leading-relaxed text-slate-400">
              The attributions sum up to the difference between the model's output on the patient tensor and the model's output on the baseline tensor (∑ Attr_i ≈ F(x) - F(x̄)), guaranteeing no hidden bias.
            </p>
          </div>

          <div className="p-3 bg-slate-950/60 rounded-lg border border-slate-800/80">
            <h5 className="font-bold text-white text-xs mb-1 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              <span>Informative Missingness Mask Attribution</span>
            </h5>
            <p className="text-[11px] leading-relaxed text-slate-400">
              By explicitly decoupling measurement value features from binary missingness indicators (m_t ∈ [0, 1]⁴⁰), the model quantifies the clinical intent of diagnostic test ordering.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Explainability;
