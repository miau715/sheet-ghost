// Server announcements (Mastodon's megaphone on the home column): loaded once signed in, kept
// up to date from the user stream, marked read when seen, and reacted to with emoji.
import { createStore } from '../lib/store.js';
import { api, streaming } from './session.js';
import { RECONNECTED } from '../api/streaming.js';

export const announcements = createStore([]);

const newestFirst = (list) => [...list].sort((a, b) => String(b.published_at).localeCompare(String(a.published_at)));

export async function loadAnnouncements() {
  try {
    announcements.set(newestFirst(await api().get('/api/v1/announcements')));
  } catch { /* servers without announcements, or none: nothing to show */ }
}

/** Reactions with this one's count and "me" changed, as the server would after a click. */
export function applyReaction(reactions, name, mine, delta, extra = {}) {
  const found = reactions.find((r) => r.name === name);
  const next = found
    ? reactions.map((r) => (r.name === name ? { ...r, count: r.count + delta, ...(mine === undefined ? {} : { me: mine }) } : r))
    : [...reactions, { name, count: delta, me: !!mine, ...extra }];
  return next.filter((r) => r.count > 0);
}

function updateOne(id, fn) {
  announcements.set((list) => list.map((a) => (a.id === id ? fn(a) : a)));
}

export function markAnnouncementRead(id) {
  const a = announcements.get().find((x) => x.id === id);
  if (!a || a.read) return;
  updateOne(id, (x) => ({ ...x, read: true }));
  api().post(`/api/v1/announcements/${id}/dismiss`).catch(() => {});
}

/** Add or take back the signed-in user's reaction (name: a Unicode emoji or a custom shortcode). */
export async function toggleReaction(id, name, extra) {
  const a = announcements.get().find((x) => x.id === id);
  if (!a) return;
  const mine = a.reactions.find((r) => r.name === name)?.me;
  updateOne(id, (x) => ({ ...x, reactions: applyReaction(x.reactions, name, !mine, mine ? -1 : 1, extra) }));
  try {
    const path = `/api/v1/announcements/${id}/reactions/${encodeURIComponent(name)}`;
    await (mine ? api().del(path) : api().put(path));
  } catch (e) {
    updateOne(id, (x) => ({ ...x, reactions: applyReaction(x.reactions, name, !!mine, mine ? 1 : -1, extra) }));
    throw e;
  }
}

export function watchAnnouncements() {
  loadAnnouncements();
  return streaming().subscribe('user', {}, (event, payload) => {
    if (event === RECONNECTED) loadAnnouncements();
    if (event === 'announcement') announcements.set((list) => newestFirst([payload, ...list.filter((a) => a.id !== payload.id)]));
    if (event === 'announcement.delete') announcements.set((list) => list.filter((a) => a.id !== String(payload)));
    // Someone else's reaction: the stream sends the new total, without "me".
    if (event === 'announcement.reaction') {
      updateOne(payload.announcement_id, (a) => {
        const cur = a.reactions.find((r) => r.name === payload.name);
        return { ...a, reactions: applyReaction(a.reactions, payload.name, undefined, payload.count - (cur?.count || 0), { url: payload.url, static_url: payload.static_url }) };
      });
    }
  });
}
