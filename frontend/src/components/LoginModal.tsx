import React, { useState } from 'react';
import { X, Lock, Mail, ShieldAlert, Sparkles, UserCheck } from 'lucide-react';
import { User } from '../types';
import api from '../services/api';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: User) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [email, setEmail] = useState('clinician@sepsis.org');
  const [password, setPassword] = useState('Clinician123!');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const authRes = await api.login(email, password);
      const user: User = {
        id: authRes.user_id,
        name: authRes.name,
        email: authRes.email,
        role: authRes.role as any,
      };
      onSuccess(user);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to authenticate. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDemo = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-[#2D595D] border border-[#3D7479] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-150 text-[#F3EDE6]">
        {/* Header */}
        <div className="p-5 border-b border-[#3D7479] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#254A4E] text-[#F3EDE6] rounded-lg border border-[#3D7479]">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Clinical Authentication</h3>
              <p className="text-[11px] text-[#F3EDE6]/75">Sign in to manage patient protocols</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[#F3EDE6]/70 hover:text-white rounded-lg hover:bg-[#254A4E] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-900/40 border border-rose-500/40 text-rose-200 text-xs rounded-xl flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#F3EDE6] mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#2D595D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#FAF6F0] border border-[#3D7479] rounded-xl pl-9 pr-3 py-2 text-xs text-[#1E3E41] focus:outline-none focus:ring-2 focus:ring-[#1E3E41] transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#F3EDE6] mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#2D595D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#FAF6F0] border border-[#3D7479] rounded-xl pl-9 pr-3 py-2 text-xs text-[#1E3E41] focus:outline-none focus:ring-2 focus:ring-[#1E3E41] transition"
              />
            </div>
          </div>

          {/* Quick Demo Selector */}
          <div className="pt-2">
            <p className="text-[10px] uppercase font-bold text-[#F3EDE6]/80 tracking-wider mb-2 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span>Quick Demo Accounts</span>
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleSelectDemo('clinician@sepsis.org', 'Clinician123!')}
                className="p-2 text-left bg-[#254A4E] hover:bg-[#1E3E41] border border-[#3D7479] rounded-lg transition"
              >
                <p className="text-[10px] font-bold text-white">Clinician</p>
                <p className="text-[9px] text-[#F3EDE6]/70 truncate">Dr. S. Chen</p>
              </button>

              <button
                type="button"
                onClick={() => handleSelectDemo('researcher@sepsis.org', 'Research123!')}
                className="p-2 text-left bg-[#254A4E] hover:bg-[#1E3E41] border border-[#3D7479] rounded-lg transition"
              >
                <p className="text-[10px] font-bold text-white">Researcher</p>
                <p className="text-[9px] text-[#F3EDE6]/70 truncate">Prof. Rivera</p>
              </button>

              <button
                type="button"
                onClick={() => handleSelectDemo('admin@sepsis.org', 'Admin123!')}
                className="p-2 text-left bg-[#254A4E] hover:bg-[#1E3E41] border border-[#3D7479] rounded-lg transition"
              >
                <p className="text-[10px] font-bold text-white">Admin</p>
                <p className="text-[9px] text-[#F3EDE6]/70 truncate">Sys Admin</p>
              </button>
            </div>
          </div>

          <div className="pt-3">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-[#1E3E41] hover:bg-[#152B2D] disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-lg border border-[#3D7479] transition flex items-center justify-center gap-2"
            >
              {loading ? (
                <span>Authenticating...</span>
              ) : (
                <>
                  <UserCheck className="w-4 h-4" />
                  <span>Authenticate Session</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default LoginModal;
