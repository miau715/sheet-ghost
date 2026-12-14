// Emoji picker: the most used emojis, the server's custom emojis, then Unicode emojis by
// category. Tabs at the top jump to a section; the skin tone applies to Unicode emojis that
// have tones. onPick({ text, pad }) — pad: surround with spaces (custom emoji shortcodes need it).
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { TextInput } from './Form.jsx';
import { IconButton } from './Button.jsx';
import { t } from '../lib/i18n.js';
import { loadNativeEmojis, searchNative, withTone, NATIVE_GROUPS, SKIN_TONES, TONE_SAMPLE } from '../lib/emoji-native.js';
import './EmojiPicker.css';

// How often each emoji was picked: { key: { count, last } }, saved in the browser.
// key: a custom emoji's shortcode, or a Unicode emoji without skin tone.
const USAGE_KEY = 'sg.emojiUsage';
const OLD_RECENT_KEY = 'sg.recentEmojis'; // before: only the order of the last ones picked
const TONE_KEY = 'sg.emojiTone';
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

/** Keys by how often they were used (ties: the most recent first). */
export function frequentCodes(usage, max = FREQUENT_MAX) {
  return Object.entries(usage)
    .sort(([, a], [, b]) => b.count - a.count || b.last - a.last)
    .slice(0, max)
    .map(([code]) => code);
}

function recordUse(key) {
  const usage = loadUsage();
  usage[key] = { count: (usage[key]?.count || 0) + 1, last: Date.now() };
  const kept = Object.fromEntries(frequentCodes(usage, USAGE_KEEP).map((code) => [code, usage[code]]));
  try {
    localStorage.setItem(USAGE_KEY, JSON.stringify(kept));
    localStorage.removeItem(OLD_RECENT_KEY);
  } catch { /* ignore */ }
}

const loadTone = () => {
  const n = Number(localStorage.getItem(TONE_KEY));
  return SKIN_TONES.includes(n) ? n : 0;
};

/** Group the server's custom emojis by category (uncategorised first). */
export function groupEmojis(emojis, uncategorized) {
  const visible = emojis.filter((e) => e.visible_in_picker !== false);
  const cats = new Map();
  visible.forEach((e) => {
    const name = e.category || uncategorized;
    if (!cats.has(name)) cats.set(name, []);
    cats.get(name).push(e);
  });
  return [...cats.keys()]
    .sort((a, b) => (a === uncategorized ? -1 : b === uncategorized ? 1 : a.localeCompare(b)))
    .map((name) => ({ key: `c:${name}`, name, list: cats.get(name) }));
}

/** The most used emojis that still exist: custom ones by shortcode, Unicode ones by emoji. */
export function frequentItems(keys, customByCode, nativeByEmoji) {
  return keys
    .map((k) => (customByCode.has(k) ? { custom: customByCode.get(k) } : nativeByEmoji?.has(k) ? { native: nativeByEmoji.get(k) } : null))
    .filter(Boolean);
}

function CustomItem({ emoji, onPick }) {
  return (
    <button type="button" class="emoji-picker__item" title={`:${emoji.shortcode}:`} aria-label={`:${emoji.shortcode}:`} onClick={() => onPick(emoji)}>
      <img class="emoji-picker__image" src={emoji.static_url || emoji.url} alt="" loading="lazy" draggable="false" />
    </button>
  );
}

function NativeItem({ item, tone, onPick }) {
  const emoji = withTone(item, tone);
  return (
    <button type="button" class="emoji-picker__item" title={item.label} aria-label={item.label} onClick={() => onPick(item)}>
      <span class="emoji-picker__native" aria-hidden="true">{emoji}</span>
    </button>
  );
}

