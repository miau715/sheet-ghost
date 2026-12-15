import { describe, it, expect } from 'vitest';
import { orderDescendants, threadLinks } from '../src/columns/StatusColumn.jsx';

describe('thread ordering', () => {
  it('orders replies depth-first', () => {
    const list = [
      { id: 'b', in_reply_to_id: 'root' },
      { id: 'c', in_reply_to_id: 'root' },
      { id: 'b1', in_reply_to_id: 'b' },
      { id: 'x', in_reply_to_id: 'missing' },
    ];
    expect(orderDescendants('root', list)).toEqual(['b', 'b1', 'c', 'x']);
  });
});

describe('threadLinks', () => {
  const parent = { a2: 'a1', main: 'a2', r1: 'main', r2: 'r1', r3: 'main' };
  const links = threadLinks(['a1', 'a2', 'main', 'r1', 'r2', 'r3'], 'main', (id) => parent[id]);
  it('joins each post to the reply right after it', () => {
    expect(links.get('a1')).toEqual({ prev: false, next: true });
    expect(links.get('a2')).toEqual({ prev: true, next: true });
    expect(links.get('r1')).toEqual({ prev: false, next: true });
    expect(links.get('r2')).toEqual({ prev: true, next: false });
  });
  it('draws nothing out of the open post, nor between unrelated replies', () => {
    expect(links.get('main')).toEqual({ prev: true, next: false });
    expect(links.get('r3')).toEqual({ prev: false, next: false });
  });
});
