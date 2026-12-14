// UI strings. All visible text goes through t() so other languages can be added later.
// The "wording" appearance option picks Mastodon 4 or Mastodon 5 terms; Mastodon 5 only
// overrides the terms it renamed.
import { messages as zhTW } from './messages.zh-TW.js';
import { messages as zhTWm5 } from './messages.zh-TW.m5.js';

export const locale = 'zh-TW';
const WORDINGS = { m4: zhTW, m5: { ...zhTW, ...zhTWm5 } };
let dict = WORDINGS.m4;

/** Switch between Mastodon 4 (m4) and Mastodon 5 (m5) terms. */
export function setWording(name) {
  dict = WORDINGS[name] || WORDINGS.m4;
}

/** t('key', { name: 'x' }) — replaces {name} placeholders. Unknown keys return the key. */
export function t(key, vars) {
  let s = dict[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
  return s;
}

export const hasMessage = (key) => key in dict;
