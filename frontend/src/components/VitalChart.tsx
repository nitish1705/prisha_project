import React, { useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { VitalTrajectoryPoint } from '../types';

interface VitalChartProps {
  trajectory: VitalTrajectoryPoint[];
  patientCode: string;
}

interface MetricConfig {
  key: keyof VitalTrajectoryPoint;
  label: string;
  unit: string;
  color: string;
  defaultActive: boolean;
}

const METRICS: MetricConfig[] = [
  { key: 'HR', label: 'Heart Rate', unit: 'bpm', color: '#f43f5e', defaultActive: true },
  { key: 'MAP', label: 'Mean Arterial Pressure', unit: 'mmHg', color: '#6366f1', defaultActive: true },
  { key: 'Temp', label: 'Temperature', unit: '°C', color: '#f59e0b', defaultActive: false },
  { key: 'Resp', label: 'Respiration Rate', unit: 'bpm', color: '#a855f7', defaultActive: false },
  { key: 'O2Sat', label: 'O2 Saturation', unit: '%', color: '#10b981', defaultActive: false },
  { key: 'SBP', label: 'Systolic BP', unit: 'mmHg', color: '#06b6d4', defaultActive: false },
];

export const VitalChart: React.FC<VitalChartProps> = ({ trajectory }) => {
  const [activeMetrics, setActiveMetrics] = useState<Record<string, boolean>>({
    HR: true,
    MAP: true,
    Temp: false,
    Resp: false,
    O2Sat: false,
    SBP: false,
  });

  const toggleMetric = (key: string) => {
    setActiveMetrics((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // Custom tooltip explaining observed vs imputed status
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const dataPoint = trajectory.find((p) => p.hour === label);
      return (
        <div className="bg-slate-900 border border-slate-700 p-3 rounded-xl shadow-xl text-xs space-y-2">
          <div className="font-mono text-slate-400 border-b border-slate-800 pb-1 font-bold">
            ICU Hour: <span className="text-white">Hour {label}</span>
          </div>
          {payload.map((item: any) => {
            const metricKey = item.dataKey;
            const isObserved = dataPoint?.is_observed?.[metricKey] ?? true;
            return (
              <div key={metricKey} className="flex items-center justify-between gap-4 font-mono">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-slate-300">{item.name}:</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">
                    {typeof item.value === 'number' ? item.value.toFixed(1) : item.value}
                  </span>
                  <span
                    className={`text-[9px] px-1.5 py-0.2 rounded font-sans uppercase font-bold ${
                      isObserved
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {isObserved ? 'Observed' : 'Imputed'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 backdrop-blur space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-white tracking-wide">Hourly Vital Signs Trajectory</h4>
          <p className="text-[11px] text-slate-400">
            Observation stream with forward-fill indicators across elapsed ICU hours
          </p>
        </div>

        {/* Toggle Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {METRICS.map((m) => {
            const active = activeMetrics[m.key as string];
            return (
              <button
                key={m.key as string}
                onClick={() => toggleMetric(m.key as string)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium font-mono transition flex items-center gap-1.5 border ${
                  active
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'bg-slate-950/40 text-slate-500 border-slate-800/80 hover:text-slate-300'
                }`}
                style={{ borderColor: active ? m.color : undefined }}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.color }} />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chart Viewport */}
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={trajectory} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis
              dataKey="hour"
              stroke="#64748b"
              fontSize={11}
              tickLine={false}
              tickFormatter={(v) => `H${v}`}
            />
            <YAxis stroke="#64748b" fontSize={11} tickLine={false} domain={['auto', 'auto']} />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }}
              formatter={(value) => <span className="text-slate-300 font-mono text-xs">{value}</span>}
            />

            {METRICS.map((m) => {
              if (!activeMetrics[m.key as string]) return null;
              return (
                <Line
                  key={m.key as string}
                  type="monotone"
                  dataKey={m.key as string}
                  name={`${m.label} (${m.unit})`}
                  stroke={m.color}
                  strokeWidth={2}
                  dot={{ r: 3, strokeWidth: 1, fill: '#0f172a' }}
                  activeDot={{ r: 5, strokeWidth: 2 }}
                />
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Trajectory Legend Footnote */}
      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 border border-emerald-500/40"></span>
            <span>Recorded Bedside Metric</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-700 border border-slate-600"></span>
            <span>Imputed (Forward-Filled)</span>
          </span>
        </div>
        <span className="font-mono text-slate-400">Total Hours: {trajectory.length}</span>
      </div>
    </div>
  );
};

export default VitalChart;
