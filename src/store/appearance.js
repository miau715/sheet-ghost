// Appearance: independent options, saved in the browser. "Mastodon 4" and "Mastodon 5" are
// only presets that fill in every option at once; each option can then be changed on its own.
//
// Visual options are applied as data-* attributes on <html>; the token files in
// src/styles/appearance/ give the design variables different values for them.
// Structural options (navigation, post layout, column header, wording, icons) are read by
// the components themselves through useStore(appearanceStore).
import { createStore } from '../lib/store.js';

const KEY = 'sg.appearance';

/** Every option and its allowed values; the first value is the fallback. */
export const APPEARANCE_OPTIONS = {
  scheme: ['dark', 'light', 'auto'], // auto = follow the system setting
  palette: ['bluegray', 'neutral'], // base colours of the surfaces
  contrast: ['normal', 'high'],
  accent: ['mastodon', 'indigo', 'orange', 'lime', 'pink', 'cyan'],
  font: ['system', 'inter'],
  icons: ['material', 'phosphor'],
  shape: ['compact', 'rounded'], // corner radius
  nav: ['split', 'sidebar'], // single-column layout: two side panels | one sidebar on the left
  card: ['classic', 'indented'], // post layout
  columnHeader: ['start', 'center'],
  wording: ['m4', 'm5'],
};

export const PRESETS = {
  m4: {
    scheme: 'dark', palette: 'bluegray', contrast: 'normal', accent: 'mastodon', font: 'system',
    icons: 'material', shape: 'compact', nav: 'split', card: 'classic', columnHeader: 'start', wording: 'm4',
  },
  m5: {
    scheme: 'dark', palette: 'neutral', contrast: 'normal', accent: 'indigo', font: 'inter',
    icons: 'phosphor', shape: 'rounded', nav: 'sidebar', card: 'indented', columnHeader: 'center', wording: 'm5',
  },
};

export const DEFAULT_APPEARANCE = PRESETS.m4;

export function sanitizeAppearance(raw) {
  const out = {};
  for (const [key, values] of Object.entries(APPEARANCE_OPTIONS)) {
    const v = raw && typeof raw === 'object' ? raw[key] : undefined;
    out[key] = values.includes(v) ? v : DEFAULT_APPEARANCE[key];
  }
  return out;
}

/** Name of the preset the options match exactly, or null when they have been changed. */
export function matchingPreset(a) {
  return Object.keys(PRESETS).find((name) => Object.keys(APPEARANCE_OPTIONS).every((k) => PRESETS[name][k] === a[k])) || null;
}

function load() {
  try {
    return sanitizeAppearance(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

export const appearanceStore = createStore(load());
appearanceStore.subscribe((s) => {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or disabled */ }
});

export const setAppearance = (key, value) => appearanceStore.set((s) => sanitizeAppearance({ ...s, [key]: value }));
export const applyPreset = (name) => appearanceStore.set({ ...PRESETS[name] });

// ---- Applying the visual options to <html> ----

const darkQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

/** dark | light, with "auto" resolved from the system setting. */
export const resolveTone = (scheme) => (scheme === 'auto' ? (darkQuery?.matches === false ? 'light' : 'dark') : scheme);

export function applyToDocument(a, root = document.documentElement) {
  const d = root.dataset;
  d.tone = resolveTone(a.scheme);
  d.palette = a.palette;
  d.contrast = a.contrast;
  d.accent = a.accent;
  d.font = a.font;
  d.shape = a.shape;
}

export function startAppearance() {
  applyToDocument(appearanceStore.get());
  appearanceStore.subscribe(applyToDocument);
  darkQuery?.addEventListener?.('change', () => applyToDocument(appearanceStore.get()));
}
