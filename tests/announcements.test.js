import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/store/session.js', () => ({ api: () => ({}), streaming: () => ({ subscribe: () => () => {} }) }));
const { applyReaction } = await import('../src/store/announcements.js');

describe('announcement reactions', () => {
  const base = [{ name: '👍', count: 2, me: false }];
  it('adds to an existing reaction and marks it mine', () => {
    expect(applyReaction(base, '👍', true, 1)).toEqual([{ name: '👍', count: 3, me: true }]);
  });
  it('creates a new reaction, with the custom emoji images', () => {
    expect(applyReaction(base, 'blob', true, 1, { url: 'u' })).toEqual([...base, { name: 'blob', count: 1, me: true, url: 'u' }]);
  });
  it('drops a reaction nobody has any more', () => {
    expect(applyReaction([{ name: '👍', count: 1, me: true }], '👍', false, -1)).toEqual([]);
  });
  it('leaves "me" alone for other people’s reactions from the stream', () => {
    expect(applyReaction([{ name: '👍', count: 1, me: true }], '👍', undefined, 2)).toEqual([{ name: '👍', count: 3, me: true }]);
  });
});