export function EmojiPicker({ emojis, onPick }) {
  const [query, setQuery] = useState('');
  const [native, setNative] = useState(null);
  const [failed, setFailed] = useState(false);
  const [tone, setTone] = useState(loadTone);
  const [toneOpen, setToneOpen] = useState(false);
  const [active, setActive] = useState('frequent');
  const scrollRef = useRef(null);

  useEffect(() => {
    let live = true;
    loadNativeEmojis().then((n) => live && setNative(n), () => live && setFailed(true));
    return () => { live = false; };
  }, []);

  const custom = useMemo(() => groupEmojis(emojis, t('emoji.custom')), [emojis]);
  const customByCode = useMemo(() => new Map(custom.flatMap((g) => g.list).map((e) => [e.shortcode, e])), [custom]);
  const frequent = useMemo(() => frequentItems(frequentCodes(loadUsage()), customByCode, native?.byEmoji), [customByCode, native]);

  const pickCustom = (e) => {
    recordUse(e.shortcode);
    onPick({ text: `:${e.shortcode}:`, pad: true });
  };
  const pickNative = (item) => {
    recordUse(item.emoji);
    onPick({ text: withTone(item, tone), pad: false });
  };
  const chooseTone = (n) => {
    setTone(n);
    setToneOpen(false);
    try { localStorage.setItem(TONE_KEY, String(n)); } catch { /* ignore */ }
  };

  const drawItem = (x) => (x.custom
    ? <CustomItem key={`c:${x.custom.shortcode}`} emoji={x.custom} onPick={pickCustom} />
    : <NativeItem key={`n:${x.native.emoji}`} item={x.native} tone={tone} onPick={pickNative} />);

  // Sections: [{ key, title, icon?, items: [{ custom } | { native }] }]
  const q = query.trim().toLowerCase().replace(/^:|:$/g, '');
  let sections;
  if (q) {
    const items = [
      ...[...customByCode.values()].filter((e) => e.shortcode.toLowerCase().includes(q)).map((e) => ({ custom: e })),
      ...(native ? searchNative(native, q).map((n) => ({ native: n })) : []),
    ];
    sections = [{ key: 'results', title: t('emoji.results'), items }];
  } else {
    sections = [
      { key: 'frequent', title: t('emoji.frequent'), icon: 'emojiFrequent', items: frequent },
      ...custom.map((g, i) => ({ key: g.key, title: g.name, icon: i === 0 ? 'emojiCustom' : null, items: g.list.map((e) => ({ custom: e })) })),
      ...(native?.sections || []).map((s) => ({ key: s.key, title: t(`emoji.group.${s.key}`), icon: s.icon, items: s.list.map((n) => ({ native: n })) })),
    ].filter((s) => s.items.length);
  }

  // Tabs: one per section with an icon (all custom categories share the first one's tab).
  const tabs = q ? [] : [
    ...sections.filter((s) => s.icon && (s.key === 'frequent' || s.key.startsWith('c:'))),
    ...(native ? NATIVE_GROUPS.map((g) => ({ key: g.key, title: t(`emoji.group.${g.key}`), icon: g.icon })) : []),
  ];
  const sectionTab = (key) => (key.startsWith('c:') ? custom[0] && custom[0].key : key);
  const jump = (key) => {
    const el = scrollRef.current?.querySelector(`[data-section="${CSS.escape(key)}"]`);
    if (el) scrollRef.current.scrollTop = el.offsetTop;
    setActive(key);
  };
  const onScroll = () => {
    const box = scrollRef.current;
    let current = null;
    for (const el of box.querySelectorAll('[data-section]')) {
      if (el.offsetTop - box.scrollTop <= 1) current = el.dataset.section;
      else break;
    }
    if (current) setActive(sectionTab(current));
  };

  return (
    <div class="emoji-picker">
      {tabs.length > 0 && (
        <div class="emoji-picker__tabs">
          {tabs.map((tab) => (
            <IconButton key={tab.key} icon={tab.icon} label={tab.title} active={active === tab.key} aria-current={active === tab.key ? 'true' : undefined} filledWhenActive={false} onClick={() => jump(tab.key)} />
          ))}
        </div>
      )}
      <div class="emoji-picker__search">
        <TextInput icon="search" value={query} onInput={setQuery} placeholder={t('emoji.search')} aria-label={t('emoji.search')} className="emoji-picker__search-input" />
        <button type="button" class="emoji-picker__tone" aria-label={t('emoji.skinTone')} title={t('emoji.skinTone')} aria-expanded={toneOpen} onClick={() => setToneOpen((v) => !v)}>
          <span class="emoji-picker__native" aria-hidden="true">{TONE_SAMPLE[tone]}</span>
        </button>
      </div>
      {toneOpen && (
        <div class="emoji-picker__tones" role="radiogroup" aria-label={t('emoji.skinTone')}>
          {SKIN_TONES.map((n) => (
            <button key={n} type="button" role="radio" aria-checked={tone === n} aria-label={t(`emoji.tone.${n}`)} title={t(`emoji.tone.${n}`)} class={`emoji-picker__item${tone === n ? ' is-active' : ''}`} onClick={() => chooseTone(n)}>
              <span class="emoji-picker__native" aria-hidden="true">{TONE_SAMPLE[n]}</span>
            </button>
          ))}
        </div>
      )}
      <div class="emoji-picker__scroll" ref={scrollRef} onScroll={onScroll}>
        {sections.map((s) => (
          <section key={s.key} class="emoji-picker__group" data-section={s.key}>
            <h3 class="emoji-picker__heading">{s.title}</h3>
            <div class="emoji-picker__grid">{s.items.map(drawItem)}</div>
          </section>
        ))}
        {q && sections[0].items.length === 0 && native && <p class="emoji-picker__empty">{t('emoji.noResults')}</p>}
        {!native && !failed && <p class="emoji-picker__empty">{t('emoji.loading')}</p>}
        {failed && <p class="emoji-picker__empty">{t('emoji.loadFailed')}</p>}
      </div>
    </div>
  );
}
