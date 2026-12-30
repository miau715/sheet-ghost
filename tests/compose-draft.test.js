import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { sessionStore } from '../src/store/session.js';
import {
  composeStore, composeVisible, hasDraft, openComposer, resetCompose, setComposeDialogOpener,
  setComposePrompts, startFromSource, startMention, startReply,
} from '../src/store/compose.js';

const initial = sessionStore.get();
const asked = [];
let answer = { replaceDraft: true, newPostWithDraft: 'keep' };
const write = (text) => composeStore.set((s) => ({ ...s, text }));

beforeEach(() => {
  setComposeDialogOpener(() => {});
  sessionStore.set({ ...initial, status: 'ready', me: { id: 'me' } });
  resetCompose();
  asked.length = 0;
  setComposePrompts({
    replaceDraft: async () => { asked.push('replace'); return answer.replaceDraft; },
    newPostWithDraft: async () => { asked.push('newPost'); return answer.newPostWithDraft; },
  });
});
afterEach(() => { sessionStore.set(initial); composeVisible.set(0); });

describe('compose drafts', () => {
  it('counts only what was written or added since the form opened', async () => {
    expect(hasDraft()).toBe(false);
    await startReply({ id: '1', visibility: 'public', account: { id: 'a', acct: 'alice' }, mentions: [] });
    expect(composeStore.get().text).toBe('@alice ');
    expect(hasDraft()).toBe(false); // the mention it starts with
    write('@alice hello');
    expect(hasDraft()).toBe(true);
    await startFromSource({ id: '9', visibility: 'public', content: '<p>hi</p>' }, { text: 'hi' }, { edit: true, replace: true });
    expect(hasDraft()).toBe(false); // an edit not changed yet
  });

  it('asks before another post replaces a draft, and keeps it when told to', async () => {
    write('half written');
    answer.replaceDraft = false;
    await startMention({ acct: 'bob' });
    expect(asked).toEqual(['replace']);
    expect(composeStore.get().text).toBe('half written');
    answer.replaceDraft = true;
    await startMention({ acct: 'bob' });
    expect(composeStore.get().text).toBe('@bob ');
  });

  it('does not ask without a draft', async () => {
    await startMention({ acct: 'bob' });
    expect(asked).toEqual([]);
  });

  it('"New post" with a draft asks: keep it, or start again', async () => {
    write('half written');
    answer.newPostWithDraft = 'keep';
    await openComposer();
    expect(composeStore.get().text).toBe('half written');
    answer.newPostWithDraft = null; // closed without choosing
    await openComposer();
    expect(composeStore.get().text).toBe('half written');
    answer.newPostWithDraft = 'discard';
    await openComposer();
    expect(composeStore.get().text).toBe('');
    expect(asked).toEqual(['newPost', 'newPost', 'newPost']);
  });

  it('"New post" with the form on screen only focuses it', async () => {
    write('half written');
    composeVisible.set(1);
    await openComposer();
    expect(asked).toEqual([]);
    expect(composeStore.get().text).toBe('half written');
  });
});
