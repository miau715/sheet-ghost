import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseLinkHeader, buildQuery } from '../src/api/client.js';
import { normalizeServer, pkceChallenge } from '../src/api/auth.js';
import { streamKey } from '../src/api/streaming.js';
import { countChars, tokenAtCaret, insertSuggestion } from '../src/lib/compose-utils.js';
import { renderContent, emojifyText, htmlToText } from '../src/lib/html.js';
import { matchRoute } from '../src/lib/router.js';
import { sanitizeLayout, sameColumn, DEFAULT_LAYOUT } from '../src/store/layout.js';
import { hasMessage } from '../src/lib/i18n.js';
import { obfuscatedCount } from '../src/lib/format.js';

describe('api client helpers', () => {
  it('parses Link headers', () => {
    const links = parseLinkHeader('<https://x.y/api/v1/timelines/home?max_id=1>; rel="next", <https://x.y/api/v1/timelines/home?min_id=9>; rel="prev"');
    expect(links.next).toBe('https://x.y/api/v1/timelines/home?max_id=1');
    expect(links.prev).toBe('https://x.y/api/v1/timelines/home?min_id=9');
    expect(parseLinkHeader(null)).toEqual({});
  });
  it('builds query strings with arrays and skips empty values', () => {
    expect(buildQuery({ a: 1, b: undefined, c: '', types: ['mention', 'poll'] })).toBe('?a=1&types%5B%5D=mention&types%5B%5D=poll');
    expect(buildQuery({})).toBe('');
  });
  it('keys streams by name and params', () => {
    expect(streamKey('user')).toBe('user');
    expect(streamKey('hashtag', { tag: 'cats' })).toBe('hashtag?tag=cats');
  });
});

