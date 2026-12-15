// Shared data logic for every list column: first page, "load more", streaming inserts, deletes.
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { api, streaming } from '../store/session.js';
import { RECONNECTED } from '../api/streaming.js';
import { statuses, putStatus } from '../store/entities.js';
import { useColumn } from '../components/Column.jsx';

const itemKey = (item) => (typeof item === 'string' ? item : item.id);

/**
 * options:
 *   path, params        REST endpoint for the first page
 *   normalize(raw)      store entities, return the list item (status id string or object with .id)
 *   extract(data)       response body -> array of raw items (default: the body itself)
 *   normalizeLive(raw)  like normalize, for streamed items (default: normalize)
 *   mergePage(cur, page)  combine an older page into the list (default: append, skipping duplicates)
 *   mergeLive(cur, item)  combine a newer item into the list (default: prepend unless present)
 *   stream              { name, params, accept(event, payload) -> raw item | null } optional
 *   enabled             false to wait (e.g. account id not resolved yet)
 */
const defaultExtract = (data) => (Array.isArray(data) ? data : []);
const defaultMergePage = (cur, page) => {
  const seen = new Set(cur.map(itemKey));
  return [...cur, ...page.filter((i) => !seen.has(itemKey(i)))];
};
const defaultMergeLive = (cur, item) => (cur.some((i) => itemKey(i) === itemKey(item)) ? cur : [item, ...cur]);

export function usePagedList({
  path, params, normalize = putStatus, normalizeLive, extract = defaultExtract,
  mergePage = defaultMergePage, mergeLive = defaultMergeLive, stream, enabled = true, deps = [],
}) {
  const [items, setItems] = useState([]);
  const [pending, setPending] = useState([]);
  const [next, setNext] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(false);
  // Set when a catch-up after a lost connection could not reach the posts already shown:
  // showing the pending items then reloads the whole list instead of leaving a hole.
  const [stale, setStale] = useState(false);
  const { scrollRef } = useColumn();
  const generation = useRef(0);
  // Keep the latest callbacks without re-running effects.
  const fns = useRef({});
  fns.current = { normalize, normalizeLive: normalizeLive || normalize, extract, mergePage, mergeLive };
  const latest = useRef({});
  latest.current = { path, params, items };

  const load = useCallback(async (url) => {
    const gen = generation.current;
    setLoading(true);
    setError(null);
    try {
      const res = url ? await api().page(url) : await api().page(path, params);
      if (gen !== generation.current) return;
      const raw = fns.current.extract(res.data);
      const list = raw.map((r) => fns.current.normalize(r)).filter(Boolean);
      setItems((cur) => fns.current.mergePage(url ? cur : [], list));
      setNext(raw.length ? res.links.next || null : null);
      setLoaded(true);
    } catch (e) {
      if (gen === generation.current) setError(e);
    } finally {
      if (gen === generation.current) setLoading(false);
    }
  }, [path, JSON.stringify(params)]);

  // Reload whenever the source changes.
  useEffect(() => {
    if (!enabled) return;
    generation.current++;
    setItems([]);
    setPending([]);
    setStale(false);
    setNext(null);
    setLoaded(false);
    load(null);
  }, [enabled, path, JSON.stringify(params), ...deps]);

  // Streaming.
  useEffect(() => {
    if (!enabled || !stream || !streaming()) return undefined;
    const gen = generation.current;
    // The connection came back: fetch the newest page and add what is not shown yet.
    const catchUp = async () => {
      if (!latest.current.items.length) return;
      try {
        const res = await api().page(latest.current.path, latest.current.params);
        if (gen !== generation.current) return;
        const fresh = fns.current.extract(res.data).map((r) => fns.current.normalize(r)).filter(Boolean);
        const shown = new Set(latest.current.items.map(itemKey));
        const reached = fresh.some((i) => shown.has(itemKey(i)));
        const added = fresh.filter((i) => !shown.has(itemKey(i)));
        if (!added.length) return;
        const atTop = !scrollRef.current || scrollRef.current.scrollTop < 5;
        if (!reached && atTop) { reload(); return; }
        // Oldest first, so the newest ends up on top.
        const add = (list) => [...added].reverse().reduce((acc, i) => fns.current.mergeLive(acc, i), list);
        if (atTop) setItems(add);
        else {
          setPending(add);
          if (!reached) setStale(true);
        }
      } catch { /* the next reconnection or a reload will try again */ }
    };
    return streaming()?.subscribe(stream.name, stream.params, (event, payload) => {
      if (event === RECONNECTED) { catchUp(); return; }
      if (event === 'delete') {
        const id = String(payload);
        const drop = (list) => list.filter((i) => {
          const k = itemKey(i);
          if (k === id) return false;
          if (typeof i === 'string') return statuses.get(i)?.reblog?.id !== id;
          return i.status?.id !== id && i.status_id !== id;
        });
        setItems(drop);
        setPending(drop);
        return;
      }
      if (event === 'status.update') {
        putStatus(payload);
        return;
      }
      const raw = stream.accept(event, payload);
      if (!raw) return;
      const item = fns.current.normalizeLive(raw);
      if (!item) return;
      const atTop = !scrollRef.current || scrollRef.current.scrollTop < 5;
      const add = (list) => fns.current.mergeLive(list, item);
      if (atTop) setItems(add);
      else setPending(add);
    });
  }, [enabled, stream?.name, JSON.stringify(stream?.params)]);

  const flushPending = () => {
    if (stale) { reload(); scrollRef.current?.scrollTo({ top: 0 }); return; }
    // Oldest pending first, so the newest ends up on top.
    setItems((cur) => [...pending].reverse().reduce((acc, i) => fns.current.mergeLive(acc, i), cur));
    setPending([]);
    scrollRef.current?.scrollTo({ top: 0 });
  };

  const loadMore = useCallback(() => { if (next && !loading) load(next); }, [next, loading, load]);
  function reload() { generation.current++; setPending([]); setStale(false); load(null); }

  return { items, setItems, pending, flushPending, loadMore, hasMore: !!next, loading, error, loaded, reload };
}
