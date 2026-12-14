// Number and date formatting.
import { locale } from './i18n.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Compact relative time as in Mastodon's timeline: "5 分", "3 小時", "12月3日". */
export function relativeTime(iso, now = Date.now()) {
  const date = new Date(iso);
  const diff = now - date.getTime();
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'narrow' });
  if (diff < 0) {
    const ahead = -diff;
    if (ahead < HOUR) return rtf.format(Math.round(ahead / MINUTE), 'minute');
    if (ahead < DAY) return rtf.format(Math.round(ahead / HOUR), 'hour');
    return rtf.format(Math.round(ahead / DAY), 'day');
  }
  if (diff < MINUTE) return rtf.format(0, 'second');
  if (diff < HOUR) return rtf.format(-Math.floor(diff / MINUTE), 'minute');
  if (diff < DAY) return rtf.format(-Math.floor(diff / HOUR), 'hour');
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return date.toLocaleDateString(locale, sameYear ? { month: 'short', day: 'numeric' } : { year: 'numeric', month: 'short', day: 'numeric' });
}

export function fullDate(iso) {
  return new Date(iso).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
}

export function shortNumber(n) {
  return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n || 0);
}

/** Mastodon hides exact reply counts above 1: "1+" */
export function obfuscatedCount(n) {
  if (!n) return '';
  return n > 1 ? '1+' : '1';
}
