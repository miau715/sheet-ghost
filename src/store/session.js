// The signed-in account, its API client, streaming connection and server info.
import { createClient } from '../api/client.js';
import { createStreaming } from '../api/streaming.js';
import { createStore } from '../lib/store.js';
import { putAccount } from './entities.js';
import { setPathServer } from '../lib/router.js';

export const sessionStore = createStore({
  status: 'loading', // loading | signed-out | ready | error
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

export function endSession() {
  setPathServer(null);
  sessionStore.get().streaming?.close();
  sessionStore.set((s) => ({ ...s, status: 'signed-out', client: null, streaming: null, me: null }));
}

/** Server limits used by the compose form. */
export function instanceLimits() {
  const inst = sessionStore.get().instance || {};
  const cfg = inst.configuration || {};
  return {
    maxChars: cfg.statuses?.max_characters || inst.max_toot_chars || 500,
    maxMedia: cfg.statuses?.max_media_attachments || 4,
    maxPollOptions: cfg.polls?.max_options || 4,
    charsPerUrl: cfg.statuses?.characters_reserved_per_url || 23,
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
