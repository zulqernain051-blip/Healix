import Operations from './pages/admin/Operations';
import Analytics from './pages/Analytics';
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuthStore } from './store/auth';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import AccountSecurity from './pages/AccountSecurity';

// Admin Pages
import AdminDashboard from './pages/admin/Dashboard';
import AdminUsers from './pages/admin/Users';
import NurseVerification from './pages/admin/NurseVerification';
import DoctorVerification from './pages/admin/DoctorVerification';
import ParamedicVerification from './pages/admin/ParamedicVerification';
import MarketplaceMonitor from './pages/admin/Marketplace';
import PlatformConfig from './pages/admin/Config';
import AuditLogs from './pages/admin/AuditLogs';

// Doctor Pages
import DoctorDashboard from './pages/doctor/Dashboard';
import HomeVisits from './pages/doctor/HomeVisits';
import CaseReview from './pages/doctor/CaseReview';
import DoctorCredentials from './pages/doctor/Credentials';
import EmergencyOperations from './pages/EmergencyOperations';

import './styles/index.css';
import { RouteRecovery } from './components/RouteRecovery';

function ProtectedRoute({ children, role }: { children: React.ReactNode; role?: 'ADMIN' | 'DOCTOR' }) {
  const { token, user } = useAuthStore();
  if (!token || !user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function AdminLayout() {
  const { tab = 'dashboard' } = useParams();
  const activeTab = tab;
  if (!['dashboard', 'users', 'operations', 'nurses', 'doctors', 'paramedics', 'marketplace', 'config', 'audit', 'emergency', 'security', 'analytics'].includes(activeTab)) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <div className="app-layout">
      <Sidebar role="ADMIN" activeTab={activeTab} />
      <main className="main-content" key={activeTab}>
        {activeTab === 'dashboard' && <AdminDashboard />}
        {activeTab === 'users' && <AdminUsers />}
        {activeTab === 'operations' && <Operations />}
        {activeTab === 'nurses' && <NurseVerification />}
        {activeTab === 'doctors' && <DoctorVerification />}
        {activeTab === 'paramedics' && <ParamedicVerification />}
        {activeTab === 'marketplace' && <MarketplaceMonitor />}
        {activeTab === 'config' && <PlatformConfig />}
        {activeTab === 'audit' && <AuditLogs />}
        {activeTab === 'emergency' && <EmergencyOperations />}
        {activeTab === 'security' && <AccountSecurity />}
        {activeTab === 'analytics' && <Analytics />}
      </main>
    </div>
  );
}

function DoctorLayout() {
  const { tab = 'dashboard', caseId } = useParams();
  const navigate = useNavigate();
  const activeTab = tab === 'cases' ? 'dashboard' : tab;
  if ((caseId && tab !== 'cases') || !['dashboard', 'homevisits', 'emergency', 'credentials', 'security', 'analytics'].includes(activeTab)) {
    return <Navigate to="/doctor" replace />;
  }

  return (
    <div className="app-layout">
      <Sidebar role="DOCTOR" activeTab={activeTab} />
      <main className="main-content" key={caseId || activeTab}>
        {caseId ? (
          <CaseReview caseId={caseId} onBack={() => navigate('/doctor')} />
        ) : (
          <>
            {activeTab === 'dashboard' && <DoctorDashboard onSelectCase={id => navigate(`/doctor/cases/${id}`)} onOpenCredentials={() => navigate('/doctor/credentials')} />}
            {activeTab === 'homevisits' && <HomeVisits />}
            {activeTab === 'emergency' && <EmergencyOperations />}
            {activeTab === 'credentials' && <DoctorCredentials />}
        {activeTab === 'security' && <AccountSecurity />}
        {activeTab === 'analytics' && <Analytics />}
          </>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <RouteRecovery>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/admin/:tab?"
            element={
              <ProtectedRoute role="ADMIN">
                <AdminLayout />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor/:tab?/:caseId?"
            element={
              <ProtectedRoute role="DOCTOR">
                <DoctorLayout />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </RouteRecovery>
    </BrowserRouter>
  );
}
