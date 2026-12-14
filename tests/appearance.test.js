import { describe, expect, it } from 'vitest';
import { applyToDocument, matchingPreset, PRESETS, sanitizeAppearance, DEFAULT_APPEARANCE } from '../src/store/appearance.js';

describe('appearance options', () => {
  it('falls back to the default for missing or unknown values', () => {
    expect(sanitizeAppearance(null)).toEqual(DEFAULT_APPEARANCE);
    const a = sanitizeAppearance({ accent: 'pink', font: 'comic-sans' });
    expect(a.accent).toBe('pink');
    expect(a.font).toBe(DEFAULT_APPEARANCE.font);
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
