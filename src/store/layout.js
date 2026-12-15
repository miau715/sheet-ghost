// User layout: which column blocks are shown and in what order, and what the side panels
// (left / right in single-column mode, the drawer in multi-column mode) contain. Saved in the browser.
import { createStore } from '../lib/store.js';
import { isPathSegment } from '../lib/router.js';

const KEY = 'sg.layout';
let idCounter = 0;
const newId = () => `c${Date.now().toString(36)}${(idCounter++).toString(36)}`;

// ---- Side panels ----

/** Everything a side panel can hold. Rendered by src/app/SidePanel.jsx. */
export const PANEL_BLOCK_TYPES = [
  'server', 'iconBar', 'search', 'account', 'compose',
  'home', 'notifications', 'explore', 'trending', 'local', 'federated', 'publicFeeds', 'direct',
  'bookmarks', 'favourites', 'followRequests', 'profile', 'lists', 'followedTags',
  'moderation', 'administration', 'layout', 'preferences', 'logout', 'footer', 'separator',
  'bottomArea',
];
/** Not a block but a marker: what comes after it sits at the bottom of the panel. At most one per panel. */
export const BOTTOM_AREA = 'bottomArea';
export const PANEL_NAMES = ['left', 'right', 'drawer'];

const M4_LINKS = [
  'server', 'home', 'notifications', 'explore', 'trending', 'local', 'federated', 'direct', 'bookmarks',
  'favourites', 'lists', 'followedTags', 'followRequests', 'profile', 'separator',
  'moderation', 'administration', 'layout', 'preferences', 'logout',
];
const M5_SIDEBAR = [
  'server', 'iconBar', 'compose', 'explore', 'trending', 'publicFeeds', 'bookmarks',
  'moderation', 'administration', 'separator', 'lists', 'separator', 'followedTags', BOTTOM_AREA, 'footer',
];
const PANEL_PRESETS = {
  m4: {
    left: ['search', 'account', 'compose', BOTTOM_AREA, 'footer'],
    right: M4_LINKS,
    drawer: ['search', 'account', 'compose', ...M4_LINKS, BOTTOM_AREA, 'footer'],
  },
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

/** { top, bottom } — bottom is null when the panel has no bottom area. */
export function splitBottom(blocks) {
  const i = blocks.findIndex((b) => b.type === BOTTOM_AREA);
  return i < 0 ? { top: blocks, bottom: null } : { top: blocks.slice(0, i), bottom: blocks.slice(i + 1) };
}

const hasCompose = (blocks) => blocks.some((b) => b.type === 'compose');
const isEmpty = (blocks) => !blocks.some((b) => b.type !== 'separator' && b.type !== BOTTOM_AREA);

/**
 * Which side panel to show when only one fits (tablet width): the one with the compose block
 * (left if both have it); otherwise the left one, or the right one when the left one is empty.
 * null when both are empty.
 */
export function chooseSinglePanel({ left, right }) {
  if (hasCompose(left)) return 'left';
  if (hasCompose(right)) return 'right';
  if (!isEmpty(left)) return 'left';
  if (!isEmpty(right)) return 'right';
  return null;
}
export const panelHasCompose = hasCompose;

/**
 * One panel holding two: `first`, then what `second` adds below it (after a separator).
 * The bottom areas are joined. A block of `second` that `first` already has is left out
 * (separators excepted), so a link both panels share shows once.
 */
export function mergePanels(first, second) {
  const a = splitBottom(first);
  const b = splitBottom(second);
  const have = new Set(first.map((x) => x.type));
  const extra = (list) => list.filter((x) => x.type === 'separator' || !have.has(x.type));
  const top = [...a.top, { id: 'merge-sep', type: 'separator' }, ...extra(b.top)];
  if (!a.bottom && !b.bottom) return top;
  const bottom = [...(a.bottom || []), ...extra(b.bottom || [])];
  return [...top, { id: 'merge-bottom', type: BOTTOM_AREA }, ...bottom];
}
export const panelIsEmpty = isEmpty;

/** Version 2 had no bottom area; the footer links at the end of a panel were pushed down anyway. */
function addBottomArea(blocks) {
  if (blocks.some((b) => b.type === BOTTOM_AREA)) return blocks;
  let i = blocks.length;
  while (i > 0 && blocks[i - 1].type === 'footer') i--;
  if (i === blocks.length) return blocks;
  return [...blocks.slice(0, i), { id: newId(), type: BOTTOM_AREA }, ...blocks.slice(i)];
}

function sanitizePanels(raw, legacyNav, version) {
  // Settings from before panels could be set: the old "navigation" appearance option decided them.
  const fallback = panelPreset(legacyNav === 'sidebar' ? 'm5' : 'm4');
  if (!raw || typeof raw !== 'object') return fallback;
  return Object.fromEntries(PANEL_NAMES.map((p) => {
    if (!Array.isArray(raw[p])) return [p, fallback[p]];
    const seen = new Set();
    let marker = false;
    const blocks = raw[p]
      // The server name "with Powered by Mastodon" was removed: it becomes the plain server name
      // (unless the panel already has that).
      .map((b) => (b?.type === 'serverHeader' ? { ...b, type: raw[p].some((o) => o?.type === 'server') ? null : 'server' } : b))
      .filter((b) => b && PANEL_BLOCK_TYPES.includes(b.type))
      .filter((b) => b.type !== BOTTOM_AREA || (!marker && (marker = true)))
      .map((b) => {
        let id = typeof b.id === 'string' && b.id ? b.id : newId();
        if (seen.has(id)) id = newId();
        seen.add(id);
        return { id, type: b.type };
      });
    return [p, version < 3 ? addBottomArea(blocks) : blocks];
  }));
}

export const DEFAULT_LAYOUT = {
  version: 3,
  mode: 'single', // single | advanced
  compose: 'modal', // modal (dialog in the middle of the screen) | panel (always-visible form)
  columns: [
    { id: 'home', type: 'home', params: {} },
    { id: 'notifications', type: 'notifications', params: {} },
  ],
  panels: panelPreset('m5'), // first use: the Mastodon 5 side panel (left only)
};

/** Limits for a column width set by dragging (multi-column layout only), in px. */
export const COLUMN_WIDTH_MIN = 280;
export const COLUMN_WIDTH_MAX = 800;
export const clampColumnWidth = (w) => Math.round(Math.min(COLUMN_WIDTH_MAX, Math.max(COLUMN_WIDTH_MIN, w)));

/** legacyNav: the old "navigation" appearance option, used only when raw has no panels yet. */
/** Limits for the post area width typed in for the single-column layout, in px. */
export const SINGLE_WIDTH_MIN = 400;
export const SINGLE_WIDTH_MAX = 1200;
export const clampSingleWidth = (w) => Math.round(Math.min(SINGLE_WIDTH_MAX, Math.max(SINGLE_WIDTH_MIN, w)));

/** A column's tag / list id go into API paths: each, when present, must be one path segment. */
const safeColumnParams = (p) => ['tag', 'listId'].every((k) => p?.[k] === undefined || isPathSegment(p[k]));

export function sanitizeLayout(raw, legacyNav) {
  if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_LAYOUT);
  const mode = raw.mode === 'advanced' ? 'advanced' : 'single';
  const columns = Array.isArray(raw.columns)
    ? raw.columns
        .filter((c) => c && typeof c.type === 'string' && safeColumnParams(c.params))
        .map((c) => {
          const col = { id: String(c.id || newId()), type: c.type, params: c.params && typeof c.params === 'object' ? c.params : {} };
          // width: px set by dragging; absent = the default width of the current appearance.
          if (Number.isFinite(c.width)) col.width = clampColumnWidth(c.width);
          return col;
        })
    : structuredClone(DEFAULT_LAYOUT.columns);
  const compose = raw.compose === 'panel' ? 'panel' : 'modal';
  const version = Number.isFinite(raw.version) ? raw.version : 1;
  const out = { version: 3, mode, compose, columns, panels: sanitizePanels(raw.panels, legacyNav, version) };
  // singleWidth: px typed in by the user; absent = the default width.
  if (Number.isFinite(raw.singleWidth)) out.singleWidth = clampSingleWidth(raw.singleWidth);
  return out;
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

/** Width of the single-column layout's post area in px, or null for the default. */
export function setSingleWidth(width) {
  layoutStore.set((s) => {
    const { singleWidth: _old, ...rest } = s;
    return width == null ? rest : { ...rest, singleWidth: clampSingleWidth(width) };
  });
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

/** Move an item so it ends up at index `to` of the list (counted with the item taken out). */
function moveTo(list, id, to) {
  const i = list.findIndex((x) => x.id === id);
  if (i < 0 || to < 0 || to >= list.length || to === i) return list;
  const rest = list.filter((x) => x.id !== id);
  return [...rest.slice(0, to), list[i], ...rest.slice(to)];
}

export function moveColumnTo(id, to) {
  layoutStore.set((s) => ({ ...s, columns: moveTo(s.columns, id, to) }));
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

/** Back to the default layout, with the side panels of a preset (m4 | m5). */
export function resetLayout(presetName) {
  layoutStore.set({ ...structuredClone(DEFAULT_LAYOUT), panels: panelPreset(presetName) });
}

/** Insert into the upper part of a panel (before its bottom area, if any). */
function insertTop(list, block) {
  const i = list.findIndex((b) => b.type === BOTTOM_AREA);
  return i < 0 ? [...list, block] : [...list.slice(0, i), block, ...list.slice(i)];
}

export function addPanelBlock(panel, type) {
  if (!PANEL_BLOCK_TYPES.includes(type) || type === BOTTOM_AREA) return;
  updatePanel(panel, (list) => insertTop(list, { id: newId(), type }));
}

export function removePanelBlock(panel, id) {
  updatePanel(panel, (list) => list.filter((b) => b.id !== id));
}

export function movePanelBlockTo(panel, id, to) {
  updatePanel(panel, (list) => moveTo(list, id, to));
}

/** Turn a panel's bottom area on (the footer links go into it) or off (its blocks stay, above). */
export function setPanelBottom(panel, on) {
  updatePanel(panel, (list) => {
    const has = list.some((b) => b.type === BOTTOM_AREA);
    if (!on) return list.filter((b) => b.type !== BOTTOM_AREA);
    if (has) return list;
    return [...list.filter((b) => b.type !== 'footer'), { id: newId(), type: BOTTOM_AREA }, ...list.filter((b) => b.type === 'footer')];
  });
}
