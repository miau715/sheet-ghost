// Normalised caches of statuses and accounts, so that a favourite in one column
// shows up in every other column that displays the same post.
import { useEffect, useState } from 'preact/hooks';

function createEntityCache() {
  const items = new Map();
  const listeners = new Map(); // id -> Set<fn>
  const anyListeners = new Set();

  function notify(id) {
    const set = listeners.get(id);
    if (set) set.forEach((fn) => fn(items.get(id)));
    anyListeners.forEach((fn) => fn(id));
  }

  return {
    get: (id) => items.get(id),
    put(item) {
      items.set(item.id, item);
      notify(item.id);
      return item;
    },
    update(id, fn) {
      const cur = items.get(id);
      if (!cur) return;
      items.set(id, { ...cur, ...fn(cur) });
      notify(id);
    },
    remove(id) {
      items.delete(id);
      notify(id);
    },
    values: () => items.values(),
    /** Forget everything (ids of another server are about to come in). */
    clear() {
      const ids = [...items.keys()];
      items.clear();
      ids.forEach(notify);
    },
    subscribe(id, fn) {
      if (!listeners.has(id)) listeners.set(id, new Set());
      listeners.get(id).add(fn);
      return () => listeners.get(id)?.delete(fn);
    },
    subscribeAny(fn) {
      anyListeners.add(fn);
      return () => anyListeners.delete(fn);
    },
  };
}

export const statuses = createEntityCache();
export const accounts = createEntityCache();
const acctToId = new Map();

/** Forget all posts and accounts: used when reading another server, whose ids mean other things. */
export function clearEntities() {
  statuses.clear();
  accounts.clear();
  acctToId.clear();
}

export function putAccount(account) {
  if (!account) return account;
  acctToId.set(account.acct.toLowerCase(), account.id);
  return accounts.put(account);
}

export function accountIdByAcct(acct) {
  return acctToId.get((acct || '').toLowerCase());
}

/** Store a status (and its reblog, the post it quotes, accounts) and return its id. */
export function putStatus(status) {
  if (!status) return null;
  if (status.reblog) putStatus(status.reblog);
  if (status.quote?.quoted_status) putStatus(status.quote.quoted_status);
  putAccount(status.account);
  statuses.put(status);
  return status.id;
}

export function putNotification(n) {
  putAccount(n.account);
  if (n.status) putStatus(n.status);
  return n;
}

function useEntity(cache, id) {
  const [item, setItem] = useState(() => (id ? cache.get(id) : undefined));
  useEffect(() => {
    if (!id) return undefined;
    setItem(cache.get(id));
    return cache.subscribe(id, (v) => setItem(v));
  }, [cache, id]);
  return item;
}

export const useStatus = (id) => useEntity(statuses, id);
export const useAccount = (id) => useEntity(accounts, id);
