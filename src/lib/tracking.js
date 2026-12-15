// Query parameters that only tell a site where a click came from (who shared it, from which
// app or campaign). Removing them leaves the same page.

/** Parameters dropped on any site. */
const ANYWHERE = [
  /^utm_/, 'fbclid', 'gclid', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'yclid', 'twclid', 'ttclid',
  'li_fat_id', 'mc_cid', 'mc_eid', '_hsenc', '_hsmi', 'mkt_tok', 'igshid', 'igsh', 'mibextid',
];

/** Parameters dropped on particular sites only, where they are known to be about sharing. */
const BY_SITE = [
  [/(^|\.)(facebook\.com|fb\.com|fb\.watch)$/, [
    /^__cft__/, /^__tn__/, /^__xts__/, 'rdid', 'share_url', 'eav', 'paipv', '_rdr', 'sfnsn', 'extid',
    'ref', 'fref', 'refsrc', 'hc_ref', 'comment_tracking', 'notif_id', 'notif_t', 'app',
  ]],
  [/(^|\.)(youtube\.com|youtu\.be)$/, ['si', 'pp', 'feature']],
  [/(^|\.)spotify\.com$/, ['si']],
  [/(^|\.)(x\.com|twitter\.com)$/, ['s', 't', 'ref_src', 'ref_url']],
  [/(^|\.)instagram\.com$/, ['img_index']],
  [/(^|\.)threads\.(net|com)$/, ['xmt', 'slof']],
  [/(^|\.)tiktok\.com$/, ['_r', '_t', 'is_from_webapp', 'sender_device', 'is_copy_url', 'web_id', 'share_app_id', 'share_item_id', 'share_link_id', 'u_code']],
];

const matches = (rules, key) => rules.some((r) => (typeof r === 'string' ? r === key : r.test(key)));

/**
 * The address without its tracking parameters; the same string when it has none (or is not a
 * web address). The rest of the query is kept exactly as written.
 */
export function withoutTracking(url) {
  let u;
  try { u = new URL(url); } catch { return url; }
  if (!/^https?:$/.test(u.protocol)) return url;
  const q = url.indexOf('?');
  if (q < 0) return url;
  const hashAt = url.indexOf('#', q);
  const query = url.slice(q + 1, hashAt < 0 ? undefined : hashAt);
  const host = u.hostname.toLowerCase();
  const rules = [...ANYWHERE, ...BY_SITE.filter(([site]) => site.test(host)).flatMap(([, keys]) => keys)];
  const parts = query.split('&');
  const kept = parts.filter((part) => {
    if (!part) return false;
    let key = part.split('=')[0];
    try { key = decodeURIComponent(key.replace(/\+/g, ' ')); } catch { /* keep it as written */ }
    return !matches(rules, key.toLowerCase());
  });
  if (kept.length === parts.filter(Boolean).length) return url;
  return `${url.slice(0, q)}${kept.length ? `?${kept.join('&')}` : ''}${hashAt < 0 ? '' : url.slice(hashAt)}`;
}
