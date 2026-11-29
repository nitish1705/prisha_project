import React from 'react';
import { LucideIcon } from 'lucide-react';

interface RiskCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: string;
    isIncrease: boolean;
    isGood?: boolean;
    label?: string;
  };
  variant?: 'default' | 'danger' | 'warning' | 'success' | 'indigo';
  onClick?: () => void;
}

export const RiskCard: React.FC<RiskCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  variant = 'default',
  onClick,
}) => {
  const variantStyles = {
    default: {
      border: 'border-slate-800',
      iconBg: 'bg-slate-800 text-slate-300',
      glow: 'hover:border-slate-700',
    },
    danger: {
      border: 'border-rose-900/40',
      iconBg: 'bg-rose-500/15 text-rose-400 border border-rose-500/30',
      glow: 'hover:border-rose-800/60 shadow-lg shadow-rose-950/30',
    },
    warning: {
      border: 'border-amber-900/40',
      iconBg: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
      glow: 'hover:border-amber-800/60 shadow-lg shadow-amber-950/30',
    },
    success: {
      border: 'border-emerald-900/40',
      iconBg: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
      glow: 'hover:border-emerald-800/60 shadow-lg shadow-emerald-950/30',
    },
    indigo: {
      border: 'border-indigo-900/40',
      iconBg: 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/30',
      glow: 'hover:border-indigo-800/60 shadow-lg shadow-indigo-950/30',
    },
  };

  const style = variantStyles[variant];

  return (
    <div
      onClick={onClick}
      className={`bg-slate-900/80 backdrop-blur border rounded-xl p-5 transition duration-200 ${style.border} ${style.glow} ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">{title}</span>
        <div className={`p-2.5 rounded-lg ${style.iconBg}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-2xl lg:text-3xl font-bold font-mono text-white tracking-tight">{value}</span>
      </div>

      <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
        <span>{subtitle}</span>
        {trend && (
          <span
            className={`font-medium flex items-center gap-0.5 ${
              trend.isGood !== undefined
                ? trend.isGood
                  ? 'text-emerald-400'
                  : 'text-rose-400'
                : trend.isIncrease
                ? 'text-rose-400'
                : 'text-emerald-400'
            }`}
          >
            {trend.isIncrease ? '↑' : '↓'} {trend.value}
            {trend.label && <span className="text-slate-500 ml-1">{trend.label}</span>}
          </span>
        )}
      </div>
    </div>
  );
};

export default RiskCard;
