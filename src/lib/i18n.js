// UI strings. All visible text goes through t().
// Languages: Traditional Chinese (Taiwan), English, Japanese. The "language" appearance option
// picks one, or "auto" to follow the browser. The "wording" option picks Mastodon 4 or
// Mastodon 5 terms; each language's Mastodon 5 file only overrides the terms it renamed.
import { messages as zhTW } from './messages.zh-TW.js';
import { messages as zhTWm5 } from './messages.zh-TW.m5.js';
import { messages as en } from './messages.en.js';
import { messages as enM5 } from './messages.en.m5.js';
import { messages as ja } from './messages.ja.js';
import { messages as jaM5 } from './messages.ja.m5.js';

export const LANGUAGES = ['zh-TW', 'en', 'ja'];
const DICTS = {
  'zh-TW': { m4: zhTW, m5: { ...zhTW, ...zhTWm5 } },
  en: { m4: en, m5: { ...en, ...enM5 } },
  ja: { m4: ja, m5: { ...ja, ...jaM5 } },
};
// <html lang>: the script subtag matters for which Chinese glyphs are used.
const HTML_LANG = { 'zh-TW': 'zh-Hant-TW', en: 'en', ja: 'ja' };

/** The language in use (a LANGUAGES entry); also passed to Intl for dates and numbers. */
export let locale = 'zh-TW';
let wording = 'm4';
let dict = DICTS[locale].m4;

/** The first of the browser's languages that we have; English when none. */
export function browserLanguage(preferred = typeof navigator !== 'undefined' ? navigator.languages || [navigator.language] : []) {
  for (const tag of preferred) {
    const base = String(tag || '').toLowerCase().split('-')[0];
    if (base === 'zh') return 'zh-TW'; // the only Chinese we have
    if (base === 'en' || base === 'ja') return base;
  }
  return 'en';
}

const refresh = () => { dict = DICTS[locale][wording] || DICTS[locale].m4; };

/** Switch language: a LANGUAGES entry, or "auto" for the browser's. */
export function setLanguage(choice) {
  locale = LANGUAGES.includes(choice) ? choice : browserLanguage();
  refresh();
  if (typeof document !== 'undefined') document.documentElement.lang = HTML_LANG[locale];
}

/** Switch between Mastodon 4 (m4) and Mastodon 5 (m5) terms. */
export function setWording(name) {
  wording = name;
  refresh();
}

/**
 * t('key', { name: 'x' }) — replaces {name} placeholders. Unknown keys return the key.
 * When vars.count (or vars.n) is 1 and a 'key.one' message exists, that one is used.
 */
export function t(key, vars) {
  const one = vars && (vars.count ?? vars.n) === 1 ? dict[`${key}.one`] : undefined;
  let s = one ?? dict[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
  return s;
}

export const hasMessage = (key) => key in dict;

/** For tests: every language's dictionaries. */
export const allMessages = () => Object.fromEntries(LANGUAGES.map((l) => [l, { m4: DICTS[l].m4, m5only: { 'zh-TW': zhTWm5, en: enM5, ja: jaM5 }[l] }]));
