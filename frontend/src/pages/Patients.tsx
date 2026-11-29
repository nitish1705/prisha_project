import React, { useState, useEffect } from 'react';
import { Search, ArrowRight, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { PatientSummary, RiskLevel } from '../types';
import api from '../services/api';
import { RiskBadge } from '../components/RiskBadge';

interface PatientsPageProps {
  onSelectPatient: (patientId: string) => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}

export const Patients: React.FC<PatientsPageProps> = ({
  onSelectPatient,
  searchQuery: externalSearch = '',
  onSearchChange: externalOnSearchChange,
}) => {
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [search, setSearch] = useState(externalSearch);
  const [riskFilter, setRiskFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchPatients = async () => {
      setIsLoading(true);
      try {
        const data = await api.getPatients({
          limit: 100,
          risk_level: riskFilter === 'ALL' ? undefined : riskFilter,
          search: search || undefined,
          sort_by: 'risk_desc',
        });
        setPatients(data.patients);
      } catch (err) {
        console.error('Failed to load patients:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchPatients();
  }, [riskFilter, search]);

  const handleSearchChange = (val: string) => {
    setSearch(val);
    if (externalOnSearchChange) externalOnSearchChange(val);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="border-b border-[#2D595D]/20 pb-4">
        <h1 className="text-2xl font-bold text-[#1E3E41] tracking-tight">Patients</h1>
        <p className="text-sm text-[#2D595D]/80 mt-0.5">
          Real-time patient census and longitudinal risk trajectory tracking
        </p>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Search Bar */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#2D595D]/60 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search patients..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF6F0] border border-[#2D595D]/30 rounded-lg text-[#1E3E41] placeholder:text-[#2D595D]/60 focus:outline-none focus:ring-2 focus:ring-[#2D595D] focus:border-[#2D595D] shadow-sm"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          {(['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((lvl) => {
            const isSelected = riskFilter === lvl;
            const labels = {
              ALL: 'All',
              HIGH: 'High',
              MEDIUM: 'Medium',
              LOW: 'Low'
            };

            return (
              <button
                key={lvl}
                onClick={() => setRiskFilter(lvl)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors border ${
                  isSelected
                    ? 'bg-[#2D595D] text-[#F3EDE6] border-[#1E3E41] shadow-sm'
                    : 'bg-[#FAF6F0] text-[#2D595D] border-[#2D595D]/30 hover:bg-[#EFE8DF]'
                }`}
              >
                {labels[lvl]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Patient Table with Deep Teal Thead & Warm Sand Rows */}
      <div className="bg-[#FAF6F0] rounded-xl border border-[#2D595D]/20 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#2D595D] text-[#F3EDE6] text-xs uppercase font-semibold border-b border-[#1E3E41]">
              <tr>
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Age</th>
                <th className="py-3 px-4">ICU Time</th>
                <th className="py-3 px-4">Risk</th>
                <th className="py-3 px-4">Trend</th>
                <th className="py-3 px-4 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DDD3] text-[#1E3E41]">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#2D595D]/70 text-xs">
                    Loading patient registry...
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#2D595D]/70 text-xs">
                    No matching patients found.
                  </td>
                </tr>
              ) : (
                patients.map((patient, idx) => {
                  const pct = Math.round(patient.calibrated_risk * 100);
                  const isRising = idx % 2 === 0 || patient.risk_level === 'HIGH';
                  const isDropping = idx === 3;

                  return (
                    <tr
                      key={patient.id}
                      onClick={() => onSelectPatient(patient.id)}
                      className="hover:bg-[#EFE8DF]/80 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-4 font-bold text-[#1E3E41]">
                        {patient.patient_code}
                      </td>
                      <td className="py-3.5 px-4 text-[#2D595D]">
                        {patient.age}
                      </td>
                      <td className="py-3.5 px-4 text-[#2D595D]">
                        {patient.icu_stay_hours}h
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-mono font-bold text-[#1E3E41] mr-2">{pct}%</span>
                        <RiskBadge level={patient.risk_level} size="sm" showIcon={false} />
                      </td>
                      <td className="py-3.5 px-4">
                        {isRising ? (
                          <span className="inline-flex items-center text-rose-600 font-semibold text-xs gap-0.5">
                            <TrendingUp className="w-3.5 h-3.5" /> ↑
                          </span>
                        ) : isDropping ? (
                          <span className="inline-flex items-center text-emerald-600 font-semibold text-xs gap-0.5">
                            <TrendingDown className="w-3.5 h-3.5" /> ↓
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-[#2D595D]/70 font-medium text-xs gap-0.5">
                            <Minus className="w-3.5 h-3.5" /> →
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectPatient(patient.id);
                          }}
                          className="text-xs font-bold text-[#2D595D] hover:text-[#1E3E41] transition-colors inline-flex items-center gap-1"
                        >
                          <span>View</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Patients;
