import { describe, it, expect } from 'vitest';
import { insertAtCaret } from '../src/lib/compose-utils.js';
import { groupEmojis, frequentCodes } from '../src/components/EmojiPicker.jsx';

describe('emoji insertion', () => {
  it('pads with spaces so the shortcode is recognised', () => {
    expect(insertAtCaret('hi', 2, 2, ':blob:')).toEqual({ text: 'hi :blob: ', caret: 10 });
    expect(insertAtCaret('', 0, 0, ':blob:')).toEqual({ text: ':blob: ', caret: 7 });
    expect(insertAtCaret('a b', 1, 1, ':x:')).toEqual({ text: 'a :x: b', caret: 5 });
    expect(insertAtCaret('replace me', 0, 7, ':x:')).toEqual({ text: ':x: me', caret: 3 });
  });
});

describe('emoji picker groups', () => {
  it('puts the most used first, uncategorised next, then categories by name, hiding unlisted ones', () => {
    const emojis = [
      { shortcode: 'b', category: 'Zoo' },
      { shortcode: 'a' },
      { shortcode: 'c', category: 'Animals' },
      { shortcode: 'hidden', visible_in_picker: false },
    ];
    const groups = groupEmojis(emojis, ['c', 'gone'], 'Custom');
    expect(groups.map((g) => [g.name, g.list.map((e) => e.shortcode)])).toEqual([
      [null, ['c']], ['Custom', ['a']], ['Animals', ['c']], ['Zoo', ['b']],
    ]);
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
