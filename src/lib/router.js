// Hash-based router: works on any static host without rewrite rules.
import { useEffect, useState } from 'preact/hooks';

export function currentPath() {
  const h = location.hash.replace(/^#/, '');
  return h || '/home';
}

export function navigate(path, { replace = false } = {}) {
  const target = `#${path}`;
  if (replace) history.replaceState(null, '', target);
  else location.hash = path;
  if (replace) window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export function useRoute() {
  const [path, setPath] = useState(currentPath());
  useEffect(() => {
    const onChange = () => setPath(currentPath());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return path;
}

/**
 * Whether a value can be used as one segment of a path: a non-empty string with nothing that
 * would change which path it is part of (separators, "?" or "#", control characters, "." and
 * ".."). Route parameters end up in API paths, so "#/lists/..%2Fstatuses%2F1" must not turn
 * a request about a list into one about a post.
 */
export function isPathSegment(value) {
  // eslint-disable-next-line no-control-regex
  return typeof value === 'string' && value !== '' && value !== '.' && value !== '..' && !/[/\\?#\u0000-\u001f\u007f]/.test(value);
}

/**
 * Match a path against route patterns like '/tags/:tag'.
 * Returns { route, params, query } or null. A path with a parameter that is not a single
 * path segment (see isPathSegment) matches nothing.
 */
export function matchRoute(routes, fullPath) {
  const [path, qs] = fullPath.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  const parts = path.split('/').filter(Boolean);
  for (const route of routes) {
    const rparts = route.path.split('/').filter(Boolean);
    if (rparts.length !== parts.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < rparts.length; i++) {
      const rp = rparts[i];
      let p;
      try { p = decodeURIComponent(parts[i]); } catch { ok = false; break; } // malformed %-escape
      if (rp === ':server') {
        if (!isServerHost(p)) { ok = false; break; }
        params.server = p.toLowerCase();
      } else if (rp.startsWith(':')) {
        if (!isPathSegment(p)) { ok = false; break; }
        params[rp.slice(1)] = p;
      } else if (rp.startsWith('@:')) {
        if (!p.startsWith('@') || !isPathSegment(p.slice(1))) { ok = false; break; }
        params[rp.slice(2)] = p.slice(1);
      } else if (rp !== p) { ok = false; break; }
    }
    if (ok) return { route, params, query };
  }
  return null;
}

/**
 * Whether a path segment names a server ("mastodon.social", "localhost:4000"), as at the start of
 * "#/mastodon.social/@bob/123". Handles ("@bob") and words ("lists") do not.
 */
export function isServerHost(value) {
  return typeof value === 'string' && /^(?:[a-z0-9-]+\.)+[a-z0-9-]+(?::\d{1,5})?$|^localhost(?::\d{1,5})?$/i.test(value);
}

/** The web origin of a server named in a path; this computer's test servers speak plain http. */
export const serverOrigin = (host) => `${/^localhost(:|$)/.test(host) ? 'http' : 'https'}://${host}`;

// The server whose ids and handles the app's paths use: the signed-in one, or the one being
// read without signing in. Paths start with it, so a copied address works for anybody.
let pathServer = null;
export function setPathServer(host) { pathServer = host || null; }
export const pathServerHost = () => pathServer;
const prefix = () => (pathServer ? `/${pathServer}` : '');

/** Path of a profile; rest is a tab or list after it, like "/followers". */
export const accountPath = (account, rest = '') => `${prefix()}/@${typeof account === 'string' ? account : account.acct}${rest}`;
export const statusPath = (status) => `${prefix()}/@${status.account.acct}/${status.id}`;

/**
 * The handle a link's href opens the profile of ("#/server/@acct", or the older "#/@acct"), or
 * null. A handle on another server's path gets that server added, so it names the same person
 * here.
 */
export function profileAcctOfHref(href) {
  const m = /^#\/(?:([^/@?#]+)\/)?@([^/?#]+)$/.exec(href || '');
  if (!m || (m[1] && !isServerHost(m[1]))) return null;
  const acct = decodeURIComponent(m[2]);
  const server = m[1]?.toLowerCase();
  return server && server !== pathServer?.toLowerCase() && !acct.includes('@') ? `${acct}@${server}` : acct;
}

/**
 * Path of a Mastodon web address ("https://x.y/@bob/123", "https://x.y/users/bob/statuses/123",
 * "https://x.y/@bob") with its server in front, or null for other addresses. Lets a guest, who
 * cannot search, open links to Mastodon servers.
 */
export function pathOfMastodonUrl(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.host.toLowerCase();
  const m = /^\/@([^/]+)(?:\/(\d+))?\/?$/.exec(u.pathname) || /^\/users\/([^/]+)(?:\/statuses\/(\d+))?\/?$/.exec(u.pathname);
  if (!m) return null;
  let acct;
  try { acct = decodeURIComponent(m[1]); } catch { return null; }
  if (!/^[\w.-]+(@[\w.-]+(:\d+)?)?$/.test(acct)) return null;
  return `/${host}/@${acct}${m[2] ? `/${m[2]}` : ''}`;
}

/** Whether a link is to a post on a Mastodon server, which this app can open itself. */
export const isMastodonPostUrl = (url) => /\/\d+$/.test(pathOfMastodonUrl(url) || '');

/** The original web address of a post or profile given as another server's path. */
export function originalUrl({ server, acct, statusId, rest = '' }) {
  return `${serverOrigin(server)}/@${acct}${statusId ? `/${statusId}` : rest}`;
}

// Profile pages that share the shape of a post's path ("/server/@acct/<word>").
const ACCOUNT_PAGES = ['with_replies', 'media', 'featured', 'followers', 'following'];

/**
 * The post an app path points to: { server, acct, statusId } for "/server/@acct/123",
 * { url } for "/https://…" when that is a link to a Mastodon post; null for anything else.
 */
export function postOfPath(path) {
  if (typeof path !== 'string') return null;
  if (/^\/https?:\/\//i.test(path)) {
    const url = path.slice(1);
    return isMastodonPostUrl(url) ? { url } : null;
  }
  const parts = path.split('?')[0].split('/');
  if (parts.length !== 4 || parts[0] !== '' || !isServerHost(parts[1]) || !parts[2].startsWith('@')) return null;
  let acct;
  let statusId;
  try {
    acct = decodeURIComponent(parts[2].slice(1));
    statusId = decodeURIComponent(parts[3]);
  } catch { return null; }
  if (!isPathSegment(acct) || !isPathSegment(statusId) || ACCOUNT_PAGES.includes(statusId)) return null;
  return { server: parts[1].toLowerCase(), acct, statusId };
}

/** This app's own address, without the "#…" part. */
export const appBase = () => `${location.origin}${location.pathname}`;

/** The post a full address of this app points to ("https://this.app/#/server/@acct/123"), or null. */
export function postOfAppUrl(href) {
  const base = appBase();
  if (typeof href !== 'string' || !href.startsWith(`${base}#/`)) return null;
  return postOfPath(href.slice(base.length + 1));
}
