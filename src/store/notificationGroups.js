// Notification groups ("Bob and 3 others favourited your post"), like Mastodon 4.3.
// Servers with API v2 group notifications themselves; for older servers the same shape
// is built here from v1 notifications. Streamed notifications are merged in client-side.
import { putAccount, putStatus, putNotification } from './entities.js';

import { notificationSettings } from './notificationSettings.js';

/** Types Mastodon groups by default. */
export const GROUPED_TYPES = ['favourite', 'reblog', 'follow'];

/** Grouped types as the settings have them (follows can be left ungrouped). */
export function groupedTypes(s = notificationSettings.get()) {
  return s.groupFollows ? GROUPED_TYPES : GROUPED_TYPES.filter((type) => type !== 'follow');
}

export function groupKeyFor(n) {
  // The server's key (streaming) groups follows even when the settings leave them ungrouped.
  if (n.group_key && (n.type !== 'follow' || groupedTypes().includes('follow'))) return n.group_key;
  if (!groupedTypes().includes(n.type)) return `ungrouped-${n.id}`;
  if (n.type === 'follow') return `follow-${String(n.created_at).slice(0, 10)}`;
  return `${n.type}-${n.status?.id}`;
}

/** v1 Notification (REST or streaming) -> group. */
export function groupFromNotification(n) {
  return {
    id: groupKeyFor(n),
    group_key: groupKeyFor(n),
    type: n.type,
    notifications_count: 1,
    sample_account_ids: n.account ? [n.account.id] : [],
    status_id: n.status?.id || null,
    latest_page_notification_at: n.created_at,
    most_recent_notification_id: n.id,
    report: n.report,
    moderation_warning: n.moderation_warning,
    event: n.relationship_severance_event || n.event,
  };
}

/** v2 NotificationGroup -> group. */
export function groupFromV2(g) {
  return { ...g, id: g.group_key };
}

function combine(newer, older) {
  return {
    ...newer,
    notifications_count: newer.notifications_count + older.notifications_count,
    sample_account_ids: [...new Set([...newer.sample_account_ids, ...older.sample_account_ids])],
    most_recent_notification_id: newer.most_recent_notification_id,
    latest_page_notification_at: newer.latest_page_notification_at,
  };
}

/** Append an older page; a group continuing from the previous page is merged into it. */
export function mergeOlder(list, page) {
  const out = [...list];
  const index = new Map(out.map((g, i) => [g.group_key, i]));
  page.forEach((g) => {
    if (index.has(g.group_key)) {
      const i = index.get(g.group_key);
      out[i] = combine(out[i], g);
    } else {
      index.set(g.group_key, out.length);
      out.push(g);
    }
  });
  return out;
}

/** Add a newer group (e.g. from streaming) at the top, absorbing an existing group with the same key. */
export function mergeNewer(list, g) {
  const existing = list.find((x) => x.group_key === g.group_key);
  const rest = list.filter((x) => x.group_key !== g.group_key);
  return [existing ? combine(g, existing) : g, ...rest];
}

/** Response readers for usePagedList. */
export function extractV2(data) {
  (data?.accounts || []).forEach(putAccount);
  (data?.statuses || []).forEach(putStatus);
  return data?.notification_groups || [];
}

export function normalizeV1(n) {
  putNotification(n);
  return groupFromNotification(n);
}

/** Is this group newer than the read marker? Ids are numeric strings. */
export function isAfter(id, marker) {
  if (!id || !marker) return false;
  try { return BigInt(id) > BigInt(marker); } catch { return id > marker; }
}
