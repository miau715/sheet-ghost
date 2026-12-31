// Unicode emoji for the emoji picker, from emojibase-data (MIT) with names in the interface
// language (Unicode CLDR). Search also takes the English names and keywords and the Slack-style
// shortcodes (as Mastodon's picker, which searches in English). The data is only downloaded
// when the picker first opens.

/** Picker sections in order, with the emojibase group number each one shows. */
export const NATIVE_GROUPS = [
  { key: 'smileys', group: 0, icon: 'emojiSmileys' },
  { key: 'people', group: 1, icon: 'emojiPeople' },
  { key: 'nature', group: 3, icon: 'emojiNature' },
  { key: 'food', group: 4, icon: 'emojiFood' },
  { key: 'travel', group: 5, icon: 'emojiTravel' },
  { key: 'activities', group: 6, icon: 'emojiActivities' },
  { key: 'objects', group: 7, icon: 'emojiObjects' },
  { key: 'symbols', group: 8, icon: 'emojiSymbols' },
  { key: 'flags', group: 9, icon: 'flag' },
];

/** Skin tones 1–5 (0 = none), with a hand to show each on the tone button. */
export const SKIN_TONES = [0, 1, 2, 3, 4, 5];
export const TONE_SAMPLE = ['✋', '✋🏻', '✋🏼', '✋🏽', '✋🏾', '✋🏿'];

const SEARCH_MAX = 200;

/**
 * The newest emoji version this system draws in colour, so emojis it would show as empty
 * boxes or as separate pieces are left out. Without a canvas (tests), everything is kept.
 */
function supportedVersion(data) {
  let ctx;
  try { ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); } catch { ctx = null; }
  if (!ctx) return Infinity;
  const size = 20;
  ctx.canvas.width = size * 3;
  ctx.canvas.height = size * 1.5;
  ctx.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textBaseline = 'top';
  const base = ctx.measureText('😀').width;
  const draws = (emoji) => {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.fillStyle = '#000';
    ctx.fillText(emoji, 0, 0);
    // A sequence the font does not know comes out as two or more pictures side by side.
    if (ctx.measureText(emoji).width > base * 1.5) return false;
    const px = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data;
    for (let i = 0; i < px.length; i += 4) {
      // Any coloured pixel: a colour emoji, not a black "missing" box.
      if (px[i + 3] && (Math.abs(px[i] - px[i + 1]) > 20 || Math.abs(px[i + 1] - px[i + 2]) > 20)) return true;
    }
    return false;
  };
  const versions = [...new Set(data.map((e) => e.version))].filter((v) => v >= 11).sort((a, b) => b - a);
  for (const v of versions) {
    const sample = data.find((e) => e.version === v && e.group !== undefined && e.group !== 2);
    if (sample && draws(sample.emoji)) return v;
  }
  return 11;
}

/**
 * Turn emojibase data into picker sections. extra: more search words for each emoji, by its
 * hexcode (English names and keywords, shortcodes).
 */
export function prepareNative(data, maxVersion = Infinity, extra = null) {
  const sections = NATIVE_GROUPS.map((g) => ({ ...g, list: [] }));
  const byGroup = new Map(sections.map((s) => [s.group, s]));
  const byEmoji = new Map();
  [...data]
    .filter((e) => byGroup.has(e.group) && e.version <= maxVersion)
    .sort((a, b) => a.order - b.order)
    .forEach((e) => {
      const skins = e.skins
        ?.filter((s) => s.version <= maxVersion && typeof s.tone === 'number')
        .reduce((acc, s) => ({ ...acc, [s.tone]: s.emoji }), {});
      const item = {
        emoji: e.emoji,
        label: e.label,
        search: [e.label, ...(e.tags || []), ...(extra?.get(e.hexcode) || [])].join(' ').toLowerCase(),
        skins: skins && Object.keys(skins).length ? skins : null,
      };
      byGroup.get(e.group).list.push(item);
      byEmoji.set(e.emoji, item);
    });
  return { sections, byEmoji };
}

// Names and keywords in each interface language (static imports, so each is its own chunk).
const DATA = {
  'zh-TW': () => import('emojibase-data/zh-hant/data.json'),
  en: () => import('emojibase-data/en/data.json'),
  ja: () => import('emojibase-data/ja/data.json'),
};
const ENGLISH = () => import('emojibase-data/en/compact.json'); // names and keywords only
const SHORTCODES = () => import('emojibase-data/en/shortcodes/iamcal.json'); // Slack-style, as Mastodon's

/** Search words by hexcode: English names and keywords (other languages only), and shortcodes. */
export function searchWords(english, shortcodes) {
  const words = new Map();
  const add = (hexcode, list) => words.set(hexcode, [...(words.get(hexcode) || []), ...list]);
  for (const e of english || []) add(e.hexcode, [e.label, ...(e.tags || [])]);
  for (const [hexcode, codes] of Object.entries(shortcodes || {})) {
    add(hexcode, (Array.isArray(codes) ? codes : [codes]).flatMap((c) => [c, c.replace(/_/g, ' ')]));
  }
  return words;
}
const loading = new Map();
/** { sections, byEmoji } in the given language, loaded once per language. */
export function loadNativeEmojis(lang) {
  const key = DATA[lang] ? lang : 'en';
  if (!loading.has(key)) {
    loading.set(key, Promise.all([
      DATA[key](),
      key === 'en' ? null : ENGLISH(),
      SHORTCODES(),
    ]).then(([m, english, shortcodes]) => {
      const data = m.default;
      return prepareNative(data, supportedVersion(data), searchWords(english?.default, shortcodes.default));
    }).catch((e) => {
      loading.delete(key); // try again next time
      throw e;
    }));
  }
  return loading.get(key);
}

/** The emoji to insert for an item with the chosen skin tone. */
export const withTone = (item, tone) => (tone && item.skins?.[tone]) || item.emoji;

/** Native emojis whose name or keywords contain the query. */
export function searchNative(native, query) {
  const q = query.toLowerCase();
  const out = [];
  for (const s of native.sections) {
    for (const item of s.list) {
      if (item.search.includes(q)) out.push(item);
      if (out.length >= SEARCH_MAX) return out;
    }
  }
  return out;
}
