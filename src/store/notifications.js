// Unread notification badge: the server's count when the app starts (and when the page comes
// back to the front), then counted up from the user stream while no notifications column is
// on screen. New notifications also pop up as desktop notifications when those are on.
import { createStore } from '../lib/store.js';
import { api, streaming } from './session.js';
import { RECONNECTED } from '../api/streaming.js';
import { showDesktopNotification } from './desktopNotifications.js';
import { hiddenTypes, showsInColumn, playsSound } from './notificationSettings.js';
import { playChime } from '../lib/sound.js';

export const notificationsUnread = createStore(0);
/** Number of notification columns currently mounted. */
export const notificationsOpen = createStore(0);

/** The most the badge asks the server to count (it shows 99+ above 99). */
const COUNT_LIMIT = 100;
/** Older servers: how many notifications after the read marker are fetched to count them. */
const FALLBACK_LIMIT = 40;

async function countUnread() {
  try {
    // Mastodon 4.3+
    const { count } = await api().get('/api/v2/notifications/unread_count', { limit: COUNT_LIMIT, exclude_types: hiddenTypes() });
    return count;
  } catch {
    // Older servers: count what came after the read marker.
    const markers = await api().get('/api/v1/markers', { timeline: ['notifications'] });
    const since = markers.notifications?.last_read_id;
    if (!since) return 0;
    const newer = await api().get('/api/v1/notifications', { since_id: since, limit: FALLBACK_LIMIT, exclude_types: hiddenTypes() });
    return newer.length;
  }
}

export async function loadUnreadCount() {
  if (notificationsOpen.get() > 0) return;
  try {
    const count = await countUnread();
    // A notifications column may have opened meanwhile and marked everything read.
    if (notificationsOpen.get() === 0 && Number.isFinite(count)) notificationsUnread.set(count);
  } catch { /* leave the badge as it is */ }
}

export function watchNotifications() {
  loadUnreadCount();
  // The stream can drop while the page is in the background; count again on return.
  const onVisible = () => { if (document.visibilityState === 'visible') loadUnreadCount(); };
  document.addEventListener('visibilitychange', onVisible);
  const unsubscribe = streaming().subscribe('user', {}, (event, payload) => {
    // Notifications that came while the connection was down: count again.
    if (event === RECONNECTED) { loadUnreadCount(); return; }
    if (event !== 'notification') return;
    // Kinds kept out of the column are not counted and make no sound; desktop pop-ups have
    // their own per-kind switches.
    if (showsInColumn(payload.type)) {
      if (notificationsOpen.get() === 0) notificationsUnread.set((n) => n + 1);
      if (playsSound(payload.type)) playChime();
    }
    showDesktopNotification(payload);
  });
  return () => {
    unsubscribe();
    document.removeEventListener('visibilitychange', onVisible);
  };
}
