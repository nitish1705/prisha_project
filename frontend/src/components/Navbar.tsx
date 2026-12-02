import React, { useState, useRef, useEffect } from 'react';
import {
  Bell,
  Settings,
  LogOut,
  ChevronDown,
  Menu,
  X
} from 'lucide-react';
import { User } from '../types';
import { SepsisLogo } from './SepsisLogo';

export type MainNavPage = 'home' | 'dashboard' | 'patients' | 'alerts' | 'simulator' | 'insights' | 'settings';

interface NavbarProps {
  currentPage: MainNavPage;
  onNavigate: (page: MainNavPage) => void;
  user: User | null;
  activeAlertCount?: number;
  onLoginClick: () => void;
  onLogoutClick: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentPage,
  onNavigate,
  user,
  activeAlertCount = 0,
  onLoginClick,
  onLogoutClick,
}) => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navItems: { id: MainNavPage; label: string; badge?: number }[] = [
    { id: 'home', label: 'Home' },
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'patients', label: 'Patients' },
    { id: 'alerts', label: 'Alerts', badge: activeAlertCount > 0 ? activeAlertCount : undefined },
    { id: 'simulator', label: 'Simulator' },
    { id: 'insights', label: 'Insights' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#2D595D] border-b border-[#1E3E41] shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Left: Brand / Logo */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigate('home')}
              className="flex items-center gap-2.5 text-left group focus:outline-none"
            >
              <SepsisLogo size="md" />
              <div className="flex items-baseline">
                <span className="text-lg font-bold text-white tracking-tight group-hover:text-[#F3EDE6] transition-colors">
                  Sepsis<span className="text-[#F3EDE6]">AI</span>
                </span>
                <span className="hidden md:inline ml-2 text-xs text-[#F3EDE6]/80 font-medium pl-2 border-l border-[#3D7479]">
                  Hospital Clinical Surveillance
                </span>
              </div>
            </button>
          </div>

          {/* Center: Clean Text Navigation Tabs */}
          <nav className="hidden md:flex items-center space-x-1 h-16">
            {navItems.map((item) => {
              const isActive = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onNavigate(item.id);
                  }}
                  className={`relative h-16 px-4 flex items-center gap-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-white font-semibold'
                      : 'text-[#F3EDE6]/80 hover:text-white hover:bg-[#254A4E]/50'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="inline-flex items-center justify-center px-1.5 py-0.5 text-[11px] font-bold leading-none text-white bg-rose-500 rounded-full shadow-sm">
                      {item.badge}
                    </span>
                  )}
                  {/* Active indicator underline */}
                  {isActive && (
                    <div className="absolute bottom-0 left-3 right-3 h-[3px] bg-[#F3EDE6] rounded-full shadow-sm" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Quick actions & User Profile */}
          <div className="flex items-center gap-2.5">
            {/* Alerts Bell Shortcut */}
            <button
              onClick={() => onNavigate('alerts')}
              title="Bedside Alerts"
              className="relative p-2 rounded-lg text-[#F3EDE6]/80 hover:text-white hover:bg-[#254A4E] transition-colors focus:outline-none"
            >
              <Bell className="w-5 h-5" />
              {activeAlertCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-[#2D595D]" />
              )}
            </button>

            {/* Quick Settings Icon */}
            <button
              onClick={() => onNavigate('settings')}
              title="Settings"
              className={`p-2 rounded-lg transition-colors focus:outline-none ${
                currentPage === 'settings'
                  ? 'text-white bg-[#1E3E41]'
                  : 'text-[#F3EDE6]/80 hover:text-white hover:bg-[#254A4E]'
              }`}
            >
              <Settings className="w-5 h-5" />
            </button>

            {/* User Profile / Dropdown */}
            {user ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setIsProfileOpen(!isProfileOpen)}
                  className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg border border-[#3D7479] bg-[#254A4E] hover:bg-[#1E3E41] text-[#F3EDE6] transition-colors focus:outline-none"
                >
                  <div className="w-7 h-7 rounded-full bg-[#F3EDE6] text-[#2D595D] flex items-center justify-center font-bold text-xs shadow-sm">
                    {user.name.charAt(0)}
                  </div>
                  <span className="text-sm font-medium text-[#F3EDE6] hidden sm:inline">
                    {user.name.split(' ')[0]}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#F3EDE6]/70" />
                </button>

                {/* Profile Dropdown Menu */}
                {isProfileOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-[#254A4E] text-[#F3EDE6] rounded-xl shadow-2xl border border-[#3D7479] py-1.5 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                    <div className="px-3.5 py-2 border-b border-[#3D7479]/60">
                      <p className="text-xs font-semibold text-white">{user.name}</p>
                      <p className="text-[11px] text-[#F3EDE6]/70 truncate">{user.email}</p>
                      <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#2D595D] border border-[#3D7479] text-[#F3EDE6] capitalize">
                        {user.role}
                      </span>
                    </div>

                    <button
                      onClick={() => {
                        setIsProfileOpen(false);
                        onNavigate('settings');
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-[#F3EDE6] hover:bg-[#1E3E41] flex items-center gap-2"
                    >
                      <Settings className="w-4 h-4 text-[#F3EDE6]/70" />
                      Settings & Protocols
                    </button>

                    <div className="border-t border-[#3D7479]/60 my-1" />

                    <button
                      onClick={() => {
                        setIsProfileOpen(false);
                        onLogoutClick();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-rose-300 hover:bg-rose-950/40 flex items-center gap-2"
                    >
                      <LogOut className="w-4 h-4 text-rose-400" />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={onLoginClick}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#F3EDE6] text-[#2D595D] hover:bg-white shadow-sm transition-colors"
              >
                Sign In
              </button>
            )}

            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-[#F3EDE6] hover:bg-[#254A4E] focus:outline-none"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-[#3D7479] py-3 space-y-1 bg-[#2D595D]">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  setIsMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium ${
                  currentPage === item.id
                    ? 'bg-[#1E3E41] text-white font-semibold'
                    : 'text-[#F3EDE6]/80 hover:bg-[#254A4E]'
                }`}
              >
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="px-1.5 py-0.5 text-xs font-bold text-white bg-rose-500 rounded-full">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
            <button
              onClick={() => {
                onNavigate('settings');
                setIsMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium ${
                currentPage === 'settings'
                  ? 'bg-[#1E3E41] text-white font-semibold'
                  : 'text-[#F3EDE6]/80 hover:bg-[#254A4E]'
              }`}
            >
              <Settings className="w-4 h-4" />
              Settings
            </button>
          </div>
        )}
      </div>
    </header>
  );
};

export default Navbar;
