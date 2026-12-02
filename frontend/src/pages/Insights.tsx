import React, { useState, useEffect } from 'react';
import { HelpCircle } from 'lucide-react';
import { ModelPerformance, DatasetAnalytics } from '../types';
import api from '../services/api';

const artifactBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api')
  .replace(/\/api\/?$/, '') + '/artifacts';

interface TestCalibration {
  pre_calibration_ece: number;
  post_calibration_ece: number;
  pre_calibration_brier: number;
  post_calibration_brier: number;
}

type InsightTab = 'model' | 'calibration' | 'explainability' | 'data';

export const Insights: React.FC = () => {
  const [activeTab, setActiveTab] = useState<InsightTab>('model');
  const [performance, setPerformance] = useState<ModelPerformance | null>(null);
  const [datasetStats, setDatasetStats] = useState<DatasetAnalytics | null>(null);
  const [calibration, setCalibration] = useState<TestCalibration | null>(null);
  const [showCalibrationHelp, setShowCalibrationHelp] = useState<boolean>(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [perfData, dataStats, calibrationData] = await Promise.all([
          api.getModelPerformance(),
          api.getDatasetAnalytics().catch(() => null),
          fetch(`${artifactBase}/calibration_summary.json`)
            .then(response => response.ok ? response.json() : null)
            .catch(() => null)
        ]);
        setPerformance(perfData);
        setDatasetStats(dataStats);
        setCalibration(calibrationData?.test_metrics ?? null);
      } catch (err) {
        console.error('Failed to load insights data:', err);
      }
    };
    fetchData();
  }, []);

  const proposedMetrics = performance?.ablation_comparison?.proposed?.test_metrics;
  const aurocDisplay = proposedMetrics?.auroc.toFixed(3) ?? '—';
  const auprcDisplay = proposedMetrics?.auprc.toFixed(3) ?? '—';
  const f1Display = proposedMetrics?.f1_score.toFixed(3) ?? '—';

  const variants = [
    ['baseline_a', 'Model A: LSTM'],
    ['baseline_b', 'Model B: GRU'],
    ['baseline_c', 'Model C: Hybrid LSTM–GRU'],
    ['baseline_d', 'Model D: LSTM + mask'],
    ['proposed', 'Model P: Hybrid LSTM–GRU + mask'],
  ];
  const ablationList = variants.flatMap(([key, name]) => {
    const variant = performance?.ablation_comparison[key];
    if (!variant) return [];
    return [{
      name,
      mask: variant.requires_missingness_mask ? 'Yes' : 'No',
      auprc: variant.test_metrics.auprc.toFixed(3),
      auroc: variant.test_metrics.auroc.toFixed(3),
      spec: `${(variant.test_metrics.specificity * 100).toFixed(1)}%`,
      isProposed: key === 'proposed',
    }];
  });

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="border-b border-[#2D595D]/20 pb-4">
        <h1 className="text-2xl font-bold text-[#1E3E41] tracking-tight">Insights</h1>
        <p className="text-sm text-[#2D595D]/80 mt-0.5">
          Hospital predictive accuracy, alarm reliability, and clinical risk factors
        </p>
      </div>

      {/* Top Internal Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'model', label: 'Predictive Accuracy' },
          { id: 'calibration', label: 'Alarm Reliability' },
          { id: 'explainability', label: 'Clinical Risk Factors' },
          { id: 'data', label: 'ICU Patient Population' },
        ].map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as InsightTab)}
              className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                isSelected
                  ? 'bg-[#2D595D] text-[#F3EDE6] border-[#1E3E41] shadow-sm'
                  : 'bg-[#FAF6F0] text-[#2D595D] border-[#2D595D]/30 hover:bg-[#EFE8DF]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: MODEL PERFORMANCE */}
      {activeTab === 'model' && (
        <div className="space-y-6">
          {/* Active Model Hero (Deep Teal Surface) */}
          <div className="bg-[#2D595D] rounded-xl p-6 border border-[#1E3E41] shadow-md text-[#F3EDE6]">
            <p className="text-xs uppercase font-bold text-[#F3EDE6]/80 tracking-wider mb-1">
              Proposed research model
            </p>
            <h2 className="text-xl font-bold text-white mb-4">
              Missingness-Aware Parallel Hybrid LSTM-GRU
            </h2>

            <div className="grid grid-cols-3 gap-4 pt-3 border-t border-[#3D7479]/60">
              <div>
                <p className="text-xs text-[#F3EDE6]/75 font-medium">AUROC</p>
                <p className="text-2xl font-bold font-mono text-white mt-0.5">{aurocDisplay}</p>
              </div>
              <div>
                <p className="text-xs text-[#F3EDE6]/75 font-medium">AUPRC</p>
                <p className="text-2xl font-bold font-mono text-[#F3EDE6] mt-0.5">{auprcDisplay}</p>
              </div>
              <div>
                <p className="text-xs text-[#F3EDE6]/75 font-medium">F1-Score</p>
                <p className="text-2xl font-bold font-mono text-white mt-0.5">{f1Display}</p>
              </div>
            </div>
          </div>

          {/* Head-to-Head Comparison Table */}
          <div className="bg-[#FAF6F0] rounded-xl border border-[#2D595D]/20 shadow-sm overflow-hidden">
            <div className="p-4 bg-[#2D595D] text-[#F3EDE6] border-b border-[#1E3E41]">
              <h3 className="text-sm font-bold text-white">Clinical Architecture Comparison</h3>
              <p className="text-xs text-[#F3EDE6]/80">Window-level evaluation on 750 held-out ICU stays</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#254A4E] text-[#F3EDE6]/90 uppercase font-semibold border-b border-[#1E3E41]">
                  <tr>
                    <th className="py-3 px-4">Architecture</th>
                    <th className="py-3 px-4">Missingness Mask</th>
                    <th className="py-3 px-4 font-mono">AUPRC</th>
                    <th className="py-3 px-4 font-mono">AUROC</th>
                    <th className="py-3 px-4 font-mono">Specificity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DDD3] text-[#1E3E41]">
                  {ablationList.map((m, idx) => (
                    <tr
                      key={idx}
                      className={m.isProposed ? 'bg-[#2D595D]/10 font-bold text-[#1E3E41]' : 'hover:bg-[#EFE8DF]'}
                    >
                      <td className="py-3 px-4 flex items-center gap-2">
                        {m.name}
                        {m.isProposed && (
                          <span className="text-[10px] bg-[#2D595D] text-[#F3EDE6] px-2 py-0.5 rounded font-bold">
                            Proposed
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#2D595D]">{m.mask}</td>
                      <td className="py-3 px-4 font-mono font-bold text-[#1E3E41]">{m.auprc}</td>
                      <td className="py-3 px-4 font-mono text-[#2D595D]">{m.auroc}</td>
                      <td className="py-3 px-4 font-mono text-[#2D595D]">{m.spec}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Empirical Publication Metric Figures (Clean Light Mode) */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between border-b border-[#2D595D]/15 pb-2">
              <div>
                <h3 className="text-sm font-bold text-[#1E3E41]">Empirical Evaluation Metric Figures</h3>
                <p className="text-xs text-[#2D595D]/80">
                  Direct evaluation of trained neural network checkpoints on the PhysioNet ICU test cohort (Light Mode)
                </p>
              </div>
              <span className="text-[11px] font-semibold text-[#2D595D] bg-[#EFE8DF] px-2.5 py-1 rounded border border-[#2D595D]/20">
                Light Mode &bull; 300 DPI
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Figure 1: ROC Curve */}
              <div className="bg-[#FAF6F0] rounded-xl p-4 border border-[#2D595D]/20 shadow-sm space-y-2">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-bold text-[#1E3E41]">ROC Curve Comparison</h4>
                  <span className="text-[10px] font-mono text-[#2D595D]/80">roc_curve.png</span>
                </div>
                <div className="bg-white rounded-lg p-2 border border-[#2D595D]/15 overflow-hidden">
                  <img
                    src={`${artifactBase}/roc_curve.png`}
                    alt="ROC Curve Comparison (Light Mode)"
                    className="w-full h-auto object-contain rounded"
                  />
                </div>
                <p className="text-[11px] text-[#2D595D]/80 leading-relaxed">
                  Shows true positive sensitivity vs false alarm rate across all 5 models. Proposed hybrid AUROC {aurocDisplay}.
                </p>
              </div>

              {/* Figure 2: PR Curve */}
              <div className="bg-[#FAF6F0] rounded-xl p-4 border border-[#2D595D]/20 shadow-sm space-y-2">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-bold text-[#1E3E41]">Precision-Recall Curve Comparison</h4>
                  <span className="text-[10px] font-mono text-[#2D595D]/80">pr_curve.png</span>
                </div>
                <div className="bg-white rounded-lg p-2 border border-[#2D595D]/15 overflow-hidden">
                  <img
                    src={`${artifactBase}/pr_curve.png`}
                    alt="Precision-Recall Curve Comparison (Light Mode)"
                    className="w-full h-auto object-contain rounded"
                  />
                </div>
                <p className="text-[11px] text-[#2D595D]/80 leading-relaxed">
                  Precision vs recall curves under severe class imbalance (2.65% positive-window prevalence).
                </p>
              </div>


            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: CALIBRATION */}
      {activeTab === 'calibration' && (
        <div className="space-y-6">
          <div className="bg-[#FAF6F0] rounded-xl p-6 border border-[#2D595D]/20 shadow-sm space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-bold text-[#1E3E41]">
                    How reliable are the predicted probabilities?
                  </h2>
                  <button
                    onClick={() => setShowCalibrationHelp(!showCalibrationHelp)}
                    className="text-[#2D595D]/60 hover:text-[#1E3E41] focus:outline-none"
                    title="What is calibration?"
                  >
                    <HelpCircle className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-[#2D595D]/80 mt-0.5">
                  Reliability curve comparing uncalibrated vs. temperature-calibrated probabilities
                </p>
              </div>

              <span className="text-xs font-mono font-semibold bg-[#2D595D] text-[#F3EDE6] px-2.5 py-1 rounded border border-[#1E3E41]">
                T = {performance?.calibration_temperature.toFixed(4) ?? '—'}
              </span>
            </div>

            {/* Friendly Tooltip Banner when ? is clicked */}
            {showCalibrationHelp && (
              <div className="p-3 rounded-lg bg-[#EFE8DF] border border-[#2D595D]/20 text-xs text-[#1E3E41] leading-relaxed animate-in fade-in duration-150">
                <span className="font-bold">Calibration Explained:</span> Calibration measures how closely predicted probabilities correspond to observed outcomes. When a well-calibrated model predicts an 80% risk across 100 patients, about 80 of them would be expected to experience the event.
              </div>
            )}

            {/* Calibration Metrics Grid */}
            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#2D595D]/15">
              <div className="p-3 bg-[#EFE8DF] rounded-lg">
                <p className="text-xs text-[#2D595D]/80 font-medium">Brier Score</p>
                <p className="text-xl font-bold font-mono text-[#1E3E41] mt-0.5">{calibration?.post_calibration_brier.toFixed(4) ?? '—'}</p>
                <p className="text-[11px] text-[#2D595D]/60 mt-0.5">Raw {calibration?.pre_calibration_brier.toFixed(4) ?? '—'}</p>
              </div>
              <div className="p-3 bg-[#EFE8DF] rounded-lg">
                <p className="text-xs text-[#2D595D]/80 font-medium">Expected Calibration Error (ECE)</p>
                <p className="text-xl font-bold font-mono text-emerald-700 mt-0.5">{calibration?.post_calibration_ece.toFixed(4) ?? '—'}</p>
                <p className="text-[11px] text-emerald-700 mt-0.5">Raw {calibration?.pre_calibration_ece.toFixed(4) ?? '—'}</p>
              </div>
            </div>

            {/* Publication Figure for Calibration */}
            <div className="pt-4 border-t border-[#2D595D]/15 space-y-2">
              <div className="flex justify-between items-center">
                <h4 className="text-xs font-bold text-[#1E3E41]">Empirical Reliability Diagram (Light Mode)</h4>
                <span className="text-[10px] font-mono text-[#2D595D]/80">reliability_diagram.png &bull; 300 DPI</span>
              </div>
              <div className="bg-white rounded-lg p-2 border border-[#2D595D]/15 overflow-hidden">
                <img
                  src={`${artifactBase}/reliability_diagram.png`}
                  alt="Reliability Diagram (Light Mode)"
                  className="w-full h-auto object-contain rounded max-h-[420px] mx-auto"
                />
              </div>
              <p className="text-[11px] text-[#2D595D]/80 leading-relaxed">
                Empirical reliability diagram across 10 confidence bins comparing uncalibrated vs. post-hoc temperature scaled probabilities on the held-out test windows.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: EXPLAINABILITY (Global Feature Importance) */}
      {activeTab === 'explainability' && (
        <div className="bg-[#FAF6F0] rounded-xl p-6 border border-[#2D595D]/20 shadow-sm space-y-2">
          <h2 className="text-sm font-bold text-[#1E3E41]">Window-level integrated gradients</h2>
          <p className="text-xs text-[#2D595D]/80">
            Use the Simulator to inspect how the measured values and observation flags contribute
            to the model logit for a synthetic 12-hour window.
          </p>
        </div>
      )}

      {/* SUB-TAB 4: DATA TAB (PhysioNet Cohort Stats) */}
      {activeTab === 'data' && (
        <div className="bg-[#FAF6F0] rounded-xl p-6 border border-[#2D595D]/20 shadow-sm space-y-5">
          <div>
            <h2 className="text-sm font-bold text-[#1E3E41]">
              PhysioNet / CinC 2019 Cohort
            </h2>
            <p className="text-xs text-[#2D595D]/80 mt-0.5">
              Cohort used for the reported experiment
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            {/* Deep Teal Card 1 */}
            <div className="p-4 bg-[#2D595D] text-[#F3EDE6] rounded-xl border border-[#1E3E41] shadow-sm">
              <p className="text-xs text-[#F3EDE6]/80 font-medium uppercase tracking-wider">Total Patients</p>
              <p className="text-2xl font-bold font-mono text-white mt-1">
                {datasetStats?.training_statistics?.total_patients?.toLocaleString() ?? '—'}
              </p>
              <p className="text-[11px] text-[#F3EDE6]/70 mt-0.5">ICU stays analyzed</p>
            </div>
            {/* Warm Card 2 */}
            <div className="p-4 bg-[#EFE8DF] rounded-xl border border-[#2D595D]/20 shadow-sm">
              <p className="text-xs text-[#2D595D]/80 font-medium uppercase tracking-wider">Test Stays</p>
              <p className="text-2xl font-bold font-mono text-rose-600 mt-1">{datasetStats?.training_statistics?.test_patients ?? '—'}</p>
              <p className="text-[11px] text-[#2D595D]/60 mt-0.5">Held-out patients</p>
            </div>
            {/* Deep Teal Card 3 */}
            <div className="p-4 bg-[#2D595D] text-[#F3EDE6] rounded-xl border border-[#1E3E41] shadow-sm">
              <p className="text-xs text-[#F3EDE6]/80 font-medium uppercase tracking-wider">Positive Test Windows</p>
              <p className="text-2xl font-bold font-mono text-amber-300 mt-1">
                2.65%
              </p>
              <p className="text-[11px] text-[#F3EDE6]/70 mt-0.5">746 of 28,176 hourly windows</p>
            </div>
          </div>

          <div className="pt-3 border-t border-[#2D595D]/15 text-xs text-[#2D595D] leading-relaxed">
            <span className="font-bold text-[#1E3E41]">Informative Missingness Masking Principle:</span> In ICU care, lab draws occur when patients show signs of deterioration. By supplying binary mask vectors $m_t$ alongside continuous values $x_t$, our hybrid model leverages physician testing cadence as an early indicator of sepsis.
          </div>
        </div>
      )}
    </div>
  );
};

export default Insights;
