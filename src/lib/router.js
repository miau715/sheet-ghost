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
      if (rp.startsWith(':')) {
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

export const accountPath = (account) => `/@${account.acct}`;
export const statusPath = (status) => `/@${status.account.acct}/${status.id}`;
