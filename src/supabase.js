const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const SESSION_KEY = 'wordly-supabase-session-v1';
const VERIFIER_KEY = 'wordly-auth-verifier-v1';

export const isSupabaseConfigured = Boolean(supabaseUrl && publishableKey);

function requireConfig() {
  if (!isSupabaseConfigured) throw new Error('尚未設定 Supabase URL 與 Publishable key。');
}

async function parseResponse(response) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.msg || body.message || body.error_description || body.error || `Supabase 請求失敗（${response.status}）`);
  return body;
}

async function authRequest(path, body, query = '') {
  requireConfig();
  const response = await fetch(`${supabaseUrl}/auth/v1/${path}${query}`, {
    method: 'POST',
    headers: { apikey: publishableKey, Authorization: `Bearer ${publishableKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return parseResponse(response);
}

function base64Url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function requestMagicLink(email) {
  requireConfig();
  const verifierBytes = crypto.getRandomValues(new Uint8Array(32));
  const verifier = base64Url(verifierBytes);
  const challenge = base64Url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  localStorage.setItem(VERIFIER_KEY, verifier);
  const redirect = new URL(`${location.origin}${location.pathname}`);
  const params = new URLSearchParams({ redirect_to: redirect.toString() });
  await authRequest('otp', {
    email,
    create_user: true,
    code_challenge: challenge,
    code_challenge_method: 's256'
  }, `?${params.toString()}`);
}

function saveSession(session) {
  const normalized = { ...session, expires_at: session.expires_at || Math.floor(Date.now() / 1000) + (session.expires_in || 3600) };
  localStorage.setItem(SESSION_KEY, JSON.stringify(normalized));
  return normalized;
}

export async function completeMagicLinkCallback() {
  requireConfig();
  const params = new URLSearchParams(location.search);
  const code = params.get('code');
  if (params.has('error')) throw new Error(params.get('error_description') || params.get('error'));
  if (!code) return getSession();
  const verifier = localStorage.getItem(VERIFIER_KEY);
  if (!verifier) throw new Error('登入連結已失效，請回到網站重新寄送登入信。');
  const session = await authRequest('token?grant_type=pkce', { auth_code: code, code_verifier: verifier });
  localStorage.removeItem(VERIFIER_KEY);
  history.replaceState({}, document.title, `${location.pathname}${location.hash}`);
  return saveSession(session);
}

export async function getSession() {
  const saved = localStorage.getItem(SESSION_KEY);
  if (!saved) return null;
  let session;
  try { session = JSON.parse(saved); } catch { localStorage.removeItem(SESSION_KEY); return null; }
  if (session.expires_at > Math.floor(Date.now() / 1000) + 60) return session;
  try {
    const refreshed = await authRequest('token?grant_type=refresh_token', { refresh_token: session.refresh_token });
    return saveSession(refreshed);
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export async function signOut(session) {
  if (session?.access_token && isSupabaseConfigured) {
    await fetch(`${supabaseUrl}/auth/v1/logout`, {
      method: 'POST', headers: { apikey: publishableKey, Authorization: `Bearer ${session.access_token}` }
    }).catch(() => {});
  }
  localStorage.removeItem(SESSION_KEY);
}

async function dataRequest(session, method, body) {
  requireConfig();
  const activeSession = await getSession() || session;
  const response = await fetch(`${supabaseUrl}/rest/v1/wordly_sync_data${method === 'GET' ? '?select=data,updated_at&limit=1' : '?on_conflict=user_id'}`, {
    method,
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${activeSession.access_token}`,
      ...(body ? { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=representation' } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  return parseResponse(response);
}

export async function fetchUserData(session) {
  const rows = await dataRequest(session, 'GET');
  return rows[0] || null;
}

export async function saveUserData(session, data) {
  const rows = await dataRequest(session, 'POST', [{ user_id: session.user.id, data, updated_at: new Date().toISOString() }]);
  return rows[0] || null;
}
