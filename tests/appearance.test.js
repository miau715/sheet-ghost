import { describe, expect, it } from 'vitest';
import { applyToDocument, matchingPreset, PRESETS, sanitizeAppearance, DEFAULT_APPEARANCE, playsAnimations } from '../src/store/appearance.js';

describe('appearance options', () => {
  it('starts with the Mastodon 5 look and falls back to it for missing or unknown values', () => {
    expect(sanitizeAppearance(null)).toEqual({ ...DEFAULT_APPEARANCE, v: 7 });
    expect(matchingPreset(sanitizeAppearance(null))).toBe('m5');
    const a = sanitizeAppearance({ v: 7, accent: 'pink', font: 'comic-sans' });
    expect(a.accent).toBe('pink');
    expect(a.font).toBe(DEFAULT_APPEARANCE.font);
  });

  it('moves settings saved before version 2 to the Mastodon 4.7 palette and font', () => {
    const a = sanitizeAppearance({ palette: 'bluegray', font: 'system', accent: 'pink' });
    expect(a).toMatchObject({ palette: 'tinted', font: 'roboto', accent: 'pink', v: 7 });
    expect(sanitizeAppearance({ v: 2, palette: 'neutral', font: 'system' })).toMatchObject({ palette: 'neutral', font: 'system' });
  });

  it('keeps the button bar that the post layout used to choose, for settings from before version 7', () => {
    expect(sanitizeAppearance({ v: 6, card: 'classic' })).toMatchObject({ card: 'classic', actionBar: 'spread', counts: 'nonzero' });
    expect(sanitizeAppearance({ v: 6, card: 'indented' })).toMatchObject({ card: 'indented', actionBar: 'grouped', counts: 'all' });
    expect(sanitizeAppearance({ v: 7, card: 'classic', actionBar: 'grouped', counts: 'none' })).toMatchObject({ actionBar: 'grouped', counts: 'none' });
    expect(matchingPreset(sanitizeAppearance({ ...PRESETS.m4, v: 6, actionBar: undefined, counts: undefined }))).toBe('m4');
  });

  it('turns the old left sidebar navigation into compact links and flush columns', () => {
    expect(sanitizeAppearance({ v: 2, nav: 'sidebar' })).toMatchObject({ navStyle: 'compact', deck: 'flush' });
    expect('nav' in sanitizeAppearance({ v: 2, nav: 'sidebar' })).toBe(false);
  });

  it('renames the graphite palette', () => {
    expect(sanitizeAppearance({ v: 4, palette: 'graphite' }).palette).toBe('tinted');
    expect(sanitizeAppearance({ v: 4, palette: 'bluegray' }).palette).toBe('tinted'); // no longer offered
  });

  it('gives older settings an avatar shape that matches their corner radius', () => {
    expect(sanitizeAppearance({ v: 3, shape: 'rounded' }).avatar).toBe('circle');
    expect(sanitizeAppearance({ v: 3, shape: 'compact' }).avatar).toBe('rounded');
    expect(sanitizeAppearance({ v: 4, shape: 'rounded', avatar: 'square' }).avatar).toBe('square');
  });

  it('keeps the emoji size when a preset is applied', async () => {
    const { appearanceStore, applyPreset, setAppearance } = await import('../src/store/appearance.js');
    setAppearance('emojiSize', 'large');
    applyPreset('m5');
    expect(appearanceStore.get()).toMatchObject({ emojiSize: 'large', palette: 'neutral' });
    expect(matchingPreset(appearanceStore.get())).toBe('m5');
  });

  it('recognises a preset only while every option matches it', () => {
    expect(matchingPreset(PRESETS.m5)).toBe('m5');
    expect(matchingPreset({ ...PRESETS.m5, accent: 'lime' })).toBe(null);
  });

  it('puts the visual options on the root element', () => {
    const root = document.createElement('div');
    applyToDocument({ ...PRESETS.m5, scheme: 'light' }, root);
    expect(root.dataset).toMatchObject({ tone: 'light', palette: 'neutral', accent: 'indigo', font: 'inter', shape: 'rounded', avatar: 'circle' });
  });
});

