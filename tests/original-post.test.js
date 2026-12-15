import { describe, it, expect } from 'vitest';
import { postOfPath, postOfAppUrl, appBase } from '../src/lib/router.js';
import { visitorTarget, replaceAppPostUrls, appPostUrlsIn } from '../src/store/originalPost.js';

const app = (path) => `${appBase()}#${path}`;

describe('posts of this app', () => {
  it('reads server, handle and id from a post path', () => {
    expect(postOfPath('/g0v.social/@poga/117791211385702606')).toEqual({ server: 'g0v.social', acct: 'poga', statusId: '117791211385702606' });
    expect(postOfPath('/G0v.Social/@poga@other.net/5')).toEqual({ server: 'g0v.social', acct: 'poga@other.net', statusId: '5' });
    expect(postOfPath('/https://x.y/@bob/123')).toEqual({ url: 'https://x.y/@bob/123' });
  });
  it('leaves profiles and other pages alone', () => {
    expect(postOfPath('/g0v.social/@poga')).toBe(null);
    expect(postOfPath('/g0v.social/@poga/media')).toBe(null);
    expect(postOfPath('/g0v.social/@poga/followers')).toBe(null);
    expect(postOfPath('/@poga/123')).toBe(null);
    expect(postOfPath('/lists/42')).toBe(null);
    expect(postOfPath('/https://x.y/@bob')).toBe(null);
    expect(postOfPath('/https://www.youtube.com/@channel')).toBe(null);
  });
  it('reads full addresses of this app only', () => {
    expect(postOfAppUrl(app('/g0v.social/@poga/1'))).toEqual({ server: 'g0v.social', acct: 'poga', statusId: '1' });
    expect(postOfAppUrl('https://elsewhere.example/#/g0v.social/@poga/1')).toBe(null);
    expect(postOfAppUrl(app('/g0v.social/@poga'))).toBe(null);
  });
});

/** A fake server: which requests answer and with what. */
function fakeServer({ instance = true, status = null } = {}) {
  return () => ({
    get: async (path) => {
      if (path.startsWith('/api/v2/instance') || path.startsWith('/api/v1/instance')) {
        if (instance) return { domain: 'x' };
        throw new Error('not mastodon');
      }
      if (path.startsWith('/api/v1/statuses/') && status) return status;
      throw Object.assign(new Error('nope'), { status: 404 });
    },
  });
}

describe('where a visitor is sent', () => {
  const post = { server: 'g0v.social', acct: 'poga', statusId: '42' };
  it('to the post\'s own address', async () => {
    expect(await visitorTarget(post, fakeServer({ status: { url: 'https://other.net/@poga/9' } }))).toBe('https://other.net/@poga/9');
  });
  it('to the server\'s page for it when the post cannot be read', async () => {
    expect(await visitorTarget(post, fakeServer())).toBe('https://g0v.social/@poga/42');
  });
  it('nowhere when the server is not a Mastodon server', async () => {
    expect(await visitorTarget(post, fakeServer({ instance: false, status: { url: 'https://x.y/1' } }))).toBe(null);
    expect(await visitorTarget({ url: 'https://evil.example/@a/1' }, fakeServer({ instance: false }))).toBe(null);
  });
  it('only to http(s) addresses', async () => {
    expect(await visitorTarget(post, fakeServer({ status: { url: 'javascript:alert(1)' } }))).toBe('https://g0v.social/@poga/42');
    expect(await visitorTarget({ url: 'https://x.y/@bob/1' }, fakeServer())).toBe('https://x.y/@bob/1');
  });
});

describe('original addresses in a post being written', () => {
  const a = app('/g0v.social/@poga/1');
  const b = app('/g0v.social/@poga/2');
  const c = app('/https://x.y/@bob/3');
  const lookup = async (p) => (p.url ? p.url : p.statusId === '2' ? null : `https://orig.example/@poga/${p.statusId}`);
  it('finds each address once, without the punctuation after it', () => {
    expect(appPostUrlsIn(`see ${a}. and ${a}, ${app('/g0v.social/@poga')}`)).toEqual([a]);
  });
  it('replaces several, keeps undone ones and unknown ones', async () => {
    const text = `one ${a}\ntwo ${b}\nthree ${c} again ${a}`;
    const r = await replaceAppPostUrls(text, { lookup });
    expect(r.text).toBe(`one https://orig.example/@poga/1\ntwo ${b}\nthree https://x.y/@bob/3 again https://orig.example/@poga/1`);
    expect(r.replaced.map(([u]) => u).sort()).toEqual([a, c].sort());
    const kept = await replaceAppPostUrls(text, { keep: [a], lookup });
    expect(kept.text).toContain(a);
    expect(kept.text).toContain('https://x.y/@bob/3');
  });
  it('leaves the text alone when a lookup fails', async () => {
    const r = await replaceAppPostUrls(`x ${a}`, { lookup: async () => { throw new Error('down'); } });
    expect(r.text).toBe(`x ${a}`);
  });
});
