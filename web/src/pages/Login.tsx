import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Clock,
  Award,
  Sun,
  Moon,
  Eye,
  EyeOff,
  Mail,
  Lock,
  KeyRound,
  User,
  Phone,
  CreditCard,
} from 'lucide-react';
import { useAuthStore, api, type PortalRole } from '../store/auth';
import GoogleSignInButton from '../components/GoogleSignInButton';

type WebAuthMode = 'LOGIN' | 'INVITED' | 'VERIFY_EMAIL' | 'FORGOT' | 'RESET';

export default function Login() {
  const location = useLocation();
  const [authMode, setAuthMode] = useState<WebAuthMode>('LOGIN');
  const [portalRole, setPortalRole] = useState<PortalRole>('ADMIN');
  const [emailEditing, setEmailEditing] = useState(false);
  const [passwordEditing, setPasswordEditing] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showInvitePassword, setShowInvitePassword] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [code, setCode] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [invite, setInvite] = useState({
    invitationToken: '',
    fullName: '',
    email: '',
    phone: '',
    cnic: '',
    professionalId: '',
    password: '',
  });
  const [darkTheme, setDarkTheme] = useState(
    () => localStorage.getItem('healix_web_theme') === 'dark'
  );
  const [statusMessage, setStatusMessage] = useState(location.state?.message || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, loginWithGoogle, verifyMfa, token, user } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.dataset.theme = darkTheme ? 'dark' : 'light';
    localStorage.setItem('healix_web_theme', darkTheme ? 'dark' : 'light');
  }, [darkTheme]);

  useEffect(() => {
    if (token && user) {
      if (user.role === 'ADMIN') navigate('/admin');
      else if (user.role === 'DOCTOR') navigate('/doctor');
    }
  }, [token, user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMessage('');
    setLoading(true);
    try {
      if (mfaRequired) await verifyMfa(email.trim(), code.trim(), portalRole);
      else {
        const challenge = await login(email.trim(), password, portalRole);
        setMfaRequired(challenge);
        if (challenge) {
          setPassword('');
          setStatusMessage('Enter the six-digit code sent to your registered email.');
        }
      }
    } catch (err: any) {
      if (err.message?.includes('verify your OTP code')) {
        setEmailCode('');
        setPassword('');
        setAuthMode('VERIFY_EMAIL');
        setStatusMessage('Verify your email before signing in. You can request a new code below.');
      } else {
        setError(err.message || 'Login failed. Please check credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleInvitedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMessage('');
    setLoading(true);
    try {
      const res: any = await api('POST', '/auth/register-invited', {
        invitationToken: invite.invitationToken.trim(),
        fullName: invite.fullName.trim(),
        email: invite.email.trim(),
        phone: invite.phone.trim(),
        cnic: invite.cnic.trim(),
        professionalId: invite.professionalId.trim() || undefined,
        password: invite.password,
      });
      setEmail(invite.email.trim());
      setPassword('');
      setInvite(previous => ({ ...previous, password: '', invitationToken: '' }));
      setEmailCode('');
      if (res.emailVerificationRequired) {
        setAuthMode('VERIFY_EMAIL');
        setStatusMessage(res.verificationEmailSent ? 'Check your inbox for a six-digit code.' : 'Your account was created. Request a code below to verify your email.');
      } else {
        setAuthMode('LOGIN');
        setStatusMessage('Account created. Sign in with your new email and password.');
      }
    } catch (err: any) {
      setError(err.message || 'Invitation activation failed.');
    } finally {
      setLoading(false);
    }
  };

  const verifyEmail = async (sendCode: boolean) => {
    setError('');
    setStatusMessage('');
    setLoading(true);
    try {
      if (sendCode) {
        await api('POST', '/auth/resend-otp', { emailOrPhone: email.trim() });
        setStatusMessage('Check your inbox for a new verification code.');
      } else {
        await api('POST', '/auth/verify-otp', { emailOrPhone: email.trim(), code: emailCode });
        setEmailCode('');
        setAuthMode('LOGIN');
        setStatusMessage('Email verified. Sign in to continue.');
      }
    } catch (err: any) {
      setError(err.message || 'Could not verify your email.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMessage('');
    setLoading(true);
    try {
      await api('POST', '/auth/forgot-password', { emailOrPhone: email.trim() });
      setStatusMessage('A 6-digit password reset code has been sent to your registered contact.');
      setAuthMode('RESET');
    } catch (err: any) {
      setError(err.message || 'Could not initiate password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMessage('');
    setLoading(true);
    try {
      await api('POST', '/auth/reset-password', {
        emailOrPhone: email.trim(),
        code: resetCode.trim(),
        password: newPassword,
      });
      setStatusMessage('Password updated successfully. Sign in with your new password.');
      setResetCode('');
      setNewPassword('');
      setPassword('');
      setAuthMode('LOGIN');
    } catch (err: any) {
      setError(err.message || 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-split">
        <section className="login-brand-pane">
          <div>
            <div className="login-brand-top">
              <div className="login-logo-icon">H</div>
              <div>
                <div style={{ fontSize: '18px', fontWeight: 800 }}>Healix Operations</div>
                <div style={{ fontSize: '11px', color: '#7DD3FC', textTransform: 'uppercase', letterSpacing: '0.8px' }}>
                  Clinical Command Portal
                </div>
              </div>
            </div>

            <h2 className="login-brand-headline">
              Clinical precision for home healthcare &amp; emergency triage.
            </h2>
            <p className="login-brand-copy">
              Unified governance workspace for Medical Consultants (PMDC) and System Administrators overseeing SLA broadcasts, ambulance fleet dispatch, credential verification, and compliance auditing.
            </p>
          </div>

          <div className="login-trust-list">
            <div className="login-trust-item">
              <ShieldCheck size={18} color="#29A9F5" />
              <span>Administrative Audit Trail</span>
            </div>
            <div className="login-trust-item">
              <Clock size={18} color="#10B981" />
              <span>Real-Time 5m / 15m Clinical SLA Escalation</span>
            </div>
            <div className="login-trust-item">
              <Award size={18} color="#7DD3FC" />
              <span>Verified PMDC &amp; PNC Credential Registry</span>
            </div>
          </div>
        </section>

        <section className="login-form-pane">
          <div className="login-pane-topbar">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setDarkTheme((prev) => !prev)}
            >
              {darkTheme ? <Sun size={15} /> : <Moon size={15} />}
              <span>{darkTheme ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
          </div>

          <div className="login-card">
            <div className="login-logo">
              <h1 className="login-title">
                {authMode === 'LOGIN'
                  ? 'Sign in to Healix'
                  : authMode === 'INVITED'
                  ? 'Activate Portal Invitation'
                  : authMode === 'VERIFY_EMAIL'
                  ? 'Verify your email'
                  : authMode === 'FORGOT'
                  ? 'Recover Password'
                  : 'Set New Password'}
              </h1>
              <p className="login-subtitle">
                {authMode === 'LOGIN'
                  ? 'Authorized Administrator and Doctor Portal accounts'
                  : authMode === 'INVITED'
                  ? 'Complete sign up using the invitation from your administrator'
                  : authMode === 'VERIFY_EMAIL'
                  ? 'Enter the code sent to the email address on your account'
                  : authMode === 'FORGOT'
                  ? 'Enter your email address to receive a 6-digit recovery code'
                  : 'Enter the 6-digit OTP code and choose your new password'}
              </p>
            </div>

            {(authMode === 'LOGIN' || authMode === 'INVITED') && (
              <div className="role-tabs" style={{ marginBottom: '14px' }}>
                <button
                  type="button"
                  className={`role-tab ${authMode === 'LOGIN' ? 'active' : ''}`}
                  onClick={() => { setAuthMode('LOGIN'); setMfaRequired(false); setCode(''); setPassword(''); setError(''); setStatusMessage(''); }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className={`role-tab ${authMode === 'INVITED' ? 'active' : ''}`}
                  onClick={() => { setAuthMode('INVITED'); setMfaRequired(false); setCode(''); setPassword(''); setError(''); setStatusMessage(''); }}
                >
                  Accept Invitation (Sign Up)
                </button>
              </div>
            )}

            {statusMessage ? (
              <div className="login-success" role="status">{statusMessage}</div>
            ) : null}
            {error ? <div className="login-error" role="alert">{error}</div> : null}

            {authMode === 'LOGIN' && (
              <>
                <div className="role-tabs" role="group" aria-label="Sign-in portal">
                  {(['ADMIN', 'DOCTOR'] as const).map(role => (
                    <button key={role} type="button" aria-pressed={portalRole === role} disabled={loading || mfaRequired}
                      className={`role-tab ${portalRole === role ? 'active' : ''}`}
                      onClick={() => {
                        if (portalRole === role) return;
                        setPortalRole(role);
                        setEmail('');
                        setPassword('');
                        setEmailEditing(false);
                        setPasswordEditing(false);
                        setError('');
                        setStatusMessage('');
                      }}>
                      {role === 'ADMIN' ? 'Administrator' : 'Doctor'}
                    </button>
                  ))}
                </div>
                <form key={portalRole} onSubmit={handleSubmit} autoComplete="off">
                  <div className="form-group">
                    <label className="form-label" htmlFor="portal-email">Email Address</label>
                    <div className="input-icon-left">
                      <span className="input-leading-icon"><Mail size={16} /></span>
                      <input
                        type="email"
                        className="form-input"
                        id="portal-email"
                        placeholder="Enter your email address"
                        autoComplete="off"
                        readOnly={mfaRequired || !emailEditing}
                        onFocus={() => setEmailEditing(true)}
                        onPointerDown={() => setEmailEditing(true)}
                        value={email}
                        onChange={(e) => { if (emailEditing && !mfaRequired) setEmail(e.target.value); }}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <label className="form-label" htmlFor="portal-password" style={{ marginBottom: 0 }}>
                        {mfaRequired ? 'Email verification code' : 'Password'}
                      </label>
                      {!mfaRequired && (
                        <button
                          type="button"
                          className="login-forgot-link"
                          onClick={() => { setAuthMode('FORGOT'); setError(''); setStatusMessage(''); }}
                        >
                          Forgot Password?
                        </button>
                      )}
                    </div>
                    <div className="password-input-wrap input-icon-left">
                      <span className="input-leading-icon">
                        {mfaRequired ? <KeyRound size={16} /> : <Lock size={16} />}
                      </span>
                      <input
                        id="portal-password"
                        type={mfaRequired ? 'text' : showPassword ? 'text' : 'password'}
                        className="form-input"
                        placeholder={mfaRequired ? 'Six-digit code' : '••••••••'}
                        inputMode={mfaRequired ? 'numeric' : undefined}
                        pattern={mfaRequired ? '[0-9]{6}' : undefined}
                        value={mfaRequired ? code : password}
                        readOnly={!mfaRequired && !passwordEditing}
                        onFocus={() => setPasswordEditing(true)}
                        onPointerDown={() => setPasswordEditing(true)}
                        onChange={(e) => {
                          if (mfaRequired) setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                          else if (passwordEditing) setPassword(e.target.value);
                        }}
                        autoComplete={mfaRequired ? 'one-time-code' : 'new-password'}
                        required
                      />
                      {!mfaRequired && (
                        <button
                          type="button"
                          className="password-eye-btn"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      )}
                    </div>
                  </div>

                  <button type="submit" className="btn-login" disabled={loading || (mfaRequired && code.length !== 6)}>
                    {loading ? 'Verifying…' : mfaRequired ? 'Verify and sign in' : portalRole === 'ADMIN' ? 'Sign in as Administrator' : 'Sign in as Doctor'}
                  </button>
                </form>

                {!mfaRequired && <GoogleSignInButton
                  disabled={loading}
                  onError={setError}
                  onCredential={async (credential) => {
                    setError('');
                    setLoading(true);
                    try {
                      const result = await loginWithGoogle(credential, portalRole);
                      if (result.mfaRequired) {
                        setEmail(result.email || '');
                        setMfaRequired(true);
                        setPassword('');
                        setStatusMessage('Enter the six-digit code sent to your registered email.');
                      }
                    } catch (err: any) {
                      setError(err.message || 'Google sign-in failed');
                    } finally {
                      setLoading(false);
                    }
                  }}
                />}

                {mfaRequired && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ width: '100%', marginTop: '10px' }}
                    onClick={() => { setMfaRequired(false); setCode(''); setError(''); setStatusMessage(''); }}
                  >
                    Back to sign in
                  </button>
                )}
              </>
            )}

            {authMode === 'VERIFY_EMAIL' && (
              <form onSubmit={event => { event.preventDefault(); void verifyEmail(false); }}>
                <label className="form-label" htmlFor="verification-email">Email address</label>
                <input id="verification-email" className="form-input" type="email" required
                  value={email} onChange={event => { setEmail(event.target.value); setEmailCode(''); }} />
                <label className="form-label" htmlFor="verification-code">Six-digit code</label>
                <input id="verification-code" className="form-input" inputMode="numeric" autoComplete="one-time-code"
                  required pattern="[0-9]{6}" value={emailCode}
                  onChange={event => setEmailCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
                <button className="btn-login" disabled={loading || emailCode.length !== 6}>Verify email</button>
                <button type="button" className="btn btn-ghost" disabled={loading || !email.trim()}
                  onClick={() => void verifyEmail(true)}>Request a new code</button>
                <button type="button" className="btn btn-ghost" disabled={loading}
                  onClick={() => { setError(''); setStatusMessage(''); setAuthMode('LOGIN'); }}>Back to sign in</button>
              </form>
            )}

            {authMode === 'INVITED' && (
              <form onSubmit={handleInvitedSubmit}>
                <div className="form-group">
                  <label className="form-label" htmlFor="invite-token">Invitation Token</label>
                  <div className="input-icon-left">
                    <span className="input-leading-icon"><KeyRound size={16} /></span>
                    <input
                      type="text"
                      className="form-input"
                      id="invite-token"
                      placeholder="Paste your 7-day token"
                      value={invite.invitationToken}
                      onChange={(e) => setInvite({ ...invite, invitationToken: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="invite-name">Full Name</label>
                    <div className="input-icon-left">
                      <span className="input-leading-icon"><User size={16} /></span>
                      <input
                        type="text"
                        className="form-input"
                        id="invite-name"
                        placeholder="Enter your full name"
                        value={invite.fullName}
                        onChange={(e) => setInvite({ ...invite, fullName: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="invite-phone">Phone Number</label>
                    <div className="input-icon-left">
                      <span className="input-leading-icon"><Phone size={16} /></span>
                      <input
                        type="text"
                        className="form-input"
                        id="invite-phone"
                        placeholder="03001234567"
                        value={invite.phone}
                        onChange={(e) => setInvite({ ...invite, phone: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="invite-email">Invited Email</label>
                  <div className="input-icon-left">
                    <span className="input-leading-icon"><Mail size={16} /></span>
                    <input
                      type="email"
                      className="form-input"
                      id="invite-email"
                      placeholder="Enter your invited email"
                      value={invite.email}
                      onChange={(e) => setInvite({ ...invite, email: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="invite-cnic">CNIC</label>
                    <div className="input-icon-left">
                      <span className="input-leading-icon"><CreditCard size={16} /></span>
                      <input
                        type="text"
                        className="form-input"
                        id="invite-cnic"
                        placeholder="37405-1234567-1"
                        value={invite.cnic}
                        onChange={(e) => setInvite({ ...invite, cnic: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="invite-credential">PMDC / Cert ID</label>
                    <div className="input-icon-left">
                      <span className="input-leading-icon"><Award size={16} /></span>
                      <input
                        type="text"
                        className="form-input"
                        id="invite-credential"
                        placeholder="PMDC-12345"
                        value={invite.professionalId}
                        onChange={(e) => setInvite({ ...invite, professionalId: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="invite-password">New Password</label>
                  <div className="password-input-wrap input-icon-left">
                    <span className="input-leading-icon"><Lock size={16} /></span>
                    <input
                      id="invite-password"
                      autoComplete="new-password"
                      type={showInvitePassword ? 'text' : 'password'}
                      className="form-input"
                      placeholder="Min 8 chars, 1 number & 1 symbol"
                      value={invite.password}
                      onChange={(e) => setInvite({ ...invite, password: e.target.value })}
                      required
                    />
                    <button
                      type="button"
                      className="password-eye-btn"
                      onClick={() => setShowInvitePassword((prev) => !prev)}
                      aria-label={showInvitePassword ? 'Hide password' : 'Show password'}
                    >
                      {showInvitePassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <button type="submit" className="btn-login" disabled={loading}>
                  {loading ? 'Activating Account...' : 'Activate & Create Account'}
                </button>
              </form>
            )}

            {authMode === 'FORGOT' && (
              <form onSubmit={handleForgotSubmit}>
                <div className="form-group">
                  <label className="form-label">Registered Email or Phone</label>
                  <div className="input-icon-left">
                    <span className="input-leading-icon"><Mail size={16} /></span>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="admin@healix.pk or 03001234567"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <button type="submit" className="btn-login" disabled={loading || !email.trim()}>
                  {loading ? 'Sending OTP...' : 'Send 6-Digit Reset Code'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ width: '100%', marginTop: '10px' }}
                  onClick={() => { setAuthMode('LOGIN'); setError(''); }}
                >
                  ‹ Back to Sign In
                </button>
              </form>
            )}

            {authMode === 'RESET' && (
              <form onSubmit={handleResetSubmit}>
                <div className="form-group">
                  <label className="form-label">6-Digit OTP Code</label>
                  <div className="input-icon-left">
                    <span className="input-leading-icon"><KeyRound size={16} /></span>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="123456"
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      required
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">New Password</label>
                  <div className="password-input-wrap input-icon-left">
                    <span className="input-leading-icon"><Lock size={16} /></span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="form-input"
                      placeholder="Min 8 chars, 1 number & 1 symbol"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="password-eye-btn"
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <button type="submit" className="btn-login" disabled={loading || resetCode.length !== 6 || newPassword.length < 8}>
                  {loading ? 'Saving...' : 'Confirm & Save Password'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ width: '100%', marginTop: '10px' }}
                  onClick={() => { setAuthMode('LOGIN'); setError(''); }}
                >
                  ‹ Back to Sign In
                </button>
              </form>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
