import { useMemo, useState } from 'preact/hooks';
import { TextInput } from './Form.jsx';
import { t } from '../lib/i18n.js';
import './EmojiPicker.css';

// How often each emoji was picked: { shortcode: { count, last } }, saved in the browser.
const USAGE_KEY = 'sg.emojiUsage';
const OLD_RECENT_KEY = 'sg.recentEmojis'; // before: only the order of the last ones picked
const FREQUENT_MAX = 16;
const USAGE_KEEP = 200; // emojis remembered; the least used are forgotten first

function loadUsage() {
  try {
    const saved = JSON.parse(localStorage.getItem(USAGE_KEY));
    if (saved && typeof saved === 'object') return saved;
    const old = JSON.parse(localStorage.getItem(OLD_RECENT_KEY)) || [];
    // Keep the old order: the most recent one counts as the latest use.
    return Object.fromEntries(old.map((code, i) => [code, { count: 1, last: old.length - i }]));
  } catch {
    return {};
  }
}

/** Shortcodes by how often they were used (ties: the most recent first). */
export function frequentCodes(usage, max = FREQUENT_MAX) {
  return Object.entries(usage)
    .sort(([, a], [, b]) => b.count - a.count || b.last - a.last)
    .slice(0, max)
    .map(([code]) => code);
}

function recordUse(shortcode) {
  const usage = loadUsage();
  usage[shortcode] = { count: (usage[shortcode]?.count || 0) + 1, last: Date.now() };
  const kept = Object.fromEntries(frequentCodes(usage, USAGE_KEEP).map((code) => [code, usage[code]]));
  try {
    localStorage.setItem(USAGE_KEY, JSON.stringify(kept));
    localStorage.removeItem(OLD_RECENT_KEY);
  } catch { /* ignore */ }
}

/** Group the server's custom emojis by category, with the most used ones first. */
export function groupEmojis(emojis, frequent, uncategorized) {
  const visible = emojis.filter((e) => e.visible_in_picker !== false);
  const byCode = new Map(visible.map((e) => [e.shortcode, e]));
  const groups = [];
  const top = frequent.map((c) => byCode.get(c)).filter(Boolean);
  if (top.length) groups.push({ key: 'frequent', name: null, list: top });
  const cats = new Map();
  visible.forEach((e) => {
    const name = e.category || uncategorized;
    if (!cats.has(name)) cats.set(name, []);
    cats.get(name).push(e);
  });
  [...cats.keys()]
    .sort((a, b) => (a === uncategorized ? -1 : b === uncategorized ? 1 : a.localeCompare(b)))
    .forEach((name) => groups.push({ key: `c:${name}`, name, list: cats.get(name) }));
  return groups;
}

/** Picker for the server's custom emojis. onPick(emoji) */
export function EmojiPicker({ emojis, onPick }) {
  const [query, setQuery] = useState('');
  const groups = useMemo(() => groupEmojis(emojis, frequentCodes(loadUsage()), t('emoji.custom')), [emojis]);
  const q = query.trim().toLowerCase().replace(/^:|:$/g, '');
  const shown = q
    ? [{ key: 'results', name: t('emoji.results'), list: groups.flatMap((g) => (g.key === 'frequent' ? [] : g.list)).filter((e) => e.shortcode.toLowerCase().includes(q)) }]
    : groups;

  const pick = (e) => {
    recordUse(e.shortcode);
    onPick(e);
  };

  return (
    <div class="emoji-picker">
      <TextInput icon="search" value={query} onInput={setQuery} placeholder={t('emoji.search')} aria-label={t('emoji.search')} />
      <div class="emoji-picker__scroll">
        {!emojis.length && <p class="emoji-picker__empty">{t('emoji.none')}</p>}
        {emojis.length > 0 && shown.every((g) => !g.list.length) && <p class="emoji-picker__empty">{t('emoji.noResults')}</p>}
        {shown.filter((g) => g.list.length).map((g) => (
          <section key={g.key} class="emoji-picker__group">
            <h3 class="emoji-picker__heading">{g.name ?? t('emoji.frequent')}</h3>
            <div class="emoji-picker__grid">
              {g.list.map((e) => (
                <button key={e.shortcode} type="button" class="emoji-picker__item" title={`:${e.shortcode}:`} aria-label={`:${e.shortcode}:`} onClick={() => pick(e)}>
                  <img class="emoji-picker__image" src={e.static_url || e.url} alt="" loading="lazy" draggable="false" />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
