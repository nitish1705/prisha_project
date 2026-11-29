import React from 'react';

interface SepsisLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  className?: string;
}

export const SepsisLogo: React.FC<SepsisLogoProps> = ({
  size = 'md',
  showText = false,
  className = '',
}) => {
  const sizeMap = {
    sm: { icon: 'w-6 h-6', text: 'text-base', sub: 'text-[10px]' },
    md: { icon: 'w-8 h-8', text: 'text-lg', sub: 'text-xs' },
    lg: { icon: 'w-10 h-10', text: 'text-2xl', sub: 'text-sm' },
    xl: { icon: 'w-14 h-14', text: 'text-3xl', sub: 'text-base' },
  };

  const config = sizeMap[size] || sizeMap.md;

  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`}>
      {/* Professional Medical AI Vector Emblem */}
      <div className={`relative ${config.icon} flex items-center justify-center shrink-0`}>
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-sm"
        >
          {/* Outer Rounded Circular Shield */}
          <circle
            cx="24"
            cy="24"
            r="22"
            className="fill-[#1E3E41] stroke-[#3D7479]"
            strokeWidth="2"
          />

          {/* Clinical Cross Vertical Bar */}
          <rect
            x="21"
            y="10"
            width="6"
            height="28"
            rx="3"
            className="fill-[#F3EDE6]"
          />

          {/* Clinical Cross Horizontal Base Bar (Subtle) */}
          <rect
            x="11"
            y="21"
            width="26"
            height="6"
            rx="3"
            className="fill-[#F3EDE6]/40"
          />

          {/* Active ECG Pulse Telemetry Waveform */}
          <path
            d="M9 24H16L19 15L23 33L27 18L30 24H39"
            className="stroke-emerald-400"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Predictive AI Neural Spark Dot */}
          <circle
            cx="33"
            cy="15"
            r="3"
            className="fill-sky-400"
          />
        </svg>
      </div>

      {showText && (
        <div className="flex flex-col text-left">
          <div className="flex items-baseline">
            <span className={`font-bold text-white tracking-tight ${config.text}`}>
              Sepsis
            </span>
            <span className={`font-black text-[#F3EDE6] tracking-tight ml-0.5 ${config.text}`}>
              AI
            </span>
          </div>
          <span className={`text-[#F3EDE6]/75 font-medium -mt-1 ${config.sub}`}>
            Hospital Clinical Intelligence
          </span>
        </div>
      )}
    </div>
  );
};

export default SepsisLogo;
