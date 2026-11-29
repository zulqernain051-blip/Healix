import { useEffect, useState, type FormEvent } from 'react';
import { api, useAuthStore } from '../store/auth';
import { useNavigate } from 'react-router-dom';
export default function AccountSecurity() {
 const logout = useAuthStore(state => state.logout);
 const navigate = useNavigate();
 const [enabled,setEnabled] = useState(false), [loaded,setLoaded] = useState(false), [requested,setRequested] = useState(false), [code,setCode] = useState(''), [error,setError] = useState(''), [busy,setBusy] = useState(false);
 const [profile, setProfile] = useState<{ fullName: string; email: string; phone: string }>();
 const [oldPassword, setOldPassword] = useState('');
 const [newPassword, setNewPassword] = useState('');
 const [savingPassword, setSavingPassword] = useState(false);
 const [passwordFeedback, setPasswordFeedback] = useState<{ error: boolean; message: string }>();
 const load = async () => { const me = await api('GET','/auth/me'); setProfile(me); setEnabled(!!me.mfaEnabled); setLoaded(true); };
 useEffect(() => { load().catch(e => setError(e.message)); }, []);
 const run = async (confirm:boolean) => { setBusy(true); setError(''); try { await api('POST', confirm ? enabled ? '/auth/mfa/disable' : '/auth/mfa/verify-enable' : enabled ? '/auth/mfa/request-disable' : '/auth/mfa/enable', confirm ? {code} : {}); if (confirm) { setRequested(false); setCode(''); await load(); } else setRequested(true); } catch(e:any) { setError(e.message); } finally { setBusy(false); } };
 const changePassword = async (event: FormEvent) => {
   event.preventDefault();
   setSavingPassword(true);
   setPasswordFeedback(undefined);
   try {
     await api('POST', '/auth/change-password', { oldPassword, newPassword });
     setOldPassword('');
     setNewPassword('');
     logout();
     navigate('/login', { replace: true, state: { message: 'Password updated. Sign in with your new password.' } });
   } catch (error: any) {
     setPasswordFeedback({ error: true, message: error.message });
   } finally {
     setSavingPassword(false);
   }
 };

 return (
   <div className="page">
     <div className="page-header"><h2 className="page-title">Account Security</h2></div>
     {error && <p role="alert">{error} {!loaded && <button className="btn btn-ghost" onClick={() => { setError(''); void load().catch(e => setError(e.message)); }}>Retry</button>}</p>}
     {profile && <section className="card"><h3>My profile</h3><p>{profile.fullName}</p><p>{profile.email}</p><p>{profile.phone}</p></section>}
     <section className="card">
       <h3>Email two-step verification</h3>
       <p>{loaded ? enabled ? 'Enabled' : 'Disabled' : 'Loading…'}. When enabled, sign-in requires your password and an email code.</p>
       <button className="btn btn-primary" disabled={!loaded || busy} onClick={() => void run(false)}>
         {requested ? 'Resend code' : enabled ? 'Request disable code' : 'Request enable code'}
       </button>
       {requested && <form onSubmit={event => { event.preventDefault(); void run(true); }}>
         <label className="form-group">Email code<input className="form-input" inputMode="numeric" autoComplete="one-time-code" value={code}
           onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
         <button className="btn btn-primary" disabled={busy || code.length !== 6}>Confirm {enabled ? 'disable' : 'enable'}</button>
       </form>}
     </section>
     <section className="card">
       <h3>Change password</h3>
       <form onSubmit={changePassword}>
         <label className="form-group">Current password<input className="form-input" required type="password" autoComplete="current-password" value={oldPassword} onChange={event => setOldPassword(event.target.value)} /></label>
         <label className="form-group">New password<input className="form-input" required minLength={8} type="password" autoComplete="new-password" value={newPassword} onChange={event => setNewPassword(event.target.value)} /></label>
         <p>Use at least eight characters, including a number and a special character.</p>
         {passwordFeedback && <p role={passwordFeedback.error ? 'alert' : 'status'}>{passwordFeedback.message}</p>}
         <button className="btn btn-primary" disabled={savingPassword}>Save password</button>
       </form>
     </section>
   </div>
 );
}
