import { describe, it, expect } from 'vitest';
import { sessionStore, serverAtLeast } from '../src/store/session.js';

const withVersion = (version) => sessionStore.set((s) => ({ ...s, instance: version === undefined ? null : { version } }));

describe('serverAtLeast', () => {
  it('compares major, minor and patch', () => {
    withVersion('4.4.2');
    expect(serverAtLeast('4.4')).toBe(true);
    expect(serverAtLeast('4.3.9')).toBe(true);
    expect(serverAtLeast('4.4.3')).toBe(false);
    expect(serverAtLeast('4.5')).toBe(false);
    withVersion('10.0.0');
    expect(serverAtLeast('4.5')).toBe(true);
  });
  it('ignores what follows the numbers', () => {
    withVersion('4.3.0+glitch');
    expect(serverAtLeast('4.3')).toBe(true);
    expect(serverAtLeast('4.4')).toBe(false);
    withVersion('4.5.0-beta.2');
    expect(serverAtLeast('4.5')).toBe(true);
  });
  it('treats an unknown version as new enough', () => {
    withVersion(undefined);
    expect(serverAtLeast('4.4')).toBe(true);
  });
});

describe('editProfileUrl', async () => {
  const { editProfileUrl } = await import('../src/app/AccountHeader.jsx');
  it('opens the web app editor from Mastodon 5, the settings page before', () => {
    sessionStore.set((s) => ({ ...s, client: { origin: 'https://example.social' }, instance: { version: '5.0.3' } }));
    expect(editProfileUrl()).toBe('https://example.social/profile/edit');
    withVersion('4.5.2');
    expect(editProfileUrl()).toBe('https://example.social/settings/profile');
  });
});
