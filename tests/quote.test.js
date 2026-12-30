import { describe, it, expect, afterEach } from 'vitest';
import { quoteAbility, quoteVisibilities } from '../src/lib/quote.js';
import { sessionStore, supportsQuotes } from '../src/store/session.js';
import { composeStore, setComposeDialogOpener, setComposePrompts, startQuote, startFromSource, resetCompose } from '../src/store/compose.js';

const post = (over = {}) => ({ id: '1', visibility: 'public', quote_approval: { automatic: ['public'], manual: [], current_user: 'automatic' }, ...over });
const initial = sessionStore.get();
afterEach(() => { sessionStore.set(initial); resetCompose(); });

describe('who may quote a post', () => {
  it('follows the server: automatic quotes, manual asks the author', () => {
    expect(quoteAbility(post())).toEqual({ can: true, manual: false });
    expect(quoteAbility(post({ quote_approval: { automatic: [], manual: ['public'], current_user: 'manual' } }))).toEqual({ can: true, manual: true });
  });
  it('treats denied and unknown alike, saying when only followers may', () => {
    expect(quoteAbility(post({ quote_approval: { automatic: ['followers'], manual: [], current_user: 'denied' } }))).toEqual({ can: false, reason: 'followers' });
    expect(quoteAbility(post({ quote_approval: { automatic: [], manual: [], current_user: 'unknown' } }))).toEqual({ can: false, reason: 'denied' });
    expect(quoteAbility(post({ quote_approval: undefined }))).toEqual({ can: false, reason: 'denied' });
  });
  it('never quotes private mentions', () => {
    expect(quoteAbility(post({ visibility: 'direct' }))).toEqual({ can: false, reason: 'direct' });
  });
  it('keeps a quote of a followers-only post followers-only', () => {
    expect(quoteVisibilities(post({ visibility: 'private' }))).toEqual(['private']);
    expect(quoteVisibilities(post({ visibility: 'unlisted' }))).toBe(null);
  });
});

describe('quoting from the compose form', () => {
  it('needs Mastodon API version 7', () => {
    sessionStore.set({ ...initial, instance: { api_versions: { mastodon: 6 } } });
    expect(supportsQuotes()).toBe(false);
    sessionStore.set({ ...initial, instance: { api_versions: { mastodon: 7 } } });
    expect(supportsQuotes()).toBe(true);
  });
  it('starts a new post with the quote when there is no draft, followers-only for a followers-only post', async () => {
    setComposeDialogOpener(() => {});
    sessionStore.set({ ...initial, status: 'ready', me: { id: 'me' }, preferences: { 'posting:default:visibility': 'public' } });
    await startQuote(post());
    expect(composeStore.get()).toMatchObject({ quote: { id: '1' }, text: '', visibility: 'public' });
    await startQuote(post({ id: '2', visibility: 'private' })); // the untouched quote is no draft
    expect(composeStore.get()).toMatchObject({ quote: { id: '2' }, visibility: 'private' });
  });
  it('adds the quote to a draft, and takes only one', async () => {
    setComposeDialogOpener(() => {});
    const notices = [];
    setComposePrompts({ notice: (kind) => notices.push(kind) });
    sessionStore.set({ ...initial, status: 'ready', me: { id: 'me' } });
    composeStore.set({ ...composeStore.get(), text: 'my draft' });
    await startQuote(post());
    expect(composeStore.get()).toMatchObject({ quote: { id: '1' }, text: 'my draft' });
    await startQuote(post({ id: '2' }));
    expect(composeStore.get().quote.id).toBe('1');
    expect(notices).toEqual(['oneQuote']);
  });
  it('keeps the quoted post when editing or redrafting', async () => {
    setComposeDialogOpener(() => {});
    sessionStore.set({ ...initial, status: 'ready', me: { id: 'me' } });
    const quoted = post({ id: 'q' });
    await startFromSource({ id: '9', visibility: 'public', content: '<p>hi</p>', quote: { state: 'accepted', quoted_status: quoted } }, { text: 'hi' }, { edit: true });
    expect(composeStore.get()).toMatchObject({ editId: '9', quote: { id: 'q' } });
    await startFromSource({ id: '9', visibility: 'public', content: '<p>hi</p>', quote: { state: 'revoked', quoted_status: null } }, { text: 'hi' });
    expect(composeStore.get().quote).toBe(null);
  });
});
