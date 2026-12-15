import { describe, it, expect, beforeEach } from 'vitest';
import { withOption, searchPath, SEARCH_OPTIONS } from '../src/components/SearchForm.jsx';
import { recentSearches, loadRecentSearches, addRecentSearch, removeRecentSearch, RECENT_MAX } from '../src/store/recentSearches.js';
import { sessionStore } from '../src/store/session.js';

describe('search box', () => {
  it('adds an operator at the end of the query', () => {
    expect(withOption('', 'has')).toBe('has:');
    expect(withOption('cats  ', 'from')).toBe('cats from:');
    expect(SEARCH_OPTIONS).toContain('language');
  });
  it('sends links, hashtags and words to the right page', () => {
    expect(searchPath('https://x.y/@bob/1')).toBe('/https://x.y/@bob/1');
    expect(searchPath('#貓')).toBe(`/tags/${encodeURIComponent('貓')}`);
    expect(searchPath('cats has:media')).toBe('/search?q=cats%20has%3Amedia');
  });
});

describe('recent searches', () => {
  const signIn = (id) => sessionStore.set((s) => ({ ...s, me: { id }, client: { origin: 'https://x.y' } }));
  beforeEach(() => { localStorage.clear(); signIn('1'); loadRecentSearches(); });
  it('keeps the newest first, once each, up to the limit', () => {
    ['a', 'b', 'a'].forEach(addRecentSearch);
    expect(recentSearches.get()).toEqual(['a', 'b']);
    for (let i = 0; i < 10; i++) addRecentSearch(`q${i}`);
    expect(recentSearches.get()).toHaveLength(RECENT_MAX);
    expect(recentSearches.get()[0]).toBe('q9');
  });
  it('removes one and keeps each account\'s apart', () => {
    addRecentSearch('mine');
    addRecentSearch('also');
    removeRecentSearch('mine');
    expect(recentSearches.get()).toEqual(['also']);
    signIn('2');
    loadRecentSearches();
    expect(recentSearches.get()).toEqual([]);
    signIn('1');
    loadRecentSearches();
    expect(recentSearches.get()).toEqual(['also']);
  });
});
