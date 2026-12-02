import { useState, useEffect } from 'react';
import { Navbar, MainNavPage } from './components/Navbar';
import { LoginModal } from './components/LoginModal';
import { User } from './types';
import api from './services/api';
import { SepsisLogo } from './components/SepsisLogo';

import Landing from './pages/Landing';
import Dashboard from './pages/Dashboard';
import Patients from './pages/Patients';
import PatientDetails from './pages/PatientDetails';
import Alerts from './pages/Alerts';
import Insights from './pages/Insights';
import Simulator from './pages/Simulator';
import SettingsPage from './pages/Settings';

export default function App() {
  const [currentPage, setCurrentPage] = useState<MainNavPage>('home');
  const [user, setUser] = useState<User | null>({
    id: 'demo-clinician',
    name: 'Alex Chen, MD',
    email: 'alex@sepsis.org',
    role: 'clinician',
  });
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [activeAlertCount, setActiveAlertCount] = useState(12);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);

  const handleSelectPatient = (patientId: string) => {
    setSelectedPatientId(patientId);
    setCurrentPage('patients');
  };

  const handleNavigate = (page: MainNavPage) => {
    // If clicking "Patients" from another page, reset to list view
    if (page === 'patients' && currentPage !== 'patients') {
      setSelectedPatientId(null);
    }
    setCurrentPage(page);
  };

  // Poll or fetch active alerts count
  useEffect(() => {
    const fetchAlertCount = async () => {
      try {
        const data = await api.getAlerts({ status: 'ACTIVE' });
        setActiveAlertCount(data.active_count);
      } catch (err) {
        // Fallback default
        setActiveAlertCount(12);
      }
    };
    fetchAlertCount();
    const interval = setInterval(fetchAlertCount, 20000);
    return () => clearInterval(interval);
  }, []);

  // Try restoring existing user session
  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('sepsis_access_token');
      if (token) {
        try {
          const profile = await api.getMe();
          setUser(profile);
        } catch {
          // Keep demo fallback
        }
      }
    };
    checkAuth();
  }, []);

  const handleLogout = () => {
    api.logout();
    setUser(null);
  };

  return (
    <div className="min-h-screen bg-[#F3EDE6] text-[#1E3E41] font-sans flex flex-col antialiased selection:bg-[#2D595D] selection:text-[#F3EDE6]">
      {/* 1. Global Consistent Top Navbar */}
      <Navbar
        currentPage={currentPage}
        onNavigate={handleNavigate}
        user={user}
        activeAlertCount={activeAlertCount}
        onLoginClick={() => setIsLoginOpen(true)}
        onLogoutClick={handleLogout}
      />

      {/* 2. Main Page Content Viewport */}
      <main className="flex-1 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
        {currentPage === 'home' && (
          <Landing onNavigate={handleNavigate} />
        )}

        {currentPage === 'dashboard' && (
          <Dashboard
            onSelectPatient={handleSelectPatient}
            onNavigateToTab={handleNavigate}
          />
        )}

        {currentPage === 'patients' && (
          selectedPatientId ? (
            <PatientDetails
              patientId={selectedPatientId}
              onBack={() => setSelectedPatientId(null)}
              onNavigateToTab={handleNavigate}
            />
          ) : (
            <Patients
              onSelectPatient={handleSelectPatient}
            />
          )
        )}

        {currentPage === 'alerts' && (
          <Alerts
            onSelectPatient={handleSelectPatient}
            onNavigateToTab={handleNavigate}
          />
        )}

        {currentPage === 'simulator' && <Simulator />}

        {currentPage === 'insights' && (
          <Insights />
        )}

        {currentPage === 'settings' && (
          <SettingsPage />
        )}
      </main>

      {/* 3. Hospital Clinical Surveillance Footer */}
      <footer className="border-t border-[#1E3E41] py-4 px-6 text-center text-xs bg-[#2D595D] text-[#F3EDE6]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-medium">
            <SepsisLogo size="sm" />
            <span><strong>SepsisAI</strong> • Hospital Clinical Surveillance</span>
          </div>
          <span className="text-[#F3EDE6]/75">Hospital Decision Support Platform • Continuous ICU & Emergency Department Surveillance</span>
        </div>
      </footer>

      {/* Authentication Modal */}
      <LoginModal
        isOpen={isLoginOpen}
        onClose={() => setIsLoginOpen(false)}
        onSuccess={(newUser) => setUser(newUser)}
      />
    </div>
  );
}
