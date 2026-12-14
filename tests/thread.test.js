import { describe, it, expect } from 'vitest';
import { orderDescendants } from '../src/columns/StatusColumn.jsx';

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
