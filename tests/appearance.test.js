import { describe, expect, it } from 'vitest';
import { applyToDocument, matchingPreset, PRESETS, sanitizeAppearance, DEFAULT_APPEARANCE } from '../src/store/appearance.js';

describe('appearance options', () => {
  it('falls back to the default for missing or unknown values', () => {
    expect(sanitizeAppearance(null)).toEqual({ ...DEFAULT_APPEARANCE, v: 3 });
    const a = sanitizeAppearance({ accent: 'pink', font: 'comic-sans' });
    expect(a.accent).toBe('pink');
    expect(a.font).toBe(DEFAULT_APPEARANCE.font);
  });

  it('moves settings saved before version 2 to the Mastodon 4.7 palette and font', () => {
    const a = sanitizeAppearance({ palette: 'bluegray', font: 'system', accent: 'pink' });
    expect(a).toMatchObject({ palette: 'graphite', font: 'roboto', accent: 'pink', v: 3 });
    expect(sanitizeAppearance({ v: 2, palette: 'bluegray', font: 'system' })).toMatchObject({ palette: 'bluegray', font: 'system' });
  });

  it('turns the old left sidebar navigation into compact links and flush columns', () => {
    expect(sanitizeAppearance({ v: 2, nav: 'sidebar' })).toMatchObject({ navStyle: 'compact', deck: 'flush' });
    expect(sanitizeAppearance({ v: 2, nav: 'split' })).toMatchObject({ navStyle: 'large', deck: 'spaced' });
    expect('nav' in sanitizeAppearance({ v: 2, nav: 'sidebar' })).toBe(false);
  });

  it('recognises a preset only while every option matches it', () => {
    expect(matchingPreset(PRESETS.m5)).toBe('m5');
    expect(matchingPreset({ ...PRESETS.m5, accent: 'lime' })).toBe(null);
  });

  it('puts the visual options on the root element', () => {
    const root = document.createElement('div');
    applyToDocument({ ...PRESETS.m5, scheme: 'light' }, root);
    expect(root.dataset).toMatchObject({ tone: 'light', palette: 'neutral', accent: 'indigo', font: 'inter', shape: 'rounded' });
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
    expect(chooseSinglePanel({ left: blocks('search'), right: blocks('home') })).toBe('right');
    expect(chooseSinglePanel({ left: blocks('search'), right: blocks('separator') })).toBe('left');
    expect(chooseSinglePanel({ left: [], right: [] })).toBe(null);
  });

  it('edits a panel', async () => {
    const { layoutStore, panelPreset, addPanelBlock, movePanelBlock, removePanelBlock, transferPanelBlock } = await import('../src/store/layout.js');
    layoutStore.set((s) => ({ ...s, panels: { ...panelPreset('m4'), left: blocks('search', 'compose'), right: [] } }));
    addPanelBlock('left', 'separator');
    addPanelBlock('left', 'bogus');
    expect(layoutStore.get().panels.left.map((b) => b.type)).toEqual(['search', 'compose', 'separator']);
    movePanelBlock('left', '1', -1);
    expect(layoutStore.get().panels.left.map((b) => b.type)).toEqual(['compose', 'search', 'separator']);
    transferPanelBlock('left', 'right', '0');
    expect(layoutStore.get().panels.left.map((b) => b.type)).toEqual(['compose', 'separator']);
    expect(layoutStore.get().panels.right.map((b) => b.type)).toEqual(['search']);
    removePanelBlock('left', '1');
    expect(layoutStore.get().panels.left.map((b) => b.type)).toEqual(['separator']);
  });

  it('applies the panels with an appearance preset', async () => {
    const { applyPreset } = await import('../src/store/appearance.js');
    const { layoutStore } = await import('../src/store/layout.js');
    applyPreset('m5');
    expect(layoutStore.get().panels.right).toEqual([]);
    expect(layoutStore.get().panels.left[0].type).toBe('serverHeader');
    applyPreset('m4');
    expect(layoutStore.get().panels.left.map((b) => b.type)).toEqual(['search', 'account', 'compose', 'footer']);
  });
});
