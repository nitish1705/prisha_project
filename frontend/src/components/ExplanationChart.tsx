import React from 'react';
import { ExplanationFeature } from '../types';
import { TrendingUp, TrendingDown, Layers, HelpCircle } from 'lucide-react';

interface ExplanationChartProps {
  features: ExplanationFeature[];
  riskScore: number;
}

export const ExplanationChart: React.FC<ExplanationChartProps> = ({ features }) => {
  // Find maximum absolute contribution for scaling bars proportionally
  const maxAbs = Math.max(...features.map((f) => Math.abs(f.contribution)), 0.1);

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 backdrop-blur space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-400" />
            <span>Path-Integrated Gradients Feature Attributions</span>
          </h4>
          <p className="text-[11px] text-slate-400">
            Decomposition into physical observation values ($x_t$) and binary missingness indicators ($m_t$)
          </p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs font-mono">
          <span className="flex items-center gap-1.5 text-rose-400">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
            <span>Increases Risk (+)</span>
          </span>
          <span className="flex items-center gap-1.5 text-emerald-400">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
            <span>Decreases Risk (-)</span>
          </span>
        </div>
      </div>

      {/* Feature Attribution List */}
      <div className="space-y-3 pt-2">
        {features.map((feat) => {
          const isPositive = feat.direction === 'positive' || feat.contribution > 0;
          const absVal = Math.abs(feat.contribution);
          const widthPct = Math.min(100, Math.round((absVal / maxAbs) * 100));

          // Physical vs Missingness shares
          const valShare = Math.round((Math.abs(feat.value_contribution) / (absVal || 1)) * 100);
          const missShare = 100 - valShare;

          return (
            <div
              key={feat.name}
              className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl space-y-2 hover:bg-slate-950 transition"
            >
              {/* Feature Header */}
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  {isPositive ? (
                    <TrendingUp className="w-4 h-4 text-rose-400 shrink-0" />
                  ) : (
                    <TrendingDown className="w-4 h-4 text-emerald-400 shrink-0" />
                  )}
                  <span className="font-bold text-white text-sm font-mono">{feat.name}</span>
                  {feat.observed_value !== null && feat.observed_value !== undefined && (
                    <span className="text-[11px] text-slate-400 font-mono">
                      (Observed: <strong className="text-slate-200">{feat.observed_value.toFixed(1)}</strong>{' '}
                      {feat.unit})
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 font-mono">
                  <span
                    className={`font-bold ${
                      isPositive ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {isPositive ? '+' : ''}
                    {feat.contribution.toFixed(4)}
                  </span>
                </div>
              </div>

              {/* Attribution Bar */}
              <div className="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden flex border border-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isPositive ? 'bg-rose-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.max(4, widthPct)}%` }}
                />
              </div>

              {/* Dual Branch Decomposition Breakdown */}
              <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono pt-0.5">
                <div className="flex items-center gap-3">
                  <span>
                    Observation Value ($x_t$):{' '}
                    <strong className="text-slate-300">
                      {feat.value_contribution > 0 ? '+' : ''}
                      {feat.value_contribution.toFixed(4)} ({valShare}%)
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    Missingness Indicator ($m_t$):{' '}
                    <strong className="text-indigo-300">
                      {feat.missingness_contribution > 0 ? '+' : ''}
                      {feat.missingness_contribution.toFixed(4)} ({missShare}%)
                    </strong>
                  </span>
                </div>
                <span className="text-slate-600 hidden sm:inline">20-step Gauss-Legendre</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Attribution Explanation Tooltip Footnote */}
      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
        <div className="flex items-center gap-1.5">
          <HelpCircle className="w-3.5 h-3.5 text-indigo-400" />
          <span>
            Attributions satisfy the Axiom of Completeness: ∑ Attr_i ≈ F(x) - F(x̄).
          </span>
        </div>
        <span className="font-mono text-slate-400">Baseline: Zero-imputed Population Median</span>
      </div>
    </div>
  );
};

export default ExplanationChart;
