import React, { useCallback, useEffect, useState } from 'react';
import { api, webRequest } from '../../store/auth';
import { openProtectedDoc } from '../../utils/openProtectedDoc';
import { ShieldAlert, ShieldCheck, Upload, FileText, RefreshCw } from 'lucide-react';

const DOC_TYPES = [
  { key: 'DOCTOR_PMDC', label: 'PMDC Registration / Renewal License' },
  { key: 'CNIC_FRONT', label: 'Identity Document (CNIC Front)' },
  { key: 'CNIC_BACK', label: 'Identity Document (CNIC Back)' },
  { key: 'DEGREE', label: 'MBBS / Specialist Medical Degree' },
] as const;

export default function DoctorCredentials() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busyDoc, setBusyDoc] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [pmdcNumber, setPmdcNumber] = useState('');
  const [bio, setBio] = useState('');
  const [appealNote, setAppealNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api('GET', '/doctors/me/verification');
      setData(res);
      setPmdcNumber(res.pmdcNumber || '');
      setBio(res.bio || '');
    } catch (e: any) {
      setError(e.message || 'Unable to load PMDC verification details');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpload = async (documentType: string, file?: File) => {
    if (!file) return;
    setBusyDoc(documentType);
    setError('');
    setSuccess('');
    try {
      const form = new FormData();
      form.append('documentType', documentType);
      form.append('file', file);
      const res = await webRequest('/doctors/me/verification/file', {
        method: 'POST',
        body: form,
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || 'Upload failed');
      setSuccess('Document uploaded. Submit re-verification below when ready for Administrator review.');
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to upload verification document');
    } finally {
      setBusyDoc('');
    }
  };

  const handleResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pmdcNumber.trim().length < 4) {
      setError('Enter a valid PMDC registration number (at least 4 characters).');
      return;
    }
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await api('POST', '/doctors/me/verification/resubmit', {
        pmdcNumber: pmdcNumber.trim(),
        bio: bio.trim() || undefined,
        note: appealNote.trim() || undefined,
      });
      setAppealNote('');
      setSuccess('PMDC re-verification request submitted! Your profile is now in the Admin Pending Queue.');
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to submit PMDC re-verification');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="loading-page">
        <div className="spinner" />
        <p>Loading PMDC verification status…</p>
      </div>
    );
  }

  const status = data?.verificationStatus || 'PENDING';
  const isVerified = status === 'VERIFIED';
  const isRevokedOrRejected = status === 'REVOKED' || status === 'REJECTED';
  const noticeReason = status === 'REVOKED' ? data?.revocationReason : data?.rejectionReason;

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 className="page-title">PMDC Credentials &amp; Re-Verification</h2>
          <p className="page-subtitle">Manage your medical registration, upload credential proof, or appeal revoked/rejected status</p>
        </div>
        <button className="btn btn-ghost" onClick={() => void load()}>
          <RefreshCw size={15} /> Refresh Status
        </button>
      </div>

      {error && (
        <div className="card" role="alert" style={{ borderColor: 'var(--red)', color: 'var(--red)', marginBottom: '16px' }}>
          {error}
        </div>
      )}
      {success && (
        <div className="card" role="status" style={{ borderColor: 'var(--emerald)', color: 'var(--emerald)', marginBottom: '16px' }}>
          {success}
        </div>
      )}

      <div className="card" style={{ marginBottom: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
              Current Credential Status
            </div>
            <h3 style={{ fontSize: '18px', fontWeight: 700, marginTop: '4px' }}>
              PMDC: {data?.pmdcNumber || 'Not Provided'}
            </h3>
          </div>
          <span
            className={`badge ${isVerified ? 'badge-green' : isRevokedOrRejected ? 'badge-red' : 'badge-amber'}`}
            style={{ fontSize: '12px', padding: '6px 12px' }}
          >
            {isVerified ? <ShieldCheck size={14} /> : <ShieldAlert size={14} />}
            &nbsp;{status}
          </span>
        </div>

        <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '10px' }}>
          {isVerified
            ? 'Your PMDC registration is verified and active. You have full access to assigned cases, urgent broadcasts, prescriptions, and clinical decisions.'
            : isRevokedOrRejected
              ? 'Your clinical privileges have been paused. Upload renewed credential documents below, confirm your PMDC ID, and submit an appeal for Admin re-verification.'
              : 'Your PMDC credential submission is pending Administrator review. Access unlocks immediately once approved.'}
        </p>

        {noticeReason && (
          <div style={{ marginTop: '12px', padding: '12px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid var(--red)' }}>
            <strong style={{ color: 'var(--red)', fontSize: '12.5px' }}>
              {status === 'REVOKED' ? 'Admin Revocation Notice:' : 'Rejection / Review Note:'}
            </strong>
            <div style={{ fontSize: '13px', marginTop: '4px' }}>{noticeReason}</div>
          </div>
        )}
      </div>

      {!isVerified && (
        <form className="card" onSubmit={handleResubmit} style={{ marginBottom: '16px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '12px' }}>
            {isRevokedOrRejected ? 'Appeal & Submit for Re-Verification' : 'Update PMDC Details in Review'}
          </h3>
          <div className="form-group">
            <label className="form-label">PMDC Registration Number</label>
            <input
              className="form-input"
              value={pmdcNumber}
              onChange={(e) => setPmdcNumber(e.target.value)}
              placeholder="e.g. PMDC-99201-P"
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Practice Bio / Specialty Notes (Optional)</label>
            <input
              className="form-input"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="MBBS, FCPS Internal Medicine..."
            />
          </div>
          <div className="form-group">
            <label className="form-label">Appeal / Renewal Explanation for Admin (Optional)</label>
            <textarea
              className="form-input"
              style={{ height: '84px', resize: 'vertical' }}
              value={appealNote}
              onChange={(e) => setAppealNote(e.target.value)}
              placeholder="Explain what was updated or renewed (e.g. Renewed PMDC license certificate attached)"
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={submitting || !!busyDoc}>
            <ShieldCheck size={16} />
            {submitting ? 'Submitting…' : isRevokedOrRejected ? 'Submit PMDC for Admin Re-Verification' : 'Update & Resubmit'}
          </button>
        </form>
      )}

      <div className="card">
        <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '12px' }}>Supporting Verification Documents</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
          {DOC_TYPES.map((docType) => {
            const check = data?.checks?.[docType.key];
            const docStatus = check?.status || 'NOT_SUBMITTED';
            return (
              <div key={docType.key} style={{ border: '1px solid var(--border)', borderRadius: '8px', padding: '14px', background: 'var(--surface)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <strong style={{ fontSize: '13.5px' }}>{docType.label}</strong>
                  <span className={`badge ${docStatus === 'APPROVED' ? 'badge-green' : docStatus === 'REJECTED' ? 'badge-red' : 'badge-amber'}`}>
                    {docStatus}
                  </span>
                </div>
                {check?.rejectionReason && (
                  <p style={{ fontSize: '12px', color: 'var(--red)', marginBottom: '8px' }}>{check.rejectionReason}</p>
                )}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  {check?.fileUrl && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => void openProtectedDoc(check.fileUrl)}>
                      <FileText size={14} /> View File
                    </button>
                  )}
                  <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Upload size={14} />
                    {busyDoc === docType.key ? 'Uploading…' : check?.fileUrl ? 'Replace File' : 'Upload PDF/Image'}
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                      style={{ display: 'none' }}
                      disabled={!!busyDoc}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void handleUpload(docType.key, file);
                      }}
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