describe('wording', () => {
  it('only overrides keys that exist in the base messages', async () => {
    const { messages: base } = await import('../src/lib/messages.zh-TW.js');
    const { messages: m5 } = await import('../src/lib/messages.zh-TW.m5.js');
    expect(Object.keys(m5).filter((k) => !(k in base))).toEqual([]);
  });

  it('switches terms', async () => {
    const { t, setWording } = await import('../src/lib/i18n.js');
    setWording('m5');
    expect(t('column.bookmarks')).toBe('已儲存嘟文');
    setWording('m4');
    expect(t('column.bookmarks')).toBe('書籤');
  });
});

describe('column parameters', () => {
  it('drops saved columns whose tag or list id is not a single path segment', async () => {
    const { sanitizeLayout } = await import('../src/store/layout.js');
    const l = sanitizeLayout({ columns: [
      { id: 'a', type: 'home' },
      { id: 'b', type: 'list', params: { listId: '42', title: 'Friends' } },
      { id: 'c', type: 'list', params: { listId: '../statuses/1' } },
      { id: 'd', type: 'hashtag', params: { tag: '貓' } },
      { id: 'e', type: 'hashtag', params: { tag: 'a/b?c' } },
      { id: 'f', type: 'list', params: { listId: 42 } },
    ] });
    expect(l.columns.map((c) => c.id)).toEqual(['a', 'b', 'd']);
  });
});

describe('column widths', () => {
  it('keeps a dragged width within the limits and drops invalid ones', async () => {
    const { sanitizeLayout, COLUMN_WIDTH_MIN, COLUMN_WIDTH_MAX } = await import('../src/store/layout.js');
    const l = sanitizeLayout({ columns: [
      { id: 'a', type: 'home', width: 420.4 },
      { id: 'b', type: 'notifications', width: 50 },
      { id: 'c', type: 'local', width: 5000 },
      { id: 'd', type: 'federated', width: 'wide' },
    ] });
    expect(l.columns.map((c) => c.width)).toEqual([420, COLUMN_WIDTH_MIN, COLUMN_WIDTH_MAX, undefined]);
  });

  it('resets to the default width', async () => {
    const { layoutStore, setColumnWidth } = await import('../src/store/layout.js');
    layoutStore.set({ version: 1, mode: 'advanced', compose: 'modal', columns: [{ id: 'a', type: 'home', params: {} }] });
    setColumnWidth('a', 500);
    expect(layoutStore.get().columns[0].width).toBe(500);
    setColumnWidth('a', null);
    expect('width' in layoutStore.get().columns[0]).toBe(false);
  });
});

describe('single-column width', () => {
  it('keeps a typed width within the limits and can go back to the default', async () => {
    const { sanitizeLayout, layoutStore, setSingleWidth, SINGLE_WIDTH_MIN, SINGLE_WIDTH_MAX } = await import('../src/store/layout.js');
    expect(sanitizeLayout({ columns: [], singleWidth: 50 }).singleWidth).toBe(SINGLE_WIDTH_MIN);
    expect(sanitizeLayout({ columns: [], singleWidth: 9999 }).singleWidth).toBe(SINGLE_WIDTH_MAX);
    expect('singleWidth' in sanitizeLayout({ columns: [], singleWidth: 'wide' })).toBe(false);
    setSingleWidth(720.4);
    expect(layoutStore.get().singleWidth).toBe(720);
    setSingleWidth(null);
    expect('singleWidth' in layoutStore.get()).toBe(false);
  });
});

