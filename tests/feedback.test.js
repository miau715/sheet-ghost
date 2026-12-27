import { describe, expect, it, vi } from 'vitest';
import { parseReport, projectFor, rawEmail, reportText, turnstilePassed, MESSAGE_MAX, SUBJECT_MAX } from '../worker/src/feedback.js';

vi.mock('../src/store/session.js', () => ({ api: () => ({ get: vi.fn() }), streaming: () => ({ subscribe: () => () => {} }) }));
const { debugInfo, isEmail } = await import('../src/store/feedback.js');

const ok = { type: 'bug', subject: ' 按鈕\n壞了 ', message: ' 點了沒反應 ', contact: 'me@example.com', debug: { a: 1 }, token: 't' };

describe('feedback worker', () => {
  it('accepts a well-formed report and trims it', () => {
    expect(parseReport(ok)).toMatchObject({ type: 'bug', subject: '按鈕 壞了', message: '點了沒反應', contact: 'me@example.com', token: 't' });
    expect(parseReport({ ...ok, debug: null }).debugText).toBe('');
  });

  it('rejects bad reports', () => {
    expect(parseReport(null)).toBe(null);
    expect(parseReport({ ...ok, type: 'spam' })).toBe(null);
    expect(parseReport({ ...ok, message: '   ' })).toBe(null);
    expect(parseReport({ ...ok, subject: undefined })).toBe(null);
    expect(parseReport({ ...ok, subject: '  ' })).toBe(null);
    expect(parseReport({ ...ok, subject: 'x'.repeat(SUBJECT_MAX + 1) })).toBe(null);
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

  it('finds the project by origin', () => {
    const projects = { 'https://a.example': { name: ' A ' }, 'https://b.example': { name: 'B', to: 'b@x.y' }, 'https://c.example': {} };
    expect(projectFor(projects, 'https://a.example')).toEqual({ name: 'A', to: null });
    expect(projectFor(projects, 'https://b.example')).toEqual({ name: 'B', to: 'b@x.y' });
    expect(projectFor(JSON.stringify(projects), 'https://b.example')).toEqual({ name: 'B', to: 'b@x.y' });
    expect(projectFor(projects, 'https://c.example')).toBe(null);
    expect(projectFor(projects, 'https://a.example/')).toBe(null);
    expect(projectFor(projects, 'toString')).toBe(null);
    expect(projectFor(projects, null)).toBe(null);
    expect(projectFor(undefined, 'https://a.example')).toBe(null);
    expect(projectFor('not json', 'https://a.example')).toBe(null);
  });

  it('accepts a Turnstile answer only for the host that sent the report', () => {
    expect(turnstilePassed({ success: true, hostname: 'a.example' }, 'https://a.example')).toBe(true);
    expect(turnstilePassed({ success: true, hostname: 'localhost' }, 'http://localhost:5173')).toBe(true);
    expect(turnstilePassed({ success: true, hostname: 'b.example' }, 'https://a.example')).toBe(false);
    expect(turnstilePassed({ success: false, hostname: 'a.example' }, 'https://a.example')).toBe(false);
    expect(turnstilePassed({}, 'https://a.example')).toBe(false);
  });

  it('builds a UTF-8 email that decodes back to the report', () => {
    const { subject, body } = reportText(parseReport(ok), 'Sheet Ghost');
    expect(subject).toBe('[Sheet Ghost 問題回報] 按鈕 壞了');
    const raw = rawEmail({ from: 'feedback@sksp.diy', fromName: 'Sheet Ghost', to: 'hello@sksp.diy', subject, body, replyTo: 'me@example.com', date: new Date(Date.UTC(2026, 11, 15, 1, 2, 3)), id: 'abc' });
    const [head, content] = raw.split('\r\n\r\n');
    expect(head).toContain('Reply-To: <me@example.com>');
    expect(head).toContain(`From: =?UTF-8?B?${btoa('Sheet Ghost')}?= <feedback@sksp.diy>`);
    expect(head).toContain('Message-ID: <abc@sksp.diy>');
    expect(head).toContain('Date: Tue, 15 Dec 2026 01:02:03 +0000');
    const decode = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
    expect(decode(head.match(/Subject: =\?UTF-8\?B\?(.+)\?=/)[1])).toBe(subject);
    expect(content.split('\r\n').every((line) => line.length <= 76)).toBe(true);
    expect(decode(content.replace(/\r\n/g, ''))).toBe(body);
  });

  it('splits a long subject into encoded-words of at most 75 characters', () => {
    const subject = `[Sheet Ghost 許願] ${'希望可以加入更多的佈景主題'.repeat(5)}`;
    const raw = rawEmail({ from: 'f@x.y', fromName: 'X', to: 't@x.y', subject, body: 'b' });
    const head = raw.split('\r\n\r\n')[0];
    const lines = head.slice(head.indexOf('Subject:')).split('\r\n');
    const folded = [lines[0], ...lines.slice(1).filter((l) => l.startsWith(' '))];
    const words = folded.map((l) => l.replace(/^(Subject:)? /, ''));
    expect(words.length).toBeGreaterThan(1);
    expect(words.every((w) => /^=\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=$/.test(w) && w.length <= 75)).toBe(true);
    const decode = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
    expect(words.map((w) => decode(w.slice(10, -2))).join('')).toBe(subject);
  });

  it('adds Reply-To only for an email address', () => {
    const raw = rawEmail({ from: 'f@x.y', fromName: 'X', to: 't@x.y', subject: 's', body: 'b', replyTo: '@me@mastodon.social' });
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
