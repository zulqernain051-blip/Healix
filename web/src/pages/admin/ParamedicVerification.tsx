import React, { useState, useEffect } from 'react';
import { useAdminStore } from '../../store/admin';
import { openProtectedDoc } from '../../utils/openProtectedDoc';
import { FileText, Check, X, RotateCcw } from 'lucide-react';

export default function ParamedicVerification() {
  const {
    pendingParamedics,
    fetchPendingParamedics,
    paramedicsList,
    fetchAllParamedics,
    approveParamedic,
    rejectParamedic,
    revokeParamedic,
  } = useAdminStore();

  const [activeTab, setActiveTab] = useState<'PENDING' | 'VERIFIED' | 'REVOKED'>('PENDING');
  const [selectedParamedic, setSelectedParamedic] = useState<any | null>(null);
  const [modalAction, setModalAction] = useState<'REJECT' | 'REVOKE' | null>(null);
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (activeTab === 'PENDING') {
      fetchPendingParamedics().catch(() => {});
    } else if (activeTab === 'VERIFIED') {
      fetchAllParamedics('VERIFIED').catch(() => {});
    } else {
      fetchAllParamedics('').catch(() => {});
    }
  }, [activeTab]);

  const revokedOrRejectedParamedics = paramedicsList.filter(
    (p: any) => p.verificationStatus === 'REVOKED' || p.verificationStatus === 'REJECTED'
  );

  const handleApprove = async (id: string) => {
    if (!window.confirm('Verify / restore EMT credentials for this paramedic?')) return;
    try {
      await approveParamedic(id);
      alert('Paramedic EMT credentials verified successfully');
      fetchPendingParamedics().catch(() => {});
      fetchAllParamedics('').catch(() => {});
    } catch (e: any) {
      alert(e.message || 'Approval failed');
    }
  };

  const handleActionSubmit = async () => {
    if (!selectedParamedic || reason.length < 10) return;
    try {
      if (modalAction === 'REJECT') {
        await rejectParamedic(selectedParamedic.id, reason);
        alert('Paramedic application rejected');
        fetchPendingParamedics().catch(() => {});
      } else {
        await revokeParamedic(selectedParamedic.id, reason);
        alert('Paramedic EMT credentials revoked');
        fetchAllParamedics('VERIFIED').catch(() => {});
      }
      setModalAction(null);
      setSelectedParamedic(null);
    } catch (e: any) {
      alert(e.message || 'Action failed');
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h2 className="page-title">Paramedic EMT Credential Pipeline</h2>
        <p className="page-subtitle">Inspect EMT certifications, CNIC proof, and manage responder dispatch authorization</p>
      </div>

      <div className="tab-bar">
        <button className={`tab-btn ${activeTab === 'PENDING' ? 'active' : ''}`} onClick={() => setActiveTab('PENDING')}>
          Pending Queue ({pendingParamedics.length})
        </button>
        <button className={`tab-btn ${activeTab === 'VERIFIED' ? 'active' : ''}`} onClick={() => setActiveTab('VERIFIED')}>
          Verified Registry
        </button>
        <button className={`tab-btn ${activeTab === 'REVOKED' ? 'active' : ''}`} onClick={() => setActiveTab('REVOKED')}>
          Revoked &amp; Rejected ({revokedOrRejectedParamedics.length})
        </button>
      </div>

      {activeTab === 'PENDING' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {pendingParamedics.map((p: any) => (
            <div key={p.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: '700' }}>{p.user.fullName}</h3>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    Email: {p.user.email} | Phone: {p.user.phone}
                  </div>
                  <div style={{ display: 'flex', gap: '12px', marginTop: '12px', flexWrap: 'wrap' }}>
                    <div style={{ background: 'var(--surface)', padding: '6px 12px', borderRadius: '6px', fontSize: '12px' }}>
                      <strong>EMT Certification:</strong> {p.certificationNumber}
                    </div>
                  </div>
                  {(p.revocationReason || p.rejectionReason) && (
                    <div style={{ marginTop: '10px', padding: '8px 12px', borderRadius: '6px', background: 'rgba(245, 158, 11, 0.1)', fontSize: '12.5px' }}>
                      <strong>Prior Note / Appeal:</strong> {p.revocationReason || p.rejectionReason}
                    </div>
                  )}
                  <div style={{ marginTop: '14px' }}>
                    <h4 style={{ fontSize: '12px', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px' }}>
                      Submitted Verification Documents
                    </h4>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      {(p.user.documents || []).map((doc: any) => (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => void openProtectedDoc(doc.fileUrl)}
                          className="btn btn-ghost btn-sm"
                        >
                          <FileText size={14} />
                          <span>{doc.documentType}</span>
                        </button>
                      ))}
                      {(p.user.documents || []).length === 0 && (
                        <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>No verification documents uploaded.</span>
                      )}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button className="btn btn-danger" onClick={() => { setSelectedParamedic(p); setModalAction('REJECT'); setReason(''); }}>
                    <X size={16} /> Reject
                  </button>
                  <button className="btn btn-primary" onClick={() => void handleApprove(p.id)}>
                    <Check size={16} /> Verify &amp; Approve
                  </button>
                </div>
              </div>
            </div>
          ))}
          {pendingParamedics.length === 0 && (
            <div className="empty-state">
              <h3>All caught up!</h3>
              <p>No paramedic EMT verification requests are currently pending.</p>
            </div>
          )}
        </div>
      ) : activeTab === 'REVOKED' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {revokedOrRejectedParamedics.map((p: any) => (
            <div key={p.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h3 style={{ fontSize: '16px', fontWeight: '700' }}>{p.user.fullName}</h3>
                    <span className="badge badge-red">{p.verificationStatus}</span>
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    Email: {p.user.email} | Phone: {p.user.phone} | EMT: {p.certificationNumber}
                  </div>
                  {(p.revocationReason || p.rejectionReason) && (
                    <div style={{ marginTop: '8px', fontSize: '13px', color: 'var(--red)' }}>
                      <strong>Reason:</strong> {p.revocationReason || p.rejectionReason}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                    {(p.user.documents || []).map((doc: any) => (
                      <button key={doc.id} type="button" onClick={() => void openProtectedDoc(doc.fileUrl)} className="btn btn-ghost btn-sm">
                        <FileText size={14} /> <span>{doc.documentType}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <button className="btn btn-primary" onClick={() => void handleApprove(p.id)}>
                  <RotateCcw size={15} /> Re-Verify &amp; Restore
                </button>
              </div>
            </div>
          ))}
          {revokedOrRejectedParamedics.length === 0 && (
            <div className="empty-state">
              <h3>None revoked or rejected</h3>
              <p>There are currently no revoked or rejected paramedic credentials.</p>
            </div>
          )}
        </div>
      ) : (
        <div className="card">
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Paramedic Name</th>
                  <th>Email / Phone</th>
                  <th>EMT Certification</th>
                  <th>CNIC</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paramedicsList.map((p: any) => (
                  <tr key={p.id}>
                    <td style={{ fontWeight: '600' }}>{p.user.fullName}</td>
                    <td>
                      <div>{p.user.email}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{p.user.phone}</div>
                    </td>
                    <td>{p.certificationNumber}</td>
                    <td>{p.cnic}</td>
                    <td>
                      <button className="btn btn-danger btn-sm" onClick={() => { setSelectedParamedic(p); setModalAction('REVOKE'); setReason(''); }}>
                        Revoke EMT
                      </button>
                    </td>
                  </tr>
                ))}
                {paramedicsList.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '24px' }}>No verified paramedics in registry.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalAction && selectedParamedic && (
        <div className="modal-overlay">
          <div className="modal">
            <h3 className="modal-title">{modalAction === 'REJECT' ? 'Reject EMT Application' : 'Revoke EMT Credentials'}</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              Action target: <strong>{selectedParamedic.user.fullName}</strong>.
            </p>
            <div className="form-group">
              <label className="form-label">Justification / Reason (min 10 chars)</label>
              <textarea
                className="form-input"
                style={{ height: '100px', resize: 'none' }}
                placeholder="Log the reason for auditing/notifications..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => { setModalAction(null); setSelectedParamedic(null); }}>Cancel</button>
              <button className="btn btn-danger" disabled={reason.length < 10} onClick={() => void handleActionSubmit()}>
                Confirm Action
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
