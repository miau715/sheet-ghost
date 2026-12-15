// Opens a post or profile given as another server's address ("#/other.social/@bob/123") or as a
// link ("#/https://other.social/@bob/123") by finding the same thing on the signed-in server.
import { useEffect, useState } from 'preact/hooks';
import { Column, ColumnEmpty } from '../components/Column.jsx';
import { Loading } from '../components/LoadMore.jsx';
import { Button } from '../components/Button.jsx';
import { api, isGuest } from '../store/session.js';
import { createClient } from '../api/client.js';
import { putStatus, putAccount } from '../store/entities.js';
import { navigate, statusPath, accountPath, pathServerHost, serverOrigin } from '../lib/router.js';
import { t } from '../lib/i18n.js';

/**
 * Where a server-prefixed path leads on the signed-in server, when that needs no request:
 * profiles, whose handle just gains the other server's domain. Posts need a search (null).
 */
export function localAccountPath({ server, acct, rest }, ownHost) {
  let full = acct.includes('@') ? acct : `${acct}@${server}`;
  if (full.endsWith(`@${ownHost}`)) full = full.slice(0, -ownHost.length - 1);
  return accountPath(full, rest);
}

/** The original web address of a post or profile given as another server's path. */
export function originalUrl({ server, acct, statusId, rest }) {
  return `${serverOrigin(server)}/@${acct}${statusId ? `/${statusId}` : rest}`;
}

async function searchOwnServer(q) {
  const r = await api().get('/api/v2/search', { q, resolve: true, limit: 1 });
  const [status] = r.statuses || [];
  if (status) {
    putStatus(status);
    return statusPath(status);
  }
  if (r.accounts?.length) return accountPath(putAccount(r.accounts[0]));
  return null;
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

/** Path on the signed-in server for the target, or null when it cannot be found. */
async function resolve(target) {
  if (isGuest()) return target.url ? pathOfMastodonUrl(target.url) : null;
  if (target.url) return searchOwnServer(target.url);
  if (!target.statusId) return localAccountPath(target, pathServerHost());
  // The post's own address (its ActivityPub id) finds it most reliably; reading it needs the
  // other server to answer without signing in, so its web address is the fallback.
  const other = createClient({ origin: serverOrigin(target.server) });
  const post = await other.get(`/api/v1/statuses/${target.statusId}`).catch(() => null);
  for (const q of [post?.uri, post?.url, originalUrl(target)]) {
    if (!q) continue;
    const found = await searchOwnServer(q).catch(() => null);
    if (found) return found;
  }
  return null;
}

export function RemoteColumn({ column, frame }) {
  const target = column.params;
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setFailed(false);
    resolve(target)
      .then((path) => { if (!live) return; if (path) navigate(path, { replace: true }); else setFailed(true); })
      .catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [JSON.stringify(target)]);
  const original = target.url || originalUrl(target);
  return (
    <Column {...frame} icon="external" title={t('column.remote')}>
      {!failed && <Loading />}
      {failed && (
        <ColumnEmpty>
          <p>{t('remote.notFound')}</p>
          <Button variant="secondary" icon="external" href={original} target="_blank" rel="noopener noreferrer">{t('remote.openOriginal')}</Button>
        </ColumnEmpty>
      )}
    </Column>
  );
}
