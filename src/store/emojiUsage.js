// What the emoji picker remembers in the browser: how often each emoji was picked, and the
// chosen skin tone.
import { SKIN_TONES } from '../lib/emoji-native.js';

// { key: { count, last } }. key: a custom emoji's shortcode, or a Unicode emoji without skin tone.
const USAGE_KEY = 'sg.emojiUsage';
const OLD_RECENT_KEY = 'sg.recentEmojis'; // before: only the order of the last ones picked
const TONE_KEY = 'sg.emojiTone';
export const FREQUENT_MAX = 16;
const USAGE_KEEP = 200; // emojis remembered; the least used are forgotten first

/** Keys by how often they were used (ties: the most recent first). */
export function frequentCodes(usage, max = FREQUENT_MAX) {
  return Object.entries(usage)
    .sort(([, a], [, b]) => b.count - a.count || b.last - a.last)
    .slice(0, max)
    .map(([code]) => code);
}

/** Keep only well-formed entries, at most USAGE_KEEP of them. */
export function sanitizeUsage(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const valid = Object.fromEntries(Object.entries(raw).filter(([key, v]) =>
    key && v && Number.isFinite(v.count) && v.count > 0 && Number.isFinite(v.last)));
  return Object.fromEntries(frequentCodes(valid, USAGE_KEEP).map((code) => [code, { count: valid[code].count, last: valid[code].last }]));
}

export function loadUsage() {
  try {
    const saved = JSON.parse(localStorage.getItem(USAGE_KEY));
    if (saved && typeof saved === 'object') return sanitizeUsage(saved);
    const old = JSON.parse(localStorage.getItem(OLD_RECENT_KEY)) || [];
    // Keep the old order: the most recent one counts as the latest use.
    return Object.fromEntries(old.map((code, i) => [code, { count: 1, last: old.length - i }]));
  } catch {
    return {};
  }
}

export function saveUsage(usage) {
  try {
    localStorage.setItem(USAGE_KEY, JSON.stringify(sanitizeUsage(usage)));
    localStorage.removeItem(OLD_RECENT_KEY);
  } catch { /* storage full or disabled */ }
}

export function recordUse(key) {
  const usage = loadUsage();
  usage[key] = { count: (usage[key]?.count || 0) + 1, last: Date.now() };
  saveUsage(usage);
}

export const sanitizeTone = (n) => (SKIN_TONES.includes(n) ? n : 0);

export function loadTone() {
  try { return sanitizeTone(Number(localStorage.getItem(TONE_KEY))); } catch { return 0; }
}

export function saveTone(n) {
  try { localStorage.setItem(TONE_KEY, String(sanitizeTone(n))); } catch { /* storage full or disabled */ }
}
