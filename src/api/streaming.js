// One multiplexed WebSocket to the server's streaming API.
// Columns call subscribe(stream, params, handler); identical subscriptions share one server-side stream.
// After the connection drops and comes back, every handler gets the event RECONNECTED: what
// arrived meanwhile was never streamed, so lists fetch it themselves.

export const RECONNECTED = 'sg.reconnected';

export function streamKey(stream, params = {}) {
  const extra = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  return extra ? `${stream}?${extra}` : stream;
}

export function createStreaming({ baseUrl, token }) {
  const subs = new Map(); // key -> { stream, params, handlers:Set }
  let ws = null;
  let retry = 0;
  let closed = false;
  let timer = null;
  let opened = false; // connected at least once: the next open is a reconnection

  function send(type, sub) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type, stream: sub.stream, ...sub.params }));
    }
  }

  function connect() {
    if (closed || ws) return;
    const url = `${baseUrl.replace(/^http/, 'ws')}/api/v1/streaming`;
    ws = new WebSocket(url, token);
    ws.onopen = () => {
      retry = 0;
      subs.forEach((sub) => send('subscribe', sub));
      if (opened) subs.forEach((sub) => sub.handlers.forEach((h) => h(RECONNECTED, null)));
      opened = true;
    };
    ws.onmessage = (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }
      if (!msg.event || !Array.isArray(msg.stream)) return;
      let payload = msg.payload;
      if (typeof payload === 'string' && msg.event !== 'delete') {
        try { payload = JSON.parse(payload); } catch { /* keep string */ }
      }
      const [stream, value] = msg.stream;
      const params = {};
      if (stream === 'hashtag' || stream === 'hashtag:local') params.tag = value;
      if (stream === 'list') params.list = value;
      const sub = subs.get(streamKey(stream, params));
      if (sub) sub.handlers.forEach((h) => h(msg.event, payload));
    };
    ws.onclose = () => {
      ws = null;
      if (closed || subs.size === 0) return;
      const delay = Math.min(30000, 1000 * 2 ** retry++);
      timer = setTimeout(connect, delay);
    };
  }

  function subscribe(stream, params, handler) {
    const key = streamKey(stream, params);
    let sub = subs.get(key);
    if (!sub) {
      sub = { stream, params: params || {}, handlers: new Set() };
      subs.set(key, sub);
      send('subscribe', sub);
    }
    sub.handlers.add(handler);
    connect();
    return () => {
      sub.handlers.delete(handler);
      if (sub.handlers.size === 0) {
        subs.delete(key);
        send('unsubscribe', sub);
      }
    };
  }

  function close() {
    closed = true;
    clearTimeout(timer);
    if (ws) ws.close();
  }

  return { subscribe, close };
}
