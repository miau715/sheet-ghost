import { describe, it, expect, afterEach } from 'vitest';
import { matchRoute, isServerHost, setPathServer, statusPath, accountPath, serverOrigin, profileAcctOfHref, pathOfMastodonUrl, isMastodonPostUrl, originalUrl } from '../src/lib/router.js';
import { ROUTES } from '../src/app/columns.js';
import { localAccountPath } from '../src/columns/RemoteColumn.jsx';

afterEach(() => setPathServer(null));

describe('server-prefixed paths', () => {
  it('finds the profile a link opens, for the account hover card', () => {
    setPathServer('example.social');
    expect(profileAcctOfHref(`#${accountPath('bob')}`)).toBe('bob');
    expect(profileAcctOfHref(`#${accountPath('bob@other.net')}`)).toBe('bob@other.net');
    expect(profileAcctOfHref('#/@bob')).toBe('bob');
    expect(profileAcctOfHref('#/other.net/@carol')).toBe('carol@other.net');
    expect(profileAcctOfHref('#/example.social/@bob/123')).toBe(null);
    expect(profileAcctOfHref('#/example.social/@bob/followers')).toBe(null);
    expect(profileAcctOfHref('#/tags/cats')).toBe(null);
  });
  it('tells server names from handles and words', () => {
    expect(isServerHost('mastodon.social')).toBe(true);
    expect(isServerHost('localhost:4000')).toBe(true);
    expect(isServerHost('a.b.example:443')).toBe(true);
    expect(isServerHost('@bob')).toBe(false);
    expect(isServerHost('lists')).toBe(false);
    expect(isServerHost('x..y')).toBe(false);
  });
  it('matches profile and post pages with a server in front', () => {
    expect(matchRoute(ROUTES, '/Example.Social/@bob/123')).toMatchObject({ route: { type: 'status' }, params: { server: 'example.social', acct: 'bob', statusId: '123' } });
    expect(matchRoute(ROUTES, '/example.social/@bob@other.net')).toMatchObject({ route: { type: 'account' }, params: { server: 'example.social', acct: 'bob@other.net' } });
    expect(matchRoute(ROUTES, '/example.social/@bob/media')).toMatchObject({ route: { params: { tab: 'media' } } });
    expect(matchRoute(ROUTES, '/example.social/@bob/followers').route.type).toBe('followers');
    // Old paths without a server still work, and other pages are unaffected.
    expect(matchRoute(ROUTES, '/@bob/123').route.type).toBe('status');
    expect(matchRoute(ROUTES, '/lists/42').route.type).toBe('list');
    expect(matchRoute(ROUTES, '/notifications/requests/5').route.type).toBe('notification_request');
  });
  it('builds paths that start with the current server', () => {
    setPathServer('example.social');
    expect(statusPath({ id: '9', account: { acct: 'bob@other.net' } })).toBe('/example.social/@bob@other.net/9');
    expect(accountPath({ acct: 'bob' }, '/followers')).toBe('/example.social/@bob/followers');
    setPathServer(null);
    expect(statusPath({ id: '9', account: { acct: 'bob' } })).toBe('/@bob/9');
  });
});

describe('another server\'s paths', () => {
  it('turns a profile on another server into a handle on this one', () => {
    setPathServer('mine.example');
    expect(localAccountPath({ server: 'other.net', acct: 'bob', rest: '/media' }, 'mine.example')).toBe('/mine.example/@bob@other.net/media');
    expect(localAccountPath({ server: 'other.net', acct: 'carol@third.org', rest: '' }, 'mine.example')).toBe('/mine.example/@carol@third.org');
    expect(localAccountPath({ server: 'other.net', acct: 'me@mine.example', rest: '' }, 'mine.example')).toBe('/mine.example/@me');
  });
  it('knows the original address', () => {
    expect(originalUrl({ server: 'other.net', acct: 'bob', statusId: '7', rest: '' })).toBe('https://other.net/@bob/7');
    expect(originalUrl({ server: 'other.net', acct: 'bob', rest: '/media' })).toBe('https://other.net/@bob/media');
    expect(serverOrigin('localhost:4000')).toBe('http://localhost:4000');
  });
});

describe('Mastodon web addresses', () => {
  it('become paths a guest can read', () => {
    expect(pathOfMastodonUrl('https://Other.net/@bob/123')).toBe('/other.net/@bob/123');
    expect(pathOfMastodonUrl('https://other.net/@bob@third.org/123')).toBe('/other.net/@bob@third.org/123');
    expect(pathOfMastodonUrl('https://other.net/users/bob/statuses/123')).toBe('/other.net/@bob/123');
    expect(pathOfMastodonUrl('https://other.net/@bob')).toBe('/other.net/@bob');
    expect(pathOfMastodonUrl('https://misskey.io/notes/9abc')).toBe(null);
    expect(pathOfMastodonUrl('https://other.net/@bob/media')).toBe(null);
    expect(pathOfMastodonUrl('javascript:alert(1)')).toBe(null);
  });
  it('tells links to posts from other links', () => {
    expect(isMastodonPostUrl('https://other.net/@bob/123')).toBe(true);
    expect(isMastodonPostUrl('https://other.net/users/bob/statuses/123')).toBe(true);
    expect(isMastodonPostUrl('https://www.youtube.com/@channel')).toBe(false);
    expect(isMastodonPostUrl('https://medium.com/@writer/a-story-1a2b3c')).toBe(false);
  });
});
