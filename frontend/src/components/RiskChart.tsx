import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { RiskHistoryPoint, RiskLevel } from '../types';

interface RiskChartProps {
  history: RiskHistoryPoint[];
  currentRisk: number;
  riskLevel: RiskLevel;
}

export const RiskChart: React.FC<RiskChartProps> = ({ history, currentRisk, riskLevel }) => {
  const chartData = history.map((item) => ({
    hour: item.hour,
    risk: Math.round(item.risk_score * 100),
    rawRisk: Math.round(item.raw_probability * 100),
    riskLevel: item.risk_level,
    timestamp: item.timestamp,
  }));

  const strokeColor =
    riskLevel === 'HIGH' ? '#f43f5e' : riskLevel === 'MEDIUM' ? '#f59e0b' : '#10b981';

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-900 border border-slate-700 p-3 rounded-xl shadow-2xl text-xs space-y-1.5 font-mono">
          <div className="text-slate-400 font-bold border-b border-slate-800 pb-1">
            ICU Stay: Hour {label}
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-400 font-sans">Calibrated Risk:</span>
            <span className="font-bold text-white text-sm">{data.risk}%</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500 font-sans">Raw Logit Prob:</span>
            <span className="text-slate-400">{data.rawRisk}%</span>
          </div>
          <div className="flex justify-between gap-4 pt-1 border-t border-slate-800/80 font-sans">
            <span className="text-slate-400">Stratification:</span>
            <span
              className={`font-bold ${
                data.riskLevel === 'HIGH'
                  ? 'text-rose-400'
                  : data.riskLevel === 'MEDIUM'
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }`}
            >
              {data.riskLevel}
            </span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 backdrop-blur space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-white tracking-wide">Longitudinal Sepsis Risk Progression</h4>
          <p className="text-[11px] text-slate-400">
            Post-hoc temperature scaled probability curve ($T = 0.785$) across hospital stay
          </p>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: strokeColor }}></span>
            <span className="text-slate-300">
              Current: <strong className="text-white">{Math.round(currentRisk * 100)}%</strong>
            </span>
          </div>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id="riskGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={strokeColor} stopOpacity={0.4} />
                <stop offset="95%" stopColor={strokeColor} stopOpacity={0.0} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />

            <XAxis
              dataKey="hour"
              stroke="#64748b"
              fontSize={11}
              tickLine={false}
              tickFormatter={(v) => `H${v}`}
            />
            <YAxis
              stroke="#64748b"
              fontSize={11}
              domain={[0, 100]}
              tickLine={false}
              tickFormatter={(v) => `${v}%`}
            />

            {/* Threshold Reference Lines */}
            <ReferenceLine
              y={70}
              stroke="#f43f5e"
              strokeDasharray="4 4"
              label={{
                value: 'High Risk (≥ 70%)',
                fill: '#f43f5e',
                fontSize: 10,
                position: 'insideTopRight',
              }}
            />
            <ReferenceLine
              y={30}
              stroke="#f59e0b"
              strokeDasharray="4 4"
              label={{
                value: 'Medium Risk (≥ 30%)',
                fill: '#f59e0b',
                fontSize: 10,
                position: 'insideTopRight',
              }}
            />

            <Tooltip content={<CustomTooltip />} />

            <Area
              type="monotone"
              dataKey="risk"
              name="Sepsis Risk"
              stroke={strokeColor}
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#riskGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
        <span>Evaluation Window: 12 Sliding Hours</span>
        <span className="font-mono text-slate-400">Total Assessments: {history.length}</span>
      </div>
    </div>
  );
};

export default RiskChart;
