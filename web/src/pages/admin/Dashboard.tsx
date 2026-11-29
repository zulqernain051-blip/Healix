import React, { useEffect, useState } from 'react';
import { useAdminStore } from '../../store/admin';
import { Users, UserCheck, ShieldAlert, Award, FileText, CheckCircle2 } from 'lucide-react';
import { PortalDialog } from '../../components/PortalDialog';

export default function Dashboard() {
  const { stats, fetchStats, isLoading, fetchClinicalCases, overrideAssignment, doctorsList, fetchAllDoctors } = useAdminStore();
  const [escalatedCases, setEscalatedCases] = useState<any[]>([]);
  const [loadingCases, setLoadingCases] = useState(true);
  const [caseError, setCaseError] = useState('');
  const [statsError, setStatsError] = useState('');
  const [assigningCase, setAssigningCase] = useState<string | null>(null);
  const [doctorId, setDoctorId] = useState('');
  const [assignmentError, setAssignmentError] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const eligibleDoctors = doctorsList.filter(doctor => doctor.verificationStatus === 'VERIFIED' && doctor.user?.status === 'ACTIVE');

  const loadStats = () => {
    setStatsError('');
    void fetchStats().catch(error => setStatsError(error.message));
  };

  useEffect(() => {
    loadStats();
    void loadEscalatedCases();
  }, []);

  const loadEscalatedCases = async () => {
    setLoadingCases(true);
    setCaseError('');
    try {
      const allCases: any = await fetchClinicalCases();
      const caseList = Array.isArray(allCases) ? allCases : (allCases?.data || []);
      const alerts = caseList.filter((c: any) => 
        c.status === 'ADMIN_ESCALATED' || 
        (c.status === 'PROFESSIONAL_BROADCAST' && c.slaDeadline && new Date(c.slaDeadline) < new Date()) ||
        c.status === 'UNASSIGNED'
      );
      setEscalatedCases(alerts);
    } catch (error: any) {
      setCaseError(error.message || 'Could not load emergency cases.');
    } finally {
      setLoadingCases(false);
    }
  };

  const openAssignment = async (caseId: string) => {
    setAssigningCase(caseId);
    setDoctorId('');
    setAssignmentError('');
    setLoadingDoctors(true);
    try {
      await fetchAllDoctors('VERIFIED');
    } catch (error: any) {
      setAssignmentError(error.message);
    } finally {
      setLoadingDoctors(false);
    }
  };

  const handleAssignDoctor = async () => {
    if (!assigningCase || !doctorId || assigning) return;
    setAssigning(true);
    setAssignmentError('');
    try {
      await overrideAssignment(assigningCase, doctorId, 'Emergency Admin Override');
      setAssigningCase(null);
      await loadEscalatedCases();
    } catch (error: any) {
      setAssignmentError(error.message || 'Could not assign this doctor.');
    } finally {
      setAssigning(false);
    }
  };

  if (isLoading && !stats && loadingCases) {
    return (
      <div className="loading-page">
        <div className="spinner"></div>
      </div>
    );
  }

  const s = stats || {
    totalUsers: '—',
    activeUsers: '—',
    pendingNurses: '—',
    pendingDoctors: '—',
    totalVisits: '—',
    completedVisits: '—',
    activeContracts: '—',
    highRiskCases: '—',
    totalNurses: '—',
    totalDoctors: '—',
    totalPatients: '—',
  };

  return (
    <div className="page">
      <div className="page-header">
        <h2 className="page-title">Operations Control Panel</h2>
        <p className="page-subtitle">Platform health metrics, user onboarding status, and visit telemetry</p>
      </div>
      {statsError && <p role="alert">{statsError} <button className="btn btn-ghost" onClick={loadStats}>Retry summary</button></p>}

      <div className="stats-grid">
        <div className="stat-card teal">
          <div className="stat-icon"><Users /></div>
          <div className="stat-value">{s.totalUsers}</div>
          <div className="stat-label">Total Registered Users</div>
          <div className="stat-sub">Active: {s.activeUsers} | Suspended: {s.totalUsers - s.activeUsers}</div>
        </div>

        <div className="stat-card emerald">
          <div className="stat-icon"><CheckCircle2 /></div>
          <div className="stat-value">{s.pendingNurses}</div>
          <div className="stat-label">Pending Nurses</div>
          <div className="stat-sub">Total verified: {s.totalNurses - s.pendingNurses}</div>
        </div>

        <div className="stat-card purple">
          <div className="stat-icon"><Award /></div>
          <div className="stat-value">{s.pendingDoctors}</div>
          <div className="stat-label">Pending Doctors</div>
          <div className="stat-sub">Total verified: {s.totalDoctors - s.pendingDoctors}</div>
        </div>

        <div className="stat-card blue">
          <div className="stat-icon"><FileText /></div>
          <div className="stat-value">{s.activeContracts}</div>
          <div className="stat-label">Active Contracts</div>
          <div className="stat-sub">Total agreements active in-field</div>
        </div>

        <div className="stat-card red">
          <div className="stat-icon"><ShieldAlert /></div>
          <div className="stat-value">{s.highRiskCases}</div>
          <div className="stat-label">High-Risk Cases</div>
          <div className="stat-sub">Awaiting urgent doctor review</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: '24px' }}>
        <h3 className="card-title">System-Wide Telemetry</h3>
        <div className="vitals-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          <div className="vital-box">
            <div className="vital-value">{s.totalVisits}</div>
            <div className="vital-label">Visits Scheduled</div>
          </div>
          <div className="vital-box">
            <div className="vital-value">{s.completedVisits}</div>
            <div className="vital-label">Visits Completed</div>
          </div>
          <div className="vital-box">
            <div className="vital-value">{s.totalNurses}</div>
            <div className="vital-label">Nurses Registered</div>
          </div>
          <div className="vital-box">
            <div className="vital-value">{s.totalDoctors}</div>
            <div className="vital-label">Doctors Registered</div>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: '24px' }}>
          <h3 className="card-title">🚨 Emergency Escalations Action Required</h3>
          {loadingCases ? <p role="status">Loading cases…</p> : caseError ? (
            <p role="alert">{caseError} <button className="btn btn-ghost" onClick={() => void loadEscalatedCases()}>Retry cases</button></p>
          ) : escalatedCases.length === 0 ? <p style={{ margin: '12px 0' }}>No emergency cases require admin intervention.</p> : (
            <div className="table-container" style={{ marginTop: '12px' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Case ID</th>
                    <th>Patient</th>
                    <th>Risk Tier</th>
                    <th>Status</th>
                    <th>SLA Deadline</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {escalatedCases.map(c => (
                    <tr key={c.id}>
                      <td>{c.id.substring(0, 8)}...</td>
                      <td>{c.visit?.request?.patient?.user?.fullName || 'Unknown'}</td>
                      <td><span className={'badge ' + (c.riskTier === 'CRITICAL' ? 'badge-red' : 'badge-amber')}>{c.riskTier}</span></td>
                      <td>
                        {c.status}
                        {c.status === 'PROFESSIONAL_BROADCAST' && <span style={{ color: 'var(--red)', marginLeft: 8, fontSize: '0.8rem', fontWeight: 600 }}>⚠️ Professional SLA exceeded</span>}
                      </td>
                      <td>{new Date(c.slaDeadline).toLocaleTimeString()}</td>
                      <td>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => void openAssignment(c.id)}
                          disabled={Boolean(assigningCase)}
                        >
                          {assigningCase === c.id ? 'Assigning...' : 'ASSIGN DOCTOR'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {assigningCase && (
          <PortalDialog label="Assign a doctor" onClose={() => { if (!assigning) setAssigningCase(null); }}>
            <h3>Assign a doctor</h3>
            {loadingDoctors ? <p role="status">Loading verified doctors…</p> : (
              <label>Doctor<select className="form-input" value={doctorId} onChange={event => setDoctorId(event.target.value)}>
                <option value="">Select a doctor</option>
                {eligibleDoctors.map(doctor => <option key={doctor.id} value={doctor.id}>{doctor.user.fullName}</option>)}
              </select></label>
            )}
            {!loadingDoctors && !assignmentError && !eligibleDoctors.length && <p>No active verified doctors found.</p>}
            {assignmentError && <p role="alert">{assignmentError}</p>}
            <div className="modal-actions">
              <button className="btn btn-ghost" disabled={assigning} onClick={() => setAssigningCase(null)}>Cancel</button>
              <button className="btn btn-primary" disabled={!doctorId || assigning || loadingDoctors} onClick={() => void handleAssignDoctor()}>Assign doctor</button>
            </div>
          </PortalDialog>
        )}
      </div>
    );
  }
