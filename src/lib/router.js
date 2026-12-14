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
 * Match a path against route patterns like '/tags/:tag'.
 * Returns { route, params, query } or null.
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
      const p = decodeURIComponent(parts[i]);
      if (rp.startsWith(':')) params[rp.slice(1)] = p;
      else if (rp.startsWith('@:')) {
        if (!p.startsWith('@')) { ok = false; break; }
        params[rp.slice(2)] = p.slice(1);
      } else if (rp !== p) { ok = false; break; }
    }
    if (ok) return { route, params, query };
  }
  return null;
}

export const accountPath = (account) => `/@${account.acct}`;
export const statusPath = (status) => `/@${status.account.acct}/${status.id}`;