describe('side panels', () => {
  const blocks = (...types) => types.map((type, i) => ({ id: String(i), type }));

  it('fills panels from the old navigation option when there are none yet', async () => {
    const { sanitizeLayout, panelPreset } = await import('../src/store/layout.js');
    const strip = (p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.map((b) => b.type)]));
    expect(strip(sanitizeLayout({ columns: [] }, 'sidebar').panels)).toEqual(strip(panelPreset('m5')));
    expect(strip(sanitizeLayout({ columns: [] }).panels)).toEqual(strip(panelPreset('m4')));
  });

  it('keeps chosen blocks, repeats included, and drops unknown ones', async () => {
    const { sanitizeLayout } = await import('../src/store/layout.js');
    const l = sanitizeLayout({ columns: [], panels: {
      left: [{ id: 'a', type: 'home' }, { id: 'a', type: 'home' }, { type: 'separator' }, { id: 'x', type: 'nope' }, null],
      right: [],
    } });
    expect(l.panels.left.map((b) => b.type)).toEqual(['home', 'home', 'separator']);
    expect(new Set(l.panels.left.map((b) => b.id)).size).toBe(3);
    expect(l.panels.right).toEqual([]);
    expect(l.panels.drawer.length).toBeGreaterThan(0); // missing list: from the preset
  });

  it('tidies separators', async () => {
    const { tidySeparators } = await import('../src/store/layout.js');
    const types = (list) => tidySeparators(list).map((b) => b.type);
    expect(types(blocks('separator', 'home', 'separator', 'separator', 'logout', 'separator'))).toEqual(['home', 'separator', 'logout']);
    expect(types(blocks('separator'))).toEqual([]);
  });

  it('shows the panel with the compose block when only one fits', async () => {
    const { chooseSinglePanel } = await import('../src/store/layout.js');
    expect(chooseSinglePanel({ left: blocks('compose'), right: blocks('home') })).toBe('left');
    expect(chooseSinglePanel({ left: blocks('home'), right: blocks('compose') })).toBe('right');
    expect(chooseSinglePanel({ left: blocks('compose'), right: blocks('compose') })).toBe('left');
    expect(chooseSinglePanel({ left: blocks('search'), right: blocks('home') })).toBe('left');
    expect(chooseSinglePanel({ left: blocks('separator'), right: blocks('home') })).toBe('right');
    expect(chooseSinglePanel({ left: [], right: [] })).toBe(null);
    expect(chooseSinglePanel({ left: blocks('search'), right: blocks('bottomArea', 'separator') })).toBe('left');
  });

  it('puts one panel below the other when only one fits', async () => {
    const { mergePanels } = await import('../src/store/layout.js');
    const types = (list) => list.map((b) => b.type);
    const left = blocks('search', 'compose', 'bottomArea', 'footer');
    const right = blocks('server', 'home', 'search', 'separator', 'logout');
    expect(types(mergePanels(left, right))).toEqual(['search', 'compose', 'separator', 'server', 'home', 'separator', 'logout', 'bottomArea', 'footer']);
    expect(types(mergePanels(blocks('home'), blocks('explore', 'bottomArea', 'footer')))).toEqual(['home', 'separator', 'explore', 'bottomArea', 'footer']);
    expect(types(mergePanels(blocks('home'), []))).toEqual(['home', 'separator']); // tidied when drawn
  });

  it('edits a panel', async () => {
    const { layoutStore, panelPreset, addPanelBlock, movePanelBlockTo, removePanelBlock } = await import('../src/store/layout.js');
    const types = (p) => layoutStore.get().panels[p].map((b) => b.type);
    layoutStore.set((s) => ({ ...s, panels: { ...panelPreset('m4'), left: blocks('search', 'compose'), right: blocks('home', 'bottomArea', 'footer') } }));
    addPanelBlock('left', 'separator');
    addPanelBlock('left', 'bogus');
    addPanelBlock('left', 'bottomArea');
    expect(types('left')).toEqual(['search', 'compose', 'separator']);
    movePanelBlockTo('left', '1', 0);
    expect(types('left')).toEqual(['compose', 'search', 'separator']);
    movePanelBlockTo('left', '1', 2);
    expect(types('left')).toEqual(['search', 'separator', 'compose']);
    addPanelBlock('right', 'search');
    expect(types('right')).toEqual(['home', 'search', 'bottomArea', 'footer']); // above the bottom area
    removePanelBlock('left', '1');
    expect(types('left')).toEqual(['search', 'separator']);
  });

  it('turns the bottom area on with the footer links in it, and off keeping its blocks', async () => {
    const { layoutStore, setPanelBottom, splitBottom } = await import('../src/store/layout.js');
    const types = (list) => list.map((b) => b.type);
    layoutStore.set((s) => ({ ...s, panels: { ...s.panels, left: blocks('footer', 'search', 'compose') } }));
    setPanelBottom('left', true);
    setPanelBottom('left', true);
    const { top, bottom } = splitBottom(layoutStore.get().panels.left);
    expect([types(top), types(bottom)]).toEqual([['search', 'compose'], ['footer']]);
    setPanelBottom('left', false);
    expect(types(layoutStore.get().panels.left)).toEqual(['search', 'compose', 'footer']);
    expect(splitBottom(layoutStore.get().panels.left).bottom).toBe(null);
  });

  it('gives older panels a bottom area for their trailing footer links, and keeps only one', async () => {
    const { sanitizeLayout } = await import('../src/store/layout.js');
    const types = (list) => list.map((b) => b.type);
    const old = sanitizeLayout({ version: 2, columns: [], panels: { left: blocks('search', 'footer'), right: blocks('home'), drawer: [] } });
    expect(types(old.panels.left)).toEqual(['search', 'bottomArea', 'footer']);
    expect(types(old.panels.right)).toEqual(['home']);
    const now = sanitizeLayout({ version: 3, columns: [], panels: { left: blocks('bottomArea', 'home', 'bottomArea', 'footer'), right: [], drawer: [] } });
    expect(types(now.panels.left)).toEqual(['bottomArea', 'home', 'footer']);
  });

  it('turns the removed "server name with Powered by Mastodon" into the plain server name', async () => {
    const { sanitizeLayout } = await import('../src/store/layout.js');
    const types = (list) => list.map((b) => b.type);
    const l = sanitizeLayout({ version: 3, columns: [], panels: { left: blocks('serverHeader', 'home'), right: blocks('server', 'serverHeader'), drawer: [] } });
    expect(types(l.panels.left)).toEqual(['server', 'home']);
    expect(types(l.panels.right)).toEqual(['server']);
  });

  it('resets the layout with the side panels of the preset in use', async () => {
    const { basePreset, PRESETS: P } = await import('../src/store/appearance.js');
    const { layoutStore, resetLayout, panelPreset, DEFAULT_LAYOUT } = await import('../src/store/layout.js');
    const types = (panels) => Object.fromEntries(Object.entries(panels).map(([k, v]) => [k, v.map((b) => b.type)]));
    expect(basePreset({ ...P.m4 })).toBe('m4');
    expect(basePreset({ ...P.m5 })).toBe('m5');
    expect(basePreset({ ...P.m5, accent: 'teal', navStyle: 'large' })).toBe('m4'); // changed: by link style
    expect(basePreset({ ...P.m4, accent: 'teal', navStyle: 'compact' })).toBe('m5');
    layoutStore.set((s) => ({ ...s, mode: 'advanced', panels: { left: [], right: [], drawer: [] } }));
    resetLayout('m4');
    expect(layoutStore.get().mode).toBe(DEFAULT_LAYOUT.mode);
    expect(types(layoutStore.get().panels)).toEqual(types(panelPreset('m4')));
    resetLayout('m5');
    expect(types(layoutStore.get().panels)).toEqual(types(panelPreset('m5')));
  });

  it('applies the panels with an appearance preset', async () => {
    const { applyPreset } = await import('../src/store/appearance.js');
    const { layoutStore } = await import('../src/store/layout.js');
    applyPreset('m5');
    expect(layoutStore.get().panels.right).toEqual([]);
    expect(layoutStore.get().panels.left[0].type).toBe('server');
    applyPreset('m4');
    expect(layoutStore.get().panels.left.map((b) => b.type)).toEqual(['search', 'account', 'compose', 'bottomArea', 'footer']);
  });
});

describe('autoplay', () => {
  it('plays or not as chosen, and is left alone by the presets', () => {
    expect(playsAnimations({ autoplay: 'on' })).toBe(true);
    expect(playsAnimations({ autoplay: 'off' })).toBe(false);
    expect(DEFAULT_APPEARANCE.autoplay).toBe('auto');
    expect(PRESETS.m4.autoplay).toBeUndefined();
  });
  it('follows reduced motion on auto', () => {
    const real = globalThis.matchMedia;
    globalThis.matchMedia = (q) => ({ matches: q.includes('reduce') });
    try { expect(playsAnimations({ autoplay: 'auto' })).toBe(false); } finally { globalThis.matchMedia = real; }
  });
});
