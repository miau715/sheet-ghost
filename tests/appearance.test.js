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
