import { describe, it, expect } from 'vitest';
import { sanitizeNotificationSettings, hiddenTypes, showsInColumn, playsSound } from '../src/store/notificationSettings.js';
import { groupKeyFor, groupedTypes } from '../src/store/notificationGroups.js';

describe('notification settings', () => {
  it('defaults like Mastodon: everything shown with sound, follows grouped, two tabs', () => {
    const s = sanitizeNotificationSettings(null);
    expect(s.highlightUnread).toBe(true);
    expect(s.allCategories).toBe(false);
    expect(s.groupFollows).toBe(true);
    expect(hiddenTypes(s)).toEqual([]);
    expect(showsInColumn('reblog', s)).toBe(true);
    expect(playsSound('mention', s)).toBe(true);
  });
  it('keeps hidden kinds out, quote edits with quotes', () => {
    const s = sanitizeNotificationSettings({ column: { reblog: false, quote: false }, sound: { mention: false } });
    expect(hiddenTypes(s)).toEqual(['reblog', 'quote', 'quoted_update']);
    expect(showsInColumn('quoted_update', s)).toBe(false);
    expect(playsSound('mention', s)).toBe(false);
  });
  it('leaves follows ungrouped when asked, even with the server group key', () => {
    const s = sanitizeNotificationSettings({ groupFollows: false });
    expect(groupedTypes(s)).toEqual(['favourite', 'reblog']);
  });
  it('groups follows by day by default', () => {
    expect(groupKeyFor({ id: '1', type: 'follow', created_at: '2026-12-15T01:00:00Z' })).toBe('follow-2026-12-15');
  });
});
