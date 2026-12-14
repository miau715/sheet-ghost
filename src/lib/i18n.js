// UI strings. All visible text goes through t() so other languages can be added later.
import { messages as zhTW } from './messages.zh-TW.js';

export const locale = 'zh-TW';
const dict = zhTW;

/** t('key', { name: 'x' }) — replaces {name} placeholders. Unknown keys return the key. */
export function t(key, vars) {
  let s = dict[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
  return s;
}

export const hasMessage = (key) => key in dict;
