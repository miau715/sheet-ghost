// User layout: which column blocks are shown and in what order, and what the side panels
// (left / right in single-column mode, the drawer in multi-column mode) contain. Saved in the browser.
import { createStore } from '../lib/store.js';

const KEY = 'sg.layout';
let idCounter = 0;
const newId = () => `c${Date.now().toString(36)}${(idCounter++).toString(36)}`;

// ---- Side panels ----

/** Everything a side panel can hold. Rendered by src/app/SidePanel.jsx. */
export const PANEL_BLOCK_TYPES = [
  'server', 'serverHeader', 'iconBar', 'search', 'account', 'compose',
  'home', 'notifications', 'explore', 'trending', 'local', 'federated', 'publicFeeds', 'direct',
  'bookmarks', 'favourites', 'followRequests', 'profile', 'lists', 'followedTags',
  'moderation', 'administration', 'layout', 'preferences', 'logout', 'footer', 'separator',
];
export const PANEL_NAMES = ['left', 'right', 'drawer'];

const M4_LINKS = [
  'server', 'home', 'notifications', 'explore', 'trending', 'local', 'federated', 'direct', 'bookmarks',
  'favourites', 'lists', 'followedTags', 'followRequests', 'profile', 'separator',
  'moderation', 'administration', 'layout', 'preferences', 'logout',
];
const M5_SIDEBAR = [
  'serverHeader', 'iconBar', 'compose', 'explore', 'trending', 'publicFeeds', 'bookmarks',
  'moderation', 'administration', 'separator', 'lists', 'separator', 'followedTags', 'footer',
];
const PANEL_PRESETS = {
  m4: { left: ['search', 'account', 'compose', 'footer'], right: M4_LINKS, drawer: ['search', 'account', 'compose', ...M4_LINKS, 'footer'] },
  m5: { left: M5_SIDEBAR, right: [], drawer: M5_SIDEBAR },
};

/** The menu page on small screens. */
export const MOBILE_MENU = M4_LINKS.map((type, i) => ({ id: `menu${i}`, type }));

/** Fresh panel contents for a preset (m4 | m5). */
export function panelPreset(name) {
  const preset = PANEL_PRESETS[name] || PANEL_PRESETS.m4;
  return Object.fromEntries(PANEL_NAMES.map((p) => [p, preset[p].map((type, i) => ({ id: `${p}${i}`, type }))]));
}

/** Drop separators at the start or end and repeated ones (after hidden blocks are taken out). */
export function tidySeparators(blocks) {
  const out = [];
  for (const b of blocks) {
    if (b.type === 'separator' && (out.length === 0 || out[out.length - 1].type === 'separator')) continue;
    out.push(b);
  }
  while (out.length && out[out.length - 1].type === 'separator') out.pop();
  return out;
}

const hasCompose = (blocks) => blocks.some((b) => b.type === 'compose');
const isEmpty = (blocks) => tidySeparators(blocks).length === 0;

/**
 * Which side panel to show when only one fits (tablet width): the one with the compose block
 * (left if both have it); otherwise the right one, or the left one when the right one is empty.
 * null when both are empty.
 */
export function chooseSinglePanel({ left, right }) {
  if (hasCompose(left)) return 'left';
  if (hasCompose(right)) return 'right';
  if (!isEmpty(right)) return 'right';
  if (!isEmpty(left)) return 'left';
  return null;
}
export const panelHasCompose = hasCompose;
export const panelIsEmpty = isEmpty;

function sanitizePanels(raw, legacyNav) {
  // Settings from before panels could be set: the old "navigation" appearance option decided them.
  const fallback = panelPreset(legacyNav === 'sidebar' ? 'm5' : 'm4');
  if (!raw || typeof raw !== 'object') return fallback;
  return Object.fromEntries(PANEL_NAMES.map((p) => {
    if (!Array.isArray(raw[p])) return [p, fallback[p]];
    const seen = new Set();
    const blocks = raw[p]
      .filter((b) => b && PANEL_BLOCK_TYPES.includes(b.type))
      .map((b) => {
        let id = typeof b.id === 'string' && b.id ? b.id : newId();
        if (seen.has(id)) id = newId();
        seen.add(id);
        return { id, type: b.type };
      });
    return [p, blocks];
  }));
}

