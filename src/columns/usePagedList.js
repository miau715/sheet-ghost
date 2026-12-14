// Shared data logic for every list column: first page, "load more", streaming inserts, deletes.
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { api, streaming } from '../store/session.js';
import { statuses, putStatus } from '../store/entities.js';
import { useColumn } from '../components/Column.jsx';

const itemKey = (item) => (typeof item === 'string' ? item : item.id);

/**
 * options:
 *   path, params        REST endpoint for the first page
 *   normalize(raw)      store entities, return the list item (status id string or object with .id)
 *   stream              { name, params, accept(event, payload) -> raw item | null } optional
 *   enabled             false to wait (e.g. account id not resolved yet)
 */
export function usePagedList({ path, params, normalize = putStatus, stream, enabled = true, deps = [] }) {
  const [items, setItems] = useState([]);
  const [pending, setPending] = useState([]);
  const [next, setNext] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const { scrollRef } = useColumn();
  const generation = useRef(0);
  const normalizeRef = useRef(normalize);
  normalizeRef.current = normalize;

  const load = useCallback(async (url) => {
    const gen = generation.current;
    setLoading(true);
    setError(null);
    try {
      const res = url ? await api().page(url) : await api().page(path, params);
      if (gen !== generation.current) return;
      const list = (Array.isArray(res.data) ? res.data : []).map((r) => normalizeRef.current(r)).filter(Boolean);
      setItems((cur) => {
        if (!url) return list;
        const seen = new Set(cur.map(itemKey));
        return [...cur, ...list.filter((i) => !seen.has(itemKey(i)))];
      });
      setNext(list.length ? res.links.next || null : null);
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
    setNext(null);
    setLoaded(false);
    load(null);
  }, [enabled, path, JSON.stringify(params), ...deps]);

  // Streaming.
  useEffect(() => {
    if (!enabled || !stream || !streaming()) return undefined;
    return streaming().subscribe(stream.name, stream.params, (event, payload) => {
      if (event === 'delete') {
        const id = String(payload);
        const drop = (list) => list.filter((i) => {
          const k = itemKey(i);
          if (k === id) return false;
          if (typeof i === 'string') return statuses.get(i)?.reblog?.id !== id;
          return i.status?.id !== id;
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
      const item = normalizeRef.current(raw);
      if (!item) return;
      const atTop = !scrollRef.current || scrollRef.current.scrollTop < 5;
      const add = (list) => (list.some((i) => itemKey(i) === itemKey(item)) ? list : [item, ...list]);
      if (atTop) setItems(add);
      else setPending(add);
    });
  }, [enabled, stream?.name, JSON.stringify(stream?.params)]);

  const flushPending = () => {
    setItems((cur) => {
      const seen = new Set(cur.map(itemKey));
      return [...pending.filter((i) => !seen.has(itemKey(i))), ...cur];
    });
    setPending([]);
    scrollRef.current?.scrollTo({ top: 0 });
  };

  const loadMore = useCallback(() => { if (next && !loading) load(next); }, [next, loading, load]);
  const reload = () => { generation.current++; setPending([]); load(null); };

  return { items, setItems, pending, flushPending, loadMore, hasMore: !!next, loading, error, loaded, reload };
}
