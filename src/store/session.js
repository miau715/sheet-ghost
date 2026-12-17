// The signed-in account, its API client, streaming connection and server info.
import { createClient, ApiError } from '../api/client.js';
import { createStreaming } from '../api/streaming.js';
import { createStore } from '../lib/store.js';
import { putAccount, clearEntities } from './entities.js';
import { setPathServer, serverOrigin } from '../lib/router.js';
import { t } from '../lib/i18n.js';

export const sessionStore = createStore({
  status: 'loading', // loading | signed-out | ready | guest (reading a server without signing in)
  guestHost: null, // the server a guest is reading
  loginRequested: false, // a guest asked to sign in: show the sign-in page
  client: null,
  streaming: null,
  me: null,
  instance: null,
  preferences: {},
  customEmojis: [],
  error: null,
});

export const api = () => sessionStore.get().client;
export const streaming = () => sessionStore.get().streaming;

export async function startSession(session) {
  const client = createClient(session);
  const [me, instance, preferences, customEmojis] = await Promise.all([
    client.get('/api/v1/accounts/verify_credentials'),
    client.get('/api/v2/instance').catch(() => client.get('/api/v1/instance')),
    client.get('/api/v1/preferences').catch(() => ({})),
    client.get('/api/v1/custom_emojis').catch(() => []),
  ]);
  putAccount(me);
  setPathServer(new URL(session.origin).host);
  const streamingUrl =
    instance?.configuration?.urls?.streaming || instance?.urls?.streaming_api || session.origin;
  const streamingConn = createStreaming({ baseUrl: streamingUrl, token: session.token });
  sessionStore.set({
    status: 'ready',
    client,
    streaming: streamingConn,
    me,
    instance,
    preferences,
    customEmojis,
    error: null,
  });
}

// The app shell registers how to ask a guest to sign in (avoids a store -> component import).
let signInPrompt = () => {};
export function setSignInPrompt(fn) {
  signInPrompt = fn;
}

export const isGuest = () => sessionStore.get().status === 'guest';

/** True when signed in; for a guest, asks them to sign in and returns false. */
export function requireSignIn() {
  if (!isGuest()) return true;
  signInPrompt();
  return false;
}

/** An error from an action a guest tried; the sign-in prompt already explains it. */
export const isSignInRequired = (e) => !!e?.signInRequired;

/**
 * A client that reads a server without a token. Anything that would change something asks the
 * guest to sign in instead, and fails (so optimistic changes are undone).
 */
function guestClient(origin) {
  const client = createClient({ origin });
  const refuse = async () => {
    signInPrompt();
    const e = new ApiError(t('guest.signInRequired'), 401, null);
    e.signInRequired = true;
    throw e;
  };
  return {
    ...client,
    request: (method, ...rest) => (method === 'GET' ? client.request(method, ...rest) : refuse()),
    post: refuse,
    put: refuse,
    patch: refuse,
    del: refuse,
  };
}

/** A server's public information; fails when the server is not a Mastodon one (or is down). */
export const readInstance = (client) => client.get('/api/v2/instance').catch(() => client.get('/api/v1/instance'));

/** Read a server's public posts and profiles without signing in. */
export async function startGuest(host) {
  const cur = sessionStore.get();
  if (cur.status === 'guest' && cur.guestHost === host) return;
  clearEntities(); // ids from another server mean other things
  setPathServer(host);
  const client = guestClient(serverOrigin(host));
  sessionStore.set({
    status: 'guest', guestHost: host, loginRequested: false, client, streaming: null, me: null, instance: null, preferences: {}, customEmojis: [], error: null,
  });
  const instance = await readInstance(client).catch(() => null);
  if (sessionStore.get().guestHost === host) sessionStore.set((s) => ({ ...s, instance }));
}

/** A guest asked to sign in. */
export function showSignIn() {
  sessionStore.set((s) => ({ ...s, status: 'signed-out', loginRequested: true }));
}

export function endSession() {
  setPathServer(null);
  sessionStore.get().streaming?.close();
  sessionStore.set((s) => ({ ...s, status: 'signed-out', client: null, streaming: null, me: null }));
}

/** Whether the server takes quote posts (Mastodon 4.5, API version 7); older ones only show them. */
export const supportsQuotes = () => (sessionStore.get().instance?.api_versions?.mastodon ?? 0) >= 7;

/** Server limits used by the compose form. */
export function instanceLimits() {
  const inst = sessionStore.get().instance || {};
  const cfg = inst.configuration || {};
  return {
    maxChars: cfg.statuses?.max_characters || inst.max_toot_chars || 500,
    maxMedia: cfg.statuses?.max_media_attachments || 4,
    maxPollOptions: cfg.polls?.max_options || 4,
    charsPerUrl: cfg.statuses?.characters_reserved_per_url || 23,
    // Upload size limits in bytes, or null when the server does not say (before 3.4.2).
    imageBytes: cfg.media_attachments?.image_size_limit || null,
    videoBytes: cfg.media_attachments?.video_size_limit || null,
  };
}

/**
 * Whether the server runs at least this Mastodon version ('4.4', '4.3.0'). Anything after the
 * numbers (forks, release candidates) is ignored; an unreadable version counts as new enough,
 * and the feature's own request then decides.
 */
export function serverAtLeast(min) {
  const m = /^(\d+)\.(\d+)(?:\.(\d+))?/.exec(sessionStore.get().instance?.version || '');
  if (!m) return true;
  const have = [m[1], m[2], m[3] || 0].map(Number);
  const want = min.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const a = have[i] || 0;
    const b = want[i] || 0;
    if (a !== b) return a > b;
  }
  return true;
}
