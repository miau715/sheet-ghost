import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/store/session.js', () => ({ api: () => ({ get: vi.fn() }), streaming: () => ({ subscribe: () => () => {} }) }));

const { collectSettings, parseSettings, applySettings, backupFileName, BACKUP_FORMAT } = await import('../src/store/settingsBackup.js');
const { appearanceStore, setAppearance } = await import('../src/store/appearance.js');
const { layoutStore, setMode } = await import('../src/store/layout.js');
const { desktopNotifications } = await import('../src/store/desktopNotifications.js');
const { loadUsage, loadTone, saveUsage, saveTone } = await import('../src/store/emojiUsage.js');

const errorOf = (text) => { try { parseSettings(text); } catch (e) { return e.message; } return null; };

beforeEach(() => localStorage.clear());

describe('settings backup', () => {
  it('round-trips every part and leaves sign-in data out', () => {
    localStorage.setItem('sg.session', '{"token":"secret"}');
    setAppearance('accent', 'teal');
    setMode('advanced');
    desktopNotifications.set((s) => ({ ...s, enabled: true, types: { ...s.types, favourite: false } }));
    saveUsage({ '👋': { count: 3, last: 5 }, blob: { count: 1, last: 9 } });
    saveTone(4);

    const text = JSON.stringify(collectSettings());
    expect(text).not.toContain('secret');

    setAppearance('accent', 'clay');
    setMode('single');
    desktopNotifications.set((s) => ({ ...s, enabled: false, types: { ...s.types, favourite: true } }));
    saveUsage({});
    saveTone(0);

    applySettings(parseSettings(text));
    expect(appearanceStore.get().accent).toBe('teal');
    expect(layoutStore.get().mode).toBe('advanced');
    expect(desktopNotifications.get().types.favourite).toBe(false);
    expect(desktopNotifications.get().enabled).toBe(false); // needs this browser's permission
    expect(loadUsage()).toEqual({ '👋': { count: 3, last: 5 }, blob: { count: 1, last: 9 } });
    expect(loadTone()).toBe(4);
  });

  it('rejects files that are not a backup', () => {
    expect(errorOf('not json')).toBe('notJson');
    expect(errorOf('{"appearance":{}}')).toBe('notBackup');
    expect(errorOf(JSON.stringify({ format: BACKUP_FORMAT, version: 99 }))).toBe('tooNew');
    expect(errorOf(JSON.stringify({ format: BACKUP_FORMAT, version: 1 }))).toBe('empty');
  });

  it('applies only the parts present, and cleans bad values', () => {
    setMode('advanced');
    const parts = parseSettings(JSON.stringify({
      format: BACKUP_FORMAT, version: 1,
      appearance: { accent: 'nope', shape: 'none' },
      emoji: { usage: { ok: { count: 2, last: 1 }, bad: { count: 'x' } }, tone: 9 },
    }));
    applySettings(parts);
    expect(appearanceStore.get().shape).toBe('none');
    expect(appearanceStore.get().accent).toBe('indigo'); // unknown value: the default
    expect(layoutStore.get().mode).toBe('advanced');
    expect(loadUsage()).toEqual({ ok: { count: 2, last: 1 } });
    expect(loadTone()).toBe(0);
  });

  it('names the file by local date', () => {
    expect(backupFileName(new Date(2026, 0, 5))).toBe('sheet-ghost-settings-2026-01-05.json');
  });
});
