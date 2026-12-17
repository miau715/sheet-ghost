// Appearance: independent options, saved in the browser. "Mastodon 4" and "Mastodon 5" are
// only presets that fill in the options at once (except personal ones such as emoji size);
// each option can then be changed on its own.
//
// Visual options are applied as data-* attributes on <html>; the token files in
// src/styles/appearance/ give the design variables different values for them.
// Structural options (navigation link style, multi-column frame, post layout, column header,
// wording, icons, language) are read by the components themselves through useStore(appearanceStore).
// What the side panels contain is part of the layout (src/store/layout.js); a preset fills those too.
import { createStore } from '../lib/store.js';
import { applyPanelPreset } from './layout.js';
import { setEmojiAnimation } from '../lib/html.js';

const KEY = 'sg.appearance';

/** Every option and its allowed values, in the order the settings list them. */
export const APPEARANCE_OPTIONS = {
  scheme: ['dark', 'light', 'auto'], // auto = follow the system setting
  palette: ['tinted', 'neutral'], // base colours of the surfaces; tinted = grey in the accent's hue
  contrast: ['normal', 'high'],
  accent: ['mastodon', 'clay', 'sage', 'rose', 'teal', 'indigo', 'orange', 'lime', 'pink', 'cyan'], // deep ones first
  font: ['system', 'roboto', 'inter'],
  icons: ['material', 'phosphor'],
  shape: ['rounded', 'compact', 'none'], // corner radius: large, small, none
  avatar: ['rounded', 'circle', 'square'], // avatar shape
  navStyle: ['large', 'compact'], // side panel links: large (Mastodon 4) | compact (Mastodon 5)
  deck: ['spaced', 'flush'], // multi-column frame: gaps all round | wider columns down to the bottom edge
  card: ['classic', 'indented'], // post layout: text under the avatar | indented beside it
  actionBar: ['grouped', 'spread'], // buttons under posts: reply / boost / favourite together on the left | spread across
  counts: ['all', 'nonzero', 'none'], // numbers on those buttons: every one, 0 too | only when not 0 | none
  profile: ['classic', 'summary'], // profile header: buttons by the avatar, counts at the bottom | buttons by the name, counts above the bio
  columnHeader: ['start', 'center'],
  compose: ['toolbar', 'header'], // compose box: every button under the text | visibility and language above it
  wording: ['m4', 'm5'],
  emojiSize: ['small', 'medium', 'large'], // emoji in the emoji picker
  postText: ['small', 'medium', 'large', 'xlarge'], // size of the text of posts
  autoplay: ['auto', 'on', 'off'], // GIFs and animated emoji: follow the system's reduced-motion setting | always | on hover only
  language: ['auto', 'zh-TW', 'en', 'ja'], // interface language; auto = the browser's
};

/** Personal options the presets leave as they are. */
const NOT_IN_PRESETS = ['emojiSize', 'postText', 'autoplay', 'language'];

export const PRESETS = {
  m4: {
    scheme: 'dark', palette: 'tinted', contrast: 'normal', accent: 'mastodon', font: 'roboto',
    icons: 'material', shape: 'compact', avatar: 'rounded', navStyle: 'large', deck: 'spaced', card: 'classic', actionBar: 'spread', counts: 'nonzero', profile: 'classic', columnHeader: 'start', compose: 'toolbar', wording: 'm4',
  },
  m5: {
    scheme: 'dark', palette: 'neutral', contrast: 'normal', accent: 'indigo', font: 'inter',
    icons: 'phosphor', shape: 'rounded', avatar: 'circle', navStyle: 'compact', deck: 'flush', card: 'indented', actionBar: 'grouped', counts: 'all', profile: 'summary', columnHeader: 'center', compose: 'header', wording: 'm5',
  },
};

/** First use: the Mastodon 5 look. */
export const DEFAULT_APPEARANCE = { ...PRESETS.m5, emojiSize: 'small', postText: 'medium', autoplay: 'auto', language: 'auto' };

