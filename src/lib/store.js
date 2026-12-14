// Minimal observable store + Preact hook. No external state library.
import { useEffect, useState } from 'preact/hooks';

export function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    get: () => state,
    set(next) {
      state = typeof next === 'function' ? next(state) : next;
      listeners.forEach((l) => l(state));
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

export function useStore(store, selector = (s) => s) {
  const [value, setValue] = useState(() => selector(store.get()));
  useEffect(() => {
    setValue(selector(store.get()));
    return store.subscribe((s) => setValue(() => selector(s)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);
  return value;
}
