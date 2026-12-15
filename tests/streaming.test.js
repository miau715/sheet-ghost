import { describe, it, expect, vi, afterEach } from 'vitest';
import { createStreaming, RECONNECTED } from '../src/api/streaming.js';

class FakeSocket {
  static OPEN = 1;
  static all = [];
  constructor() { this.readyState = 0; this.sent = []; FakeSocket.all.push(this); }
  send(m) { this.sent.push(JSON.parse(m)); }
  close() { this.onclose?.(); }
  open() { this.readyState = 1; this.onopen?.(); }
}

describe('streaming reconnection', () => {
  const realSocket = globalThis.WebSocket;
  afterEach(() => { globalThis.WebSocket = realSocket; vi.useRealTimers(); FakeSocket.all = []; });

  it('tells handlers when the connection comes back, not on the first open', () => {
    vi.useFakeTimers();
    globalThis.WebSocket = FakeSocket;
    const s = createStreaming({ baseUrl: 'https://example.social', token: 't' });
    const events = [];
    s.subscribe('user', {}, (e) => events.push(e));
    FakeSocket.all[0].open();
    expect(events).toEqual([]);
    FakeSocket.all[0].close();
    vi.advanceTimersByTime(1000);
    FakeSocket.all[1].open();
    expect(events).toEqual([RECONNECTED]);
    expect(FakeSocket.all[1].sent).toEqual([{ type: 'subscribe', stream: 'user' }]);
    s.close();
  });
});