describe('auth helpers', () => {
  it('normalises server input', () => {
    expect(normalizeServer('mastodon.social')).toBe('https://mastodon.social');
    expect(normalizeServer(' https://example.com/about ')).toBe('https://example.com');
    expect(normalizeServer('@me@example.org')).toBe('https://example.org');
    expect(normalizeServer('')).toBe(null);
  });
  it('computes the RFC 7636 S256 challenge', async () => {
    // Test vector from RFC 7636 appendix B.
    expect(await pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });
});

describe('compose helpers', () => {
  it('counts URLs as 23 characters and remote mentions as the local part', () => {
    expect(countChars('hello')).toBe(5);
    expect(countChars('see https://example.com/a/very/long/path?with=query')).toBe(4 + 23);
    expect(countChars('@alice@example.social hi')).toBe('@alice hi'.length);
    expect(countChars('😀😀')).toBe(2);
  });
  it('finds the autocomplete token at the caret', () => {
    expect(tokenAtCaret('hi @al', 6)).toEqual({ kind: 'account', query: 'al', start: 3, end: 6 });
    expect(tokenAtCaret('#ca', 3)).toMatchObject({ kind: 'hashtag', query: 'ca' });
    expect(tokenAtCaret('x :bl', 5)).toMatchObject({ kind: 'emoji', query: 'bl' });
    expect(tokenAtCaret('mail@x', 6)).toBe(null);
    expect(tokenAtCaret('time 10:30', 10)).toBe(null);
  });
  it('inserts a suggestion', () => {
    const token = tokenAtCaret('hi @al', 6);
    expect(insertSuggestion('hi @al', token, '@alice@x.y')).toEqual({ text: 'hi @alice@x.y ', caret: 14 });
  });
});

describe('html', () => {
  it('removes scripts and event handlers', () => {
    const html = renderContent('<p>hi<script>alert(1)</script><img src=x onerror="alert(1)"></p>');
    expect(html).not.toMatch(/script|onerror/);
  });
  it('rewrites mentions and hashtags to app routes and external links to new tabs', () => {
    const html = renderContent(
      '<p><a href="https://x.y/@bob" class="u-url mention">@bob</a> <a href="https://x.y/tags/cats" class="mention hashtag">#<span>cats</span></a> <a href="https://e.com">e</a></p>',
      { mentions: [{ url: 'https://x.y/@bob', acct: 'bob@x.y' }], tags: [{ name: 'cats' }] },
    );
    expect(html).toContain('href="#/@bob@x.y"');
    expect(html).toContain('href="#/tags/cats"');
    expect(html).toContain('target="_blank"');
  });
  it('drops javascript: links', () => {
    expect(renderContent('<a href="javascript:alert(1)">x</a>')).not.toContain('javascript');
  });
  it('replaces custom emoji shortcodes outside tags only', () => {
    const emojis = [{ shortcode: 'blob', url: 'https://x.y/blob.png' }];
    expect(emojifyText('hi :blob: <b>', emojis)).toBe('hi <img class="custom-emoji" src="https://x.y/blob.png" alt=":blob:" title=":blob:" draggable="false"> &lt;b&gt;');
    expect(renderContent('<a href="https://e.com/:blob:">:blob:</a>', { emojis })).toContain('href="https://e.com/:blob:"');
  });
  it('converts html to text', () => {
    expect(htmlToText('<p>a<br>b</p><p>c</p>')).toBe('a\nb\n\nc');
  });
});

describe('router', () => {
  const routes = [
    { path: '/@:acct', type: 'account' },
    { path: '/@:acct/media', type: 'media' },
    { path: '/@:acct/:statusId', type: 'status' },
    { path: '/tags/:tag', type: 'hashtag' },
  ];
  it('matches account, status and hashtag paths', () => {
    expect(matchRoute(routes, '/@bob@x.y')).toMatchObject({ route: { type: 'account' }, params: { acct: 'bob@x.y' } });
    expect(matchRoute(routes, '/@bob/media').route.type).toBe('media');
    expect(matchRoute(routes, '/@bob/123')).toMatchObject({ route: { type: 'status' }, params: { statusId: '123' } });
    expect(matchRoute(routes, '/tags/%E8%B2%93?x=1')).toMatchObject({ params: { tag: '貓' }, query: { x: '1' } });
    expect(matchRoute(routes, '/nope')).toBe(null);
  });
  it('does not match when a parameter is not a single path segment', () => {
    const lists = [{ path: '/lists/:listId', type: 'list' }];
    expect(matchRoute(lists, '/lists/42')).toMatchObject({ params: { listId: '42' } });
    // Decoded, these would point an API request at another path.
    expect(matchRoute(lists, '/lists/..%2Fstatuses%2F1')).toBe(null);
    expect(matchRoute(lists, '/lists/1%3Fx=')).toBe(null);
    expect(matchRoute(lists, '/lists/1%23x')).toBe(null);
    expect(matchRoute(lists, '/lists/..')).toBe(null);
    expect(matchRoute(lists, '/lists/a%5Cb')).toBe(null);
    expect(matchRoute(routes, '/@..%2F..%2Fx/1')).toBe(null);
    expect(matchRoute(routes, '/@bob/1%2F..%2F2')).toBe(null);
    // A malformed escape is not a match either, instead of an error.
    expect(matchRoute(lists, '/lists/%E0%A4%A')).toBe(null);
  });
});

describe('layout', () => {
  it('falls back to the default layout on bad data', () => {
    expect(sanitizeLayout(null)).toEqual(DEFAULT_LAYOUT);
    expect(DEFAULT_LAYOUT.panels.right).toEqual([]); // first use: Mastodon 5, left panel only
    expect(DEFAULT_LAYOUT.panels.left.map((b) => b.type)[0]).toBe('server');
    const l = sanitizeLayout({ mode: 'weird', columns: [{ type: 'home' }, null, { nope: 1 }] });
    expect(l.mode).toBe('single');
    expect(l.columns).toHaveLength(1);
    expect(l.columns[0].id).toBeTruthy();
  });
  it('treats hashtag columns case-insensitively and lists by id', () => {
    expect(sameColumn({ type: 'hashtag', params: { tag: 'Cats' } }, { type: 'hashtag', params: { tag: 'cats' } })).toBe(true);
    expect(sameColumn({ type: 'list', params: { listId: '1' } }, { type: 'list', params: { listId: '2' } })).toBe(false);
    expect(sameColumn({ type: 'home', params: {} }, { type: 'home', params: { showReblogs: false } })).toBe(true);
  });
});

describe('format', () => {
  it('obfuscates reply counts', () => {
    expect(obfuscatedCount(0)).toBe('');
    expect(obfuscatedCount(1)).toBe('1');
    expect(obfuscatedCount(5)).toBe('1+');
  });
});

describe('i18n', () => {
  function files(dir) {
    return readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? files(p) : /\.jsx?$/.test(f) ? [p] : [];
    });
  }
  it('has a message for every literal key used in the source', () => {
    const missing = [];
    for (const f of files('src')) {
      const src = readFileSync(f, 'utf8');
      for (const m of src.matchAll(/\bt\('([a-zA-Z]+\.[\w.]+)'/g)) if (!hasMessage(m[1])) missing.push(`${f}: ${m[1]}`);
      for (const m of src.matchAll(/key: '([a-zA-Z]+\.[\w.]+)'/g)) if (!hasMessage(m[1])) missing.push(`${f}: ${m[1]}`);
    }
    expect(missing).toEqual([]);
  });
  it('has messages for dynamic keys', () => {
    const dynamic = [
      ...['public', 'unlisted', 'private', 'direct'].flatMap((v) => [`visibility.${v}`, `visibility.${v}.hint`]),
      ...['all', 'mention', 'favourite', 'reblog', 'poll', 'status', 'follow'].map((k) => `notifications.filter.${k}`),
      ...['spam', 'legal', 'violation', 'other'].flatMap((c) => [`report.category.${c}`, `report.category.${c}.hint`]),
      'account.followers', 'account.following', 'notification.accepted', 'notification.rejected',
      ...['layout', 'appearance', 'backup', 'languages'].map((f) => `login.feature.${f}`),
    ];
    expect(dynamic.filter((k) => !hasMessage(k))).toEqual([]);
  });
});