const VERSION = 7;
function upgrade(raw) {
  if (!raw || typeof raw !== 'object' || raw.v >= VERSION) return raw;
  const next = { ...raw };
  // No version: from before the Mastodon 4 preset matched 4.7.
  if (!(next.v >= 2)) {
    if (next.palette === 'bluegray') next.palette = 'graphite';
    if (next.font === 'system') next.font = 'roboto';
  }
  // Version 2 had one "navigation" option; its sidebar value became these two (the panel
  // contents themselves are migrated by the layout store).
  if (next.nav === 'sidebar') Object.assign(next, { navStyle: 'compact', deck: 'flush' });
  // Before version 5 the tinted palette was a fixed grey called graphite, and there was
  // also the blue-grey of early Mastodon 4 releases.
  if (next.palette === 'graphite' || next.palette === 'bluegray') next.palette = 'tinted';
  // Before version 4 avatars followed the corner radius: round with large corners.
  // Before version 6 the interface was only in Traditional Chinese: keep it for people who
  // already had settings, instead of switching to the browser's language.
  if (next.language === undefined) next.language = 'zh-TW';
  if (!(next.v >= 4) && next.avatar === undefined) next.avatar = next.shape === 'rounded' ? 'circle' : 'rounded';
  // Before version 7 the post layout also decided the button bar: keep what it showed.
  if (!(next.v >= 7) && next.actionBar === undefined && next.card) {
    Object.assign(next, next.card === 'classic' ? { actionBar: 'spread', counts: 'nonzero' } : { actionBar: 'grouped', counts: 'all' });
  }
  return next;
}

export function sanitizeAppearance(input) {
  const raw = upgrade(input);
  const out = { v: VERSION };
  for (const [key, values] of Object.entries(APPEARANCE_OPTIONS)) {
    const v = raw && typeof raw === 'object' ? raw[key] : undefined;
    out[key] = values.includes(v) ? v : DEFAULT_APPEARANCE[key];
  }
  return out;
}

/**
 * The preset the options are based on: the one they match exactly, or else the one whose
 * navigation link style they use (each preset's side panels are made for its link style).
 */
export const basePreset = (a) => matchingPreset(a) || (a.navStyle === 'large' ? 'm4' : 'm5');

/** Name of the preset the options match exactly, or null when they have been changed. */
export function matchingPreset(a) {
  return Object.keys(PRESETS).find((name) => Object.keys(PRESETS[name]).every((k) => PRESETS[name][k] === a[k])) || null;
}

function load() {
  try {
    return sanitizeAppearance(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return sanitizeAppearance(null);
  }
}

export const appearanceStore = createStore(load());

/** Whether GIFs and animated emoji play by themselves, by the autoplay option. */
export function playsAnimations(a = appearanceStore.get()) {
  if (a.autoplay === 'on') return true;
  if (a.autoplay === 'off') return false;
  return !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}
setEmojiAnimation(() => playsAnimations());
appearanceStore.subscribe((s) => {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or disabled */ }
});

export const setAppearance = (key, value) => appearanceStore.set((s) => sanitizeAppearance({ ...s, [key]: value }));
/** Fill every option from a preset, and the side panels with that preset's contents. */
export function applyPreset(name) {
  appearanceStore.set((s) => sanitizeAppearance({
    ...PRESETS[name],
    ...Object.fromEntries(NOT_IN_PRESETS.map((k) => [k, s[k]])),
  }));
  applyPanelPreset(name);
}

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
  d.avatar = a.avatar;
  d.emojiSize = a.emojiSize;
  d.postText = a.postText;
}

export function startAppearance() {
  applyToDocument(appearanceStore.get());
  appearanceStore.subscribe(applyToDocument);
  darkQuery?.addEventListener?.('change', () => applyToDocument(appearanceStore.get()));
}
