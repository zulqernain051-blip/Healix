import { useState } from 'react';
import { api } from '../store/auth';

type Hospital = { id: string; name: string };
type Doctor = { id: string; hospitalId?: string | null; emergencyAvailable?: boolean; verificationStatus: string; user: { fullName: string; status: string } };

export function HospitalDoctorRoster({ doctors, hospitals, refresh }: { doctors: Doctor[]; hospitals: Hospital[]; refresh: () => Promise<void> }) {
  const [doctorId, setDoctorId] = useState('');
  const [hospitalId, setHospitalId] = useState('');
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const verified = doctors.filter(doctor => doctor.verificationStatus === 'VERIFIED' && doctor.user.status === 'ACTIVE');

  return <form className="card" onSubmit={async event => {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      await api('PUT', `/care-network/doctors/${doctorId}`, { hospitalId: hospitalId || null, emergencyAvailable: !!hospitalId && available });
      await refresh();
      setNotice('Doctor affiliation saved.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Affiliation could not be saved.'); }
    finally { setBusy(false); }
  }}>
    <h3>Hospital Doctor Roster</h3>
    <label className="form-group">Verified doctor<select className="form-input" required value={doctorId} onChange={event => {
      const doctor = verified.find(item => item.id === event.target.value);
      setDoctorId(event.target.value);
      setHospitalId(doctor?.hospitalId ?? '');
      setAvailable(!!doctor?.emergencyAvailable);
      setNotice('');
    }}><option value="">Select doctor</option>{verified.map(doctor => <option value={doctor.id} key={doctor.id}>{doctor.user.fullName}</option>)}</select></label>
    <label className="form-group">Hospital<select className="form-input" value={hospitalId} disabled={!doctorId || busy} onChange={event => setHospitalId(event.target.value)}>
      <option value="">No affiliation</option>{hospitals.map(hospital => <option value={hospital.id} key={hospital.id}>{hospital.name}</option>)}
    </select></label>
    <label className="form-group"><input type="checkbox" checked={!!hospitalId && available} disabled={!hospitalId || busy} onChange={event => setAvailable(event.target.checked)} /> Available for nurse consultations</label>
    <button className="btn btn-primary" disabled={busy || !doctorId}>Save Doctor Affiliation</button>
    {notice && <p role="status">{notice}</p>}
  </form>;
}
