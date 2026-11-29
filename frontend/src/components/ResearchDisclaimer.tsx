import React from 'react';
import { ShieldAlert } from 'lucide-react';

interface ResearchDisclaimerProps {
  compact?: boolean;
}

export const ResearchDisclaimer: React.FC<ResearchDisclaimerProps> = ({ compact = false }) => {
  if (compact) {
    return (
      <div className="bg-[#2D595D]/20 border-b border-[#2D595D]/30 px-4 py-1.5 flex items-center justify-between text-[11px] text-[#1E3E41]">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-3.5 h-3.5 text-[#2D595D] shrink-0" />
          <span>
            <strong>Clinical Decision Support:</strong> For licensed hospital staff. Interventions must follow standard hospital sepsis protocols.
          </span>
        </div>
        <span className="text-[10px] text-[#2D595D]/70 font-mono hidden md:inline">ICU Surveillance</span>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF6F0] border border-[#2D595D]/20 rounded-xl p-4 flex items-start gap-3 text-xs text-[#1E3E41]">
      <div className="p-2 bg-[#2D595D]/10 text-[#2D595D] rounded-lg border border-[#2D595D]/20 shrink-0">
        <ShieldAlert className="w-5 h-5" />
      </div>
      <div>
        <h4 className="font-semibold text-[#1E3E41] text-xs uppercase tracking-wider mb-1">
          Hospital Clinical Decision Support Notice
        </h4>
        <p className="text-[#2D595D]/80 leading-relaxed text-xs">
          SepsisAI provides assistive predictive intelligence to support hospital clinical workflows and nursing triage. All interventions should align with established hospital sepsis protocols and clinical physician judgment.
        </p>
      </div>
    </div>
  );
};

export default ResearchDisclaimer;
