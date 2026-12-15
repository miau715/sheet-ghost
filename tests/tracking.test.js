import { describe, it, expect } from 'vitest';
import { withoutTracking } from '../src/lib/tracking.js';
import { urlsIn } from '../src/lib/compose-utils.js';

describe('tracking parameters', () => {
  it('removes Facebook sharing parameters and keeps the ones that pick the post', () => {
    expect(withoutTracking('https://www.facebook.com/share/p/1AbCd/?mibextid=WC7FNe')).toBe('https://www.facebook.com/share/p/1AbCd/');
    expect(withoutTracking('https://www.facebook.com/permalink.php?story_fbid=123&id=456&__cft__[0]=AZX&__tn__=%2CO%2CP-R&rdid=abc'))
      .toBe('https://www.facebook.com/permalink.php?story_fbid=123&id=456');
    expect(withoutTracking('https://m.facebook.com/photo.php?fbid=1&set=a.2&ref=sharing')).toBe('https://m.facebook.com/photo.php?fbid=1&set=a.2');
  });
  it('removes utm_ and click ids anywhere, keeps the rest as written', () => {
    expect(withoutTracking('https://news.example/a?id=7&utm_source=fb&utm_medium=social&fbclid=IwAR0x#top')).toBe('https://news.example/a?id=7#top');
    expect(withoutTracking('https://shop.example/?q=a+b%20c&gclid=1')).toBe('https://shop.example/?q=a+b%20c');
  });
  it('removes site-specific ones only on that site', () => {
    expect(withoutTracking('https://youtu.be/abc?si=xyz&t=42')).toBe('https://youtu.be/abc?t=42');
    expect(withoutTracking('https://x.com/a/status/1?s=20&t=abc')).toBe('https://x.com/a/status/1');
    expect(withoutTracking('https://example.org/page?si=1&t=2&ref=3')).toBe('https://example.org/page?si=1&t=2&ref=3');
  });
  it('leaves addresses without tracking alone', () => {
    expect(withoutTracking('https://example.org/a?b=1')).toBe('https://example.org/a?b=1');
    expect(withoutTracking('https://example.org/a')).toBe('https://example.org/a');
    expect(withoutTracking('not a url')).toBe('not a url');
  });
  it('finds addresses in text without the punctuation after them', () => {
    expect(urlsIn('看這個 https://a.example/x?utm_source=1。還有(https://b.example/y), https://a.example/x?utm_source=1'))
      .toEqual(['https://a.example/x?utm_source=1', 'https://b.example/y']);
  });
});
