import { useMemo, useState } from 'preact/hooks';
import { TextInput } from './Form.jsx';
import { t } from '../lib/i18n.js';
import './EmojiPicker.css';

const RECENT_KEY = 'sg.recentEmojis';
const RECENT_MAX = 16;

function loadRecent() {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch { return []; }
}

function saveRecent(shortcode) {
  const next = [shortcode, ...loadRecent().filter((s) => s !== shortcode)].slice(0, RECENT_MAX);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* ignore */ }
}

/** Group the server's custom emojis by category, with recently used ones first. */
export function groupEmojis(emojis, recentCodes, uncategorized) {
  const visible = emojis.filter((e) => e.visible_in_picker !== false);
  const byCode = new Map(visible.map((e) => [e.shortcode, e]));
  const groups = [];
  const recent = recentCodes.map((c) => byCode.get(c)).filter(Boolean);
  if (recent.length) groups.push({ key: 'recent', name: null, list: recent });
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
  const groups = useMemo(() => groupEmojis(emojis, loadRecent(), t('emoji.custom')), [emojis]);
  const q = query.trim().toLowerCase().replace(/^:|:$/g, '');
  const shown = q
    ? [{ key: 'results', name: t('emoji.results'), list: groups.flatMap((g) => (g.key === 'recent' ? [] : g.list)).filter((e) => e.shortcode.toLowerCase().includes(q)) }]
    : groups;

  const pick = (e) => {
    saveRecent(e.shortcode);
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
            <h3 class="emoji-picker__heading">{g.name ?? t('emoji.recent')}</h3>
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
