// User layout: which column blocks are shown and in what order. Saved in the browser.
import { createStore } from '../lib/store.js';

const KEY = 'sg.layout';
let idCounter = 0;
const newId = () => `c${Date.now().toString(36)}${(idCounter++).toString(36)}`;

export const DEFAULT_LAYOUT = {
  version: 1,
  mode: 'single', // single | advanced
  compose: 'modal', // modal (dialog in the middle of the screen) | panel (always-visible form)
  columns: [
    { id: 'home', type: 'home', params: {} },
    { id: 'notifications', type: 'notifications', params: {} },
  ],
};

export function sanitizeLayout(raw) {
  if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_LAYOUT);
  const mode = raw.mode === 'advanced' ? 'advanced' : 'single';
  const columns = Array.isArray(raw.columns)
    ? raw.columns
        .filter((c) => c && typeof c.type === 'string')
        .map((c) => ({ id: String(c.id || newId()), type: c.type, params: c.params && typeof c.params === 'object' ? c.params : {} }))
    : structuredClone(DEFAULT_LAYOUT.columns);
  const compose = raw.compose === 'panel' ? 'panel' : 'modal';
  return { version: 1, mode, compose, columns };
}

function load() {
  try {
    return sanitizeLayout(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return structuredClone(DEFAULT_LAYOUT);
  }
}

export const layoutStore = createStore(load());
layoutStore.subscribe((s) => {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or disabled */ }
});

/** Columns of the same type are the same block if they show the same tag / list. */
const identity = (c) => c.params?.tag?.toLowerCase() ?? c.params?.listId ?? null;
export const sameColumn = (a, b) => a.type === b.type && identity(a) === identity(b);

export function setMode(mode) {
  layoutStore.set((s) => ({ ...s, mode }));
}

export function setComposeMode(compose) {
  layoutStore.set((s) => ({ ...s, compose }));
}

export function addColumn(type, params = {}) {
  layoutStore.set((s) => {
    if (s.columns.some((c) => sameColumn(c, { type, params }))) return s;
    return { ...s, columns: [...s.columns, { id: newId(), type, params }] };
  });
}

export function removeColumn(id) {
  layoutStore.set((s) => ({ ...s, columns: s.columns.filter((c) => c.id !== id) }));
}

export function moveColumn(id, delta) {
  layoutStore.set((s) => {
    const cols = [...s.columns];
    const i = cols.findIndex((c) => c.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= cols.length) return s;
    [cols[i], cols[j]] = [cols[j], cols[i]];
    return { ...s, columns: cols };
  });
}

export function updateColumnParams(id, patch) {
  layoutStore.set((s) => ({
    ...s,
    columns: s.columns.map((c) => (c.id === id ? { ...c, params: { ...c.params, ...patch } } : c)),
  }));
}
