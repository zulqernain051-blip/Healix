import { create } from 'zustand';

const BASE = '/api/v1';
const sessionKeys = ['healix_web_token', 'healix_web_refresh', 'healix_web_user'];
for (const key of sessionKeys) localStorage.removeItem(key);
let refreshing: { token: string; promise: Promise<boolean> } | undefined;
export type PortalRole = 'ADMIN' | 'DOCTOR';
async function request(path: string, options: RequestInit = {}) {
  try { return await fetch(BASE + path, options); }
  catch { throw new Error('Could not reach the Healix service. Check the connection and try again.'); }
}

interface AuthState {
  token: string | null;
  user: any | null;
  login: (email: string, password: string, portalRole: PortalRole) => Promise<boolean>;
  loginWithGoogle: (credential: string, portalRole: PortalRole) => Promise<{ mfaRequired: boolean; email?: string }>;
  verifyMfa: (email: string, code: string, portalRole: PortalRole) => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: sessionStorage.getItem('healix_web_token'),
  user: (() => { try { return JSON.parse(sessionStorage.getItem('healix_web_user') || 'null'); } catch { return null; } })(),

  login: async (email, password, portalRole) => {
    const res = await request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailOrPhone: email.trim(), password, portalRole }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message || 'Login failed');

    if (data.data.mfaRequired) return true;
    const { tokens, user } = data.data;
    if (user.role !== portalRole) throw new Error('Choose the portal that matches your account.');
    const accessToken = tokens.accessToken;
    sessionStorage.setItem('healix_web_refresh', tokens.refreshToken);
    sessionStorage.setItem('healix_web_token', accessToken);
    sessionStorage.setItem('healix_web_user', JSON.stringify(user));
    set({ token: accessToken, user });
    return false;
  },
  loginWithGoogle: async (credential, portalRole) => {
    const res = await request('/auth/google', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ credential, portalRole }) });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || 'Google sign-in failed');
    if (data.data.mfaRequired) return { mfaRequired: true, email: data.data.email };
    const { tokens, user } = data.data;
    if (user.role !== portalRole) throw new Error('Choose the portal that matches your account.');
    sessionStorage.setItem('healix_web_refresh', tokens.refreshToken);
    sessionStorage.setItem('healix_web_token', tokens.accessToken);
    sessionStorage.setItem('healix_web_user', JSON.stringify(user));
    set({ token: tokens.accessToken, user });
    return { mfaRequired: false };
  },
  verifyMfa: async (email, code, portalRole) => {
    const res = await request('/auth/verify-mfa-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ emailOrPhone: email.trim(), code: code.trim(), portalRole }) });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || 'Verification failed');
    const { tokens, user } = data.data;
    if (user.role !== portalRole) throw new Error('Choose the portal that matches your account.');
    sessionStorage.setItem('healix_web_token', tokens.accessToken);
    sessionStorage.setItem('healix_web_user', JSON.stringify(user));
    sessionStorage.setItem('healix_web_refresh', tokens.refreshToken);
    set({ token: tokens.accessToken, user });
  },

  logout: () => {
    const refreshToken = sessionStorage.getItem('healix_web_refresh');
    for (const key of sessionKeys) sessionStorage.removeItem(key);
    if (refreshToken) void fetch(`${BASE}/auth/logout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken }) }).catch(() => {});
    set({ token: null, user: null });
  },
}));

async function refreshSession(refreshToken: string) {
  const response = await request('/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (response.status >= 500) throw new Error('Could not reconnect to Healix. Try again.');
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success || !payload.data?.accessToken || !payload.data?.refreshToken ||
      sessionStorage.getItem('healix_web_refresh') !== refreshToken) return false;
  sessionStorage.setItem('healix_web_token', payload.data.accessToken);
  sessionStorage.setItem('healix_web_refresh', payload.data.refreshToken);
  useAuthStore.setState({ token: payload.data.accessToken });
  return true;
}

export const webRequest = async (path: string, options: RequestInit = {}, retried = false): Promise<Response> => {
  const token = useAuthStore.getState().token;
  const userId = useAuthStore.getState().user?.id;
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', 'Bearer ' + token);
  const response = await request(path, { ...options, headers });
  if (token && userId !== useAuthStore.getState().user?.id) throw new Error('Your session changed. Try again.');
  if (response.status !== 401 || !token) return response;

  if (!retried) {
    if (useAuthStore.getState().token && useAuthStore.getState().token !== token) {
      return webRequest(path, options, true);
    }
    const refreshToken = sessionStorage.getItem('healix_web_refresh');
    if (refreshToken) {
      if (refreshing?.token !== refreshToken) {
        const promise = refreshSession(refreshToken).finally(() => {
          if (refreshing?.token === refreshToken) refreshing = undefined;
        });
        refreshing = { token: refreshToken, promise };
      }
      if (await refreshing.promise) return webRequest(path, options, true);
    }
  }
  if (useAuthStore.getState().token === token) useAuthStore.getState().logout();
  throw new Error('Your session expired. Please sign in again.');
};

export const api = async (method: string, path: string, body?: any): Promise<any> => {
  const res = await webRequest(path, {
    method,
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const data = await res.json().catch(() => { throw new Error('The server returned an unreadable response'); });
  if (!res.ok || !data.success) throw new Error(data.message || 'Request failed');
  return data.data;
};
