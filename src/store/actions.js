// Mutations against the server that also update the local caches.
import { api, isGuest } from './session.js';
import { statuses, putStatus, putAccount, accounts } from './entities.js';
import { createStore } from '../lib/store.js';
import { locale } from '../lib/i18n.js';

/** Relationships keyed by account id. */
export const relationships = createStore({});

export async function loadRelationships(ids) {
  if (isGuest()) return; // only an account has relationships
  const missing = ids.filter((id) => !relationships.get()[id]);
  if (!missing.length) return;
  const list = await api().get('/api/v1/accounts/relationships', { id: missing });
  relationships.set((r) => {
    const next = { ...r };
    list.forEach((rel) => { next[rel.id] = rel; });
    return next;
  });
}

function setRelationship(rel) {
  relationships.set((r) => ({ ...r, [rel.id]: rel }));
}

export async function accountAction(id, action, body) {
  // action: follow | unfollow | block | unblock | mute | unmute | note
  const rel = await api().post(`/api/v1/accounts/${id}/${action}`, body);
  setRelationship(rel);
  return rel;
}

export async function authorizeFollowRequest(id, accept) {
  await api().post(`/api/v1/follow_requests/${id}/${accept ? 'authorize' : 'reject'}`);
}

/** Toggle favourite / reblog / bookmark / pin / mute on a status, optimistically. */
const TOGGLES = {
  favourite: { field: 'favourited', count: 'favourites_count', on: 'favourite', off: 'unfavourite' },
  reblog: { field: 'reblogged', count: 'reblogs_count', on: 'reblog', off: 'unreblog' },
  bookmark: { field: 'bookmarked', on: 'bookmark', off: 'unbookmark' },
  pin: { field: 'pinned', on: 'pin', off: 'unpin' },
  mute: { field: 'muted', on: 'mute', off: 'unmute' },
};

export async function toggleStatus(id, kind, body) {
  const t = TOGGLES[kind];
  const cur = statuses.get(id);
  if (!cur) return;
  const next = !cur[t.field];
  const apply = (value) =>
    statuses.update(id, (s) => ({
      [t.field]: value,
      ...(t.count ? { [t.count]: Math.max(0, s[t.count] + (value ? 1 : -1)) } : {}),
    }));
  apply(next);
  try {
    const result = await api().post(`/api/v1/statuses/${id}/${next ? t.on : t.off}`, body);
    // reblog returns the wrapper status; the original is in result.reblog
    const original = kind === 'reblog' && result.reblog ? result.reblog : result;
    if (original && original.id === id) putStatus(original);
  } catch (e) {
    apply(!next);
    throw e;
  }
}

export async function deleteStatus(id) {
  const res = await api().del(`/api/v1/statuses/${id}`);
  statuses.remove(id);
  return res; // contains text + media for "delete & redraft"
}

export async function votePoll(statusId, pollId, choices) {
  const poll = await api().post(`/api/v1/polls/${pollId}/votes`, { choices });
  statuses.update(statusId, () => ({ poll }));
}

export async function refreshPoll(statusId, pollId) {
  const poll = await api().get(`/api/v1/polls/${pollId}`);
  statuses.update(statusId, () => ({ poll }));
}

export async function translateStatus(id) {
  // Into the interface language. For Traditional Chinese the server's own choice (the
  // account's language) is kept, as translation services name that variant differently.
  const t = await api().post(`/api/v1/statuses/${id}/translate`, locale === 'zh-TW' ? undefined : { lang: locale });
  statuses.update(id, () => ({ translation: t }));
}

export async function lookupAccount(acct) {
  const account = await api().get('/api/v1/accounts/lookup', { acct });
  return putAccount(account);
}

export async function fetchAccount(id) {
  return accounts.get(id) || putAccount(await api().get(`/api/v1/accounts/${id}`));
}

export async function fetchStatus(id) {
  const s = await api().get(`/api/v1/statuses/${id}`);
  putStatus(s);
  return s;
}
