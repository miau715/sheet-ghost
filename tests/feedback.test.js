import { describe, expect, it, vi } from 'vitest';
import { allowedOrigins, parseReport, rawEmail, reportText, MESSAGE_MAX } from '../worker/src/feedback.js';

vi.mock('../src/store/session.js', () => ({ api: () => ({ get: vi.fn() }), streaming: () => ({ subscribe: () => () => {} }) }));
const { debugInfo, isEmail } = await import('../src/store/feedback.js');

const ok = { type: 'bug', message: ' 按鈕壞了 ', contact: 'me@example.com', debug: { a: 1 }, token: 't' };

describe('feedback worker', () => {
  it('accepts a well-formed report and trims it', () => {
    expect(parseReport(ok)).toMatchObject({ type: 'bug', message: '按鈕壞了', contact: 'me@example.com', token: 't' });
    expect(parseReport({ ...ok, debug: null }).debugText).toBe('');
  });

  it('rejects bad reports', () => {
    expect(parseReport(null)).toBe(null);
    expect(parseReport({ ...ok, type: 'spam' })).toBe(null);
    expect(parseReport({ ...ok, message: '   ' })).toBe(null);
    expect(parseReport({ ...ok, message: 'x'.repeat(MESSAGE_MAX + 1) })).toBe(null);
    expect(parseReport({ ...ok, token: '' })).toBe(null);
    expect(parseReport({ ...ok, debug: 'text' })).toBe(null);
    expect(parseReport({ ...ok, debug: { big: 'x'.repeat(5000) } })).toBe(null);
  });

  it('takes only an email address as the contact, or none', () => {
    expect(parseReport({ ...ok, contact: '' }).contact).toBe('');
    expect(parseReport({ ...ok, contact: ' me@example.com ' }).contact).toBe('me@example.com');
    expect(parseReport({ ...ok, contact: '@bob@mastodon.social' })).toBe(null);
    expect(parseReport({ ...ok, contact: 'bob' })).toBe(null);
    expect(isEmail('me@example.com')).toBe(true);
    expect(isEmail('@bob@mastodon.social')).toBe(false);
    expect(isEmail('me@localhost')).toBe(false);
  });

  it('reads the allowed origins', () => {
    expect(allowedOrigins(' https://a.example , https://b.example,')).toEqual(['https://a.example', 'https://b.example']);
    expect(allowedOrigins(undefined)).toEqual([]);
  });

  it('builds a UTF-8 email that decodes back to the report', () => {
    const { subject, body } = reportText(parseReport(ok));
    expect(subject).toBe('[Sheet Ghost 問題回報] 按鈕壞了');
    const raw = rawEmail({ from: 'feedback@sksp.diy', to: 'hello@sksp.diy', subject, body, replyTo: 'me@example.com', date: new Date(Date.UTC(2026, 11, 15, 1, 2, 3)), id: 'abc' });
    const [head, content] = raw.split('\r\n\r\n');
    expect(head).toContain('Reply-To: <me@example.com>');
    expect(head).toContain('Message-ID: <abc@sksp.diy>');
    expect(head).toContain('Date: Tue, 15 Dec 2026 01:02:03 +0000');
    const decode = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
    expect(decode(head.match(/Subject: =\?UTF-8\?B\?(.+)\?=/)[1])).toBe(subject);
    expect(content.split('\r\n').every((line) => line.length <= 76)).toBe(true);
    expect(decode(content.replace(/\r\n/g, ''))).toBe(body);
  });

  it('adds Reply-To only for an email address', () => {
    const raw = rawEmail({ from: 'f@x.y', to: 't@x.y', subject: 's', body: 'b', replyTo: '@me@mastodon.social' });
    expect(raw).not.toContain('Reply-To');
  });
});

describe('feedback debug info', () => {
  it('has no account or server details', () => {
    localStorage.setItem('sg.session', JSON.stringify({ origin: 'https://secret.example', token: 'tok' }));
    const text = JSON.stringify(debugInfo());
    expect(text).not.toContain('secret.example');
    expect(text).not.toContain('tok"');
    expect(debugInfo()).toHaveProperty('layout.mode');
  });
});
