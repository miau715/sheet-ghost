// OAuth 2 authorization code flow with PKCE against a user-chosen Mastodon server.

const SCOPES = 'read write follow';
const APP_NAME = 'Sheet Ghost';
const APPS_KEY = 'sg.apps';
const PENDING_KEY = 'sg.pendingLogin';
const SESSION_KEY = 'sg.session';

function base64Url(bytes) {
  let str = '';
  for (const b of bytes) str += String.fromCharCode(b);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function randomString(byteLength = 32) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

export async function pkceChallenge(verifier) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/**
 * Turn what the user typed ("mastodon.social", "https://x.y/", "@me@x.y") into an origin.
 * Only https, so the token never travels in the clear; plain http only for this computer.
 */
export function normalizeServer(input) {
  let s = (input || '').trim();
  if (!s) return null;
  if (s.includes('@') && !s.includes('/')) s = s.split('@').filter(Boolean).pop();
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  try {
    const url = new URL(s);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && LOCAL_HOSTS.includes(url.hostname))) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function redirectUri() {
  return `${location.origin}${location.pathname}`;
}

function readJson(storage, key, fallback) {
  try {
    const v = storage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

async function registerApp(origin) {
  const apps = readJson(localStorage, APPS_KEY, {});
  const key = `${origin}|${redirectUri()}`;
  if (apps[key]) return apps[key];
  const res = await fetch(`${origin}/api/v1/apps`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: APP_NAME,
      redirect_uris: redirectUri(),
      scopes: SCOPES,
      website: redirectUri(),
    }),
  });
  if (!res.ok) throw new Error(`App registration failed (${res.status})`);
  const app = await res.json();
  apps[key] = { client_id: app.client_id, client_secret: app.client_secret };
  localStorage.setItem(APPS_KEY, JSON.stringify(apps));
  return apps[key];
}

/** Step 1: register (or reuse) the app and send the browser to the server's authorize page. */
export async function beginLogin(serverInput) {
  const origin = normalizeServer(serverInput);
  if (!origin) throw new Error('invalid-server');
  const app = await registerApp(origin);
  const verifier = randomString(48);
  const state = randomString(16);
  const challenge = await pkceChallenge(verifier);
  // The page to come back to: the server's sign-in page returns to this app's address only.
  const returnTo = location.hash && location.hash !== '#/' ? location.hash : null;
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({ origin, verifier, state, returnTo }));
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: app.client_id,
    redirect_uri: redirectUri(),
    scope: SCOPES,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });
  location.assign(`${origin}/oauth/authorize?${params}`);
}

/** Step 2: if the page was loaded as the OAuth callback, exchange the code for a token. */
export async function completeLoginIfCallback() {
  const query = new URLSearchParams(location.search);
  const code = query.get('code');
  const error = query.get('error');
  if (!code && !error) return null;
  const pending = readJson(sessionStorage, PENDING_KEY, null);
  sessionStorage.removeItem(PENDING_KEY);
  const back = typeof pending?.returnTo === 'string' && pending.returnTo.startsWith('#/') ? pending.returnTo : null;
  history.replaceState(null, '', `${location.pathname}${back || location.hash || '#/home'}`);
  window.dispatchEvent(new HashChangeEvent('hashchange')); // replaceState does not tell the router
  if (error) throw new Error(query.get('error_description') || error);
  if (!pending || pending.state !== query.get('state')) throw new Error('state-mismatch');

  const apps = readJson(localStorage, APPS_KEY, {});
  const app = apps[`${pending.origin}|${redirectUri()}`];
  if (!app) throw new Error('app-missing');
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    client_id: app.client_id,
    client_secret: app.client_secret,
    redirect_uri: redirectUri(),
    code_verifier: pending.verifier,
    scope: SCOPES,
  });
  const res = await fetch(`${pending.origin}/oauth/token`, { method: 'POST', body });
  if (!res.ok) throw new Error(`Token exchange failed (${res.status})`);
  const token = await res.json();
  const session = { origin: pending.origin, token: token.access_token };
  saveSession(session);
  return session;
}

export function loadSession() {
  return readJson(localStorage, SESSION_KEY, null);
}

export function saveSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function logout(session) {
  const apps = readJson(localStorage, APPS_KEY, {});
  const app = apps[`${session.origin}|${redirectUri()}`];
  if (app) {
    const body = new URLSearchParams({
      client_id: app.client_id,
      client_secret: app.client_secret,
      token: session.token,
    });
    await fetch(`${session.origin}/oauth/revoke`, { method: 'POST', body }).catch(() => {});
  }
  localStorage.removeItem(SESSION_KEY);
}
