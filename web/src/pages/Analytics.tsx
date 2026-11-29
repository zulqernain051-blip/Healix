import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, useAuthStore, webRequest } from '../store/auth';
import { DatePickerField } from '../components/DateTimeInput';

type Report = {
  period: { from: string; to: string; timezone: string };
  metrics: { label: string; value: number | null; unit: string }[];
  tables: { title: string; rows: Record<string, string | number | null>[] }[];
  limitations: string[];
};

export default function Analytics() {
  const admin = useAuthStore(state => state.user?.role === 'ADMIN');
  const results = useRef<HTMLElement>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [query, setQuery] = useState({ suffix: '' });
  const [report, setReport] = useState<Report>();
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [filterError, setFilterError] = useState('');
  const [error, setError] = useState('');
  const [staffError, setStaffError] = useState('');
  const [staffRole, setStaffRole] = useState('NURSE');
  const [staffPage, setStaffPage] = useState(1);
  const [staffId, setStaffId] = useState('');
  const [staff, setStaff] = useState<{ total: number; users: { id: string; fullName: string }[] }>();
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (!admin) return;
    let active = true;
    setStaff(undefined);
    setStaffError('');
    void api('GET', '/admin/users?role=' + staffRole + '&page=' + staffPage + '&limit=20')
      .then(data => { if (active) setStaff(data); })
      .catch(err => { if (active) setStaffError(err.message); });
    return () => { active = false; };
  }, [admin, staffRole, staffPage]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setReport(undefined);
    void api('GET', '/analytics/overview' + query.suffix)
      .then(data => { if (active) setReport(data); })
      .catch(err => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [query]);

  const apply = (event: FormEvent) => {
    event.preventDefault();
    const end = to || today;
    if (end > today || (from && (from > end || Date.parse(end) - Date.parse(from) > 365 * 86400000))) {
      setFilterError('Choose dates in order, ending today or earlier, with a range of up to 366 days.');
      return;
    }
    setFilterError('');
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (admin && staffId) params.set('staffUserId', staffId);
    const suffix = params.toString();
    setQuery({ suffix: suffix ? '?' + suffix : '' });
    results.current?.focus();
  };

  const download = async () => {
    setExporting(true);
    setError('');
    try {
      const response = await webRequest('/analytics/report.csv' + query.suffix);
      if (!response.ok) throw new Error('Could not export this report.');
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Healix_Report.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="page">
      <header className="page-header">
        <h2 className="page-title">Analytics &amp; Reports</h2>
        <p className="page-subtitle">Choose a reporting period. Dates and daily totals use UTC.</p>
      </header>
      <form className="card" onSubmit={apply}>
        {admin && <>
          <h3>Staff performance monitoring</h3>
          <div className="form-grid-2">
            <label className="form-group">Staff role<select className="form-input" value={staffRole} onChange={e => { setStaffRole(e.target.value); setStaffPage(1); setStaffId(''); }}>
              <option value="NURSE">Nurses</option><option value="DOCTOR">Doctors</option>
            </select></label>
            <label className="form-group">Staff member<select className="form-input" value={staffId} onChange={e => setStaffId(e.target.value)}>
              <option value="">Platform-wide report</option>
              {staff?.users.map(user => <option key={user.id} value={user.id}>{user.fullName}</option>)}
            </select></label>
          </div>
          {staffError && <p role="alert">{staffError}</p>}
          <div className="toolbar">
            <button type="button" className="btn btn-ghost" disabled={staffPage <= 1} onClick={() => { setStaffPage(staffPage - 1); setStaffId(''); }}>Previous staff</button>
            <span>Page {staffPage}</span>
            <button type="button" className="btn btn-ghost" disabled={!staff || staffPage * 20 >= staff.total} onClick={() => { setStaffPage(staffPage + 1); setStaffId(''); }}>Next staff</button>
          </div>
        </>}
        <div className="form-grid-2">
          <label className="form-group">From date<DatePickerField value={from} max={to || today} onChange={e => setFrom(e.target.value)} /></label>
          <label className="form-group">To date<DatePickerField value={to} min={from || undefined} max={today} onChange={e => setTo(e.target.value)} /></label>
        </div>
        {filterError && <p role="alert">{filterError}</p>}
        <div className="toolbar">
          <button className="btn btn-primary" disabled={loading}>Apply period</button>
          <button type="button" className="btn btn-ghost" disabled={!report || loading || exporting} onClick={() => void download()}>{exporting ? 'Exporting…' : 'Export CSV'}</button>
        </div>
      </form>
      <section className="card" ref={results} tabIndex={-1}>
        <h3>Report results</h3>
        {loading && <p role="status">Loading report…</p>}
        {error && <p role="alert">{error} {!report && <button type="button" className="btn btn-ghost" onClick={() => setQuery({ ...query })}>Retry report</button>}</p>}
        {report && <p>{report.period.from} – {report.period.to} · {report.period.timezone}</p>}
      </section>
      {report && <>
        <div className="stats-grid">{report.metrics.map(metric => (
          <div className="stat-card" key={metric.label}><div className="stat-value">{metric.value ?? 'No data'}</div><div className="stat-label">{metric.label} {metric.unit}</div></div>
        ))}</div>
        {report.tables.map(table => (
          <section className="card" key={table.title}>
            <h3>{table.title}</h3>
            {table.rows.length ? <div className="table-container"><table className="data-table">
              <thead><tr>{Object.keys(table.rows[0]).map(column => <th key={column}>{column}</th>)}</tr></thead>
              <tbody>{table.rows.slice(0, 200).map((row, index) => (
                <tr key={index}>{Object.entries(row).map(([key, value]) => <td key={key}>{value ?? 'No data'}</td>)}</tr>
              ))}</tbody>
            </table></div> : <p>No recorded data for this period.</p>}
            {table.rows.length > 200 && <p>Showing 200 of {table.rows.length} records. Export CSV for all rows.</p>}
          </section>
        ))}
        {report.limitations.map(note => <p key={note}>{note}</p>)}
      </>}
    </div>
  );
}
