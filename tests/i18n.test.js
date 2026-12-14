import { afterEach, describe, expect, it } from 'vitest';
import { allMessages, browserLanguage, LANGUAGES, setLanguage, setWording, t } from '../src/lib/i18n.js';
import { sanitizeAppearance } from '../src/store/appearance.js';

const base = (key) => key.replace(/\.one$/, '');
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

afterEach(() => { setLanguage('zh-TW'); setWording('m4'); });

describe('interface languages', () => {
  const all = allMessages();
  const reference = all['zh-TW'].m4;

  it.each(LANGUAGES)('%s has every message, with the same placeholders', (lang) => {
    const dict = all[lang].m4;
    const keys = Object.keys(dict).filter((k) => !k.endsWith('.one'));
    expect(keys.filter((k) => !(k in reference))).toEqual([]);
    expect(Object.keys(reference).filter((k) => !k.endsWith('.one') && !(k in dict))).toEqual([]);
    for (const k of keys) expect([k, placeholders(dict[k])]).toEqual([k, placeholders(reference[k])]);
  });

  it.each(LANGUAGES)('%s Mastodon 5 terms only override existing messages, singulars included', (lang) => {
    const { m4, m5only } = all[lang];
    for (const k of Object.keys(m5only)) {
      expect(k in m4 || base(k) in m4, k).toBe(true);
      // an overridden message with a singular form must override that too
      if (`${k}.one` in m4) expect(`${k}.one` in m5only, `${k}.one`).toBe(true);
    }
  });

  it('a "one" message is used when the count is 1', () => {
    setLanguage('en');
    expect(t('status.attachments', { count: 1 })).toBe('1 attachment');
    expect(t('status.attachments', { count: 3 })).toBe('3 attachments');
    setWording('m5');
    expect(t('status.favouritesCount', { count: 1 })).toBe('like');
  });

  it('switches language and sets <html lang>', () => {
    setLanguage('ja');
    expect(t('column.home')).toBe('ホーム');
    expect(document.documentElement.lang).toBe('ja');
    setLanguage('zh-TW');
    expect(t('column.home')).toBe('首頁');
    expect(document.documentElement.lang).toBe('zh-Hant-TW');
  });

  it('follows the browser, with English when none of its languages are available', () => {
    expect(browserLanguage(['zh-Hant-TW', 'en'])).toBe('zh-TW');
    expect(browserLanguage(['zh-CN'])).toBe('zh-TW');
    expect(browserLanguage(['de-DE', 'ja-JP', 'en'])).toBe('ja');
    expect(browserLanguage(['en-GB'])).toBe('en');
    expect(browserLanguage(['fr'])).toBe('en');
    expect(browserLanguage([])).toBe('en');
  });

  it('keeps Traditional Chinese for settings saved before languages existed', () => {
    expect(sanitizeAppearance({ v: 5, accent: 'teal' }).language).toBe('zh-TW');
    expect(sanitizeAppearance(null).language).toBe('auto');
    expect(sanitizeAppearance({ v: 6, language: 'ja' }).language).toBe('ja');
  });
});