export const DEFAULT_LAYOUT = {
  version: 2,
  mode: 'single', // single | advanced
  compose: 'modal', // modal (dialog in the middle of the screen) | panel (always-visible form)
  columns: [
    { id: 'home', type: 'home', params: {} },
    { id: 'notifications', type: 'notifications', params: {} },
  ],
  panels: panelPreset('m4'),
};

/** Limits for a column width set by dragging (multi-column layout only), in px. */
export const COLUMN_WIDTH_MIN = 280;
export const COLUMN_WIDTH_MAX = 800;
export const clampColumnWidth = (w) => Math.round(Math.min(COLUMN_WIDTH_MAX, Math.max(COLUMN_WIDTH_MIN, w)));

/** legacyNav: the old "navigation" appearance option, used only when raw has no panels yet. */
export function sanitizeLayout(raw, legacyNav) {
  if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_LAYOUT);
  const mode = raw.mode === 'advanced' ? 'advanced' : 'single';
  const columns = Array.isArray(raw.columns)
    ? raw.columns
        .filter((c) => c && typeof c.type === 'string')
        .map((c) => {
          const col = { id: String(c.id || newId()), type: c.type, params: c.params && typeof c.params === 'object' ? c.params : {} };
          // width: px set by dragging; absent = the default width of the current appearance.
          if (Number.isFinite(c.width)) col.width = clampColumnWidth(c.width);
          return col;
        })
    : structuredClone(DEFAULT_LAYOUT.columns);
  const compose = raw.compose === 'panel' ? 'panel' : 'modal';
  return { version: 2, mode, compose, columns, panels: sanitizePanels(raw.panels, legacyNav) };
}

function legacyNavOption() {
  try { return JSON.parse(localStorage.getItem('sg.appearance'))?.nav; } catch { return undefined; }
}

function load() {
  try {
    return sanitizeLayout(JSON.parse(localStorage.getItem(KEY)), legacyNavOption());
  } catch {
    return structuredClone(DEFAULT_LAYOUT);
  }
}

export const layoutStore = createStore(load());
// Save at once, so settings moved over from an older version do not depend on the old
// appearance setting still being there next time.
try { localStorage.setItem(KEY, JSON.stringify(layoutStore.get())); } catch { /* storage full or disabled */ }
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

/** Set a pinned column's width in px, or null to go back to the default width. */
export function setColumnWidth(id, width) {
  layoutStore.set((s) => ({
    ...s,
    columns: s.columns.map((c) => {
      if (c.id !== id) return c;
      const { width: _old, ...rest } = c;
      return width == null ? rest : { ...rest, width: clampColumnWidth(width) };
    }),
  }));
}

// ---- Editing side panels ----

const updatePanel = (panel, fn) => layoutStore.set((s) => ({ ...s, panels: { ...s.panels, [panel]: fn(s.panels[panel]) } }));

export function applyPanelPreset(name) {
  layoutStore.set((s) => ({ ...s, panels: panelPreset(name) }));
}

export function addPanelBlock(panel, type) {
  if (!PANEL_BLOCK_TYPES.includes(type)) return;
  updatePanel(panel, (list) => [...list, { id: newId(), type }]);
}

export function removePanelBlock(panel, id) {
  updatePanel(panel, (list) => list.filter((b) => b.id !== id));
}

export function movePanelBlock(panel, id, delta) {
  updatePanel(panel, (list) => {
    const i = list.findIndex((b) => b.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= list.length) return list;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });
}

/** Move a block to the end of another panel. */
export function transferPanelBlock(from, to, id) {
  layoutStore.set((s) => {
    const block = s.panels[from].find((b) => b.id === id);
    if (!block || from === to) return s;
    return { ...s, panels: { ...s.panels, [from]: s.panels[from].filter((b) => b.id !== id), [to]: [...s.panels[to], { ...block, id: newId() }] } };
  });
}
