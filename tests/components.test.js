import { describe, it, expect } from 'vitest';
import { insertAtCaret } from '../src/lib/compose-utils.js';
import { groupEmojis, frequentItems } from '../src/components/EmojiPicker.jsx';
import { frequentCodes } from '../src/store/emojiUsage.js';
import { prepareNative, searchNative, searchWords, withTone } from '../src/lib/emoji-native.js';

describe('emoji insertion', () => {
  it('pads with spaces so the shortcode is recognised', () => {
    expect(insertAtCaret('hi', 2, 2, ':blob:')).toEqual({ text: 'hi :blob: ', caret: 10 });
    expect(insertAtCaret('', 0, 0, ':blob:')).toEqual({ text: ':blob: ', caret: 7 });
    expect(insertAtCaret('a b', 1, 1, ':x:')).toEqual({ text: 'a :x: b', caret: 5 });
    expect(insertAtCaret('replace me', 0, 7, ':x:')).toEqual({ text: ':x: me', caret: 3 });
  });
  it('inserts Unicode emoji as they are', () => {
    expect(insertAtCaret('hi there', 2, 2, '😀', { pad: false })).toEqual({ text: 'hi😀 there', caret: 4 });
  });
});

describe('emoji picker groups', () => {
  it('puts uncategorised first, then categories by name, hiding unlisted ones', () => {
    const emojis = [
      { shortcode: 'b', category: 'Zoo' },
      { shortcode: 'a' },
      { shortcode: 'c', category: 'Animals' },
      { shortcode: 'hidden', visible_in_picker: false },
    ];
    const groups = groupEmojis(emojis, 'Custom');
    expect(groups.map((g) => [g.name, g.list.map((e) => e.shortcode)])).toEqual([
      ['Custom', ['a']], ['Animals', ['c']], ['Zoo', ['b']],
    ]);
  });

  it('puts capitalised category names before lowercase ones, like Mastodon', () => {
    const names = ['animal', 'Rolling', 'blob', 'ACG', 'LOGO'].map((category, i) => ({ shortcode: `e${i}`, category }));
    expect(groupEmojis(names, 'Custom').map((g) => g.name)).toEqual(['ACG', 'LOGO', 'Rolling', 'animal', 'blob']);
  });

  it('mixes custom and Unicode emojis in the most used, skipping ones that are gone', () => {
    const blob = { shortcode: 'blob' };
    const smile = { emoji: '😀' };
    const items = frequentItems(['😀', 'gone', 'blob'], new Map([['blob', blob]]), new Map([['😀', smile]]));
    expect(items).toEqual([{ native: smile }, { custom: blob }]);
    expect(frequentItems(['😀', 'blob'], new Map([['blob', blob]]), null)).toEqual([{ custom: blob }]); // Unicode data not loaded yet
  });
});

describe('Unicode emoji', () => {
  const data = [
    { label: '揮手', emoji: '👋', group: 1, order: 2, version: 0.6, tags: ['再見'], skins: [{ emoji: '👋🏻', tone: 1, version: 1 }, { emoji: '👋🏿', tone: 5, version: 1 }] },
    { label: '笑臉', emoji: '😀', group: 0, order: 1, version: 1 },
    { label: '新東西', emoji: '🫨', group: 0, order: 3, version: 15 },
    { label: '膚色元件', emoji: '🏻', group: 2, order: 0, version: 1 },
    { label: '區域指標 A', emoji: '🇦', version: 0 },
  ];

  it('sorts into sections, leaving out components and emojis the system cannot draw', () => {
    const { sections, byEmoji } = prepareNative(data, 14);
    const nonEmpty = sections.filter((s) => s.list.length).map((s) => [s.key, s.list.map((e) => e.emoji)]);
    expect(nonEmpty).toEqual([['smileys', ['😀']], ['people', ['👋']]]);
    expect(byEmoji.has('🫨')).toBe(false);
  });

  it('finds by name or keyword, and applies a skin tone where there is one', () => {
    const native = prepareNative(data);
    expect(searchNative(native, '再見').map((e) => e.emoji)).toEqual(['👋']);
    // English names, keywords and shortcodes too, as Mastodon's picker searches in English.
    const words = searchWords([{ hexcode: '1F44B', label: 'waving hand', tags: ['bye'] }], { '1F600': 'grinning', '1F44B': ['wave'] });
    const both = prepareNative(data.map((e) => ({ ...e, hexcode: { '👋': '1F44B', '😀': '1F600' }[e.emoji] })), Infinity, words);
    expect(searchNative(both, 'bye').map((e) => e.emoji)).toEqual(['👋']);
    expect(searchNative(both, 'grinning').map((e) => e.emoji)).toEqual(['😀']);
    expect(searchNative(both, 'wave').map((e) => e.emoji)).toEqual(['👋']);
    expect(searchNative(both, '再見').map((e) => e.emoji)).toEqual(['👋']);
    const wave = native.byEmoji.get('👋');
    expect([withTone(wave, 0), withTone(wave, 5), withTone(wave, 3), withTone(native.byEmoji.get('😀'), 5)]).toEqual(['👋', '👋🏿', '👋', '😀']);
  });

  it('orders the most used by count, then by the latest use', () => {
    expect(frequentCodes({ a: { count: 1, last: 5 }, b: { count: 3, last: 1 }, c: { count: 1, last: 9 } })).toEqual(['b', 'c', 'a']);
    expect(frequentCodes({ a: { count: 1, last: 1 }, b: { count: 2, last: 1 } }, 1)).toEqual(['b']);
  });
});

import { tidyItems } from '../src/components/DropdownMenu.jsx';

describe('dropdown menu items', () => {
  it('collapses repeated, leading and trailing separators and drops hidden items', () => {
    const a = { label: 'a' };
    const b = { label: 'b' };
    expect(tidyItems([null, a, false, null, null, undefined, b, null])).toEqual([a, null, b]);
  });
});
