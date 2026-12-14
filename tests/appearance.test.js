import { describe, expect, it } from 'vitest';
import { applyToDocument, matchingPreset, PRESETS, sanitizeAppearance, DEFAULT_APPEARANCE } from '../src/store/appearance.js';

describe('appearance options', () => {
  it('falls back to the default for missing or unknown values', () => {
    expect(sanitizeAppearance(null)).toEqual({ ...DEFAULT_APPEARANCE, v: 2 });
    const a = sanitizeAppearance({ accent: 'pink', font: 'comic-sans' });
    expect(a.accent).toBe('pink');
    expect(a.font).toBe(DEFAULT_APPEARANCE.font);
  });

  it('moves settings saved before version 2 to the Mastodon 4.7 palette and font', () => {
    const a = sanitizeAppearance({ palette: 'bluegray', font: 'system', accent: 'pink' });
    expect(a).toMatchObject({ palette: 'graphite', font: 'roboto', accent: 'pink', v: 2 });
    expect(sanitizeAppearance({ v: 2, palette: 'bluegray', font: 'system' })).toMatchObject({ palette: 'bluegray', font: 'system' });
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
