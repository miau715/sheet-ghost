import { describe, it, expect } from 'vitest';
import { groupFromNotification, groupKeyFor, mergeOlder, mergeNewer, isAfter } from '../src/store/notificationGroups.js';

const n = (id, type, account, statusId, extra = {}) => ({
  id, type, created_at: '2026-12-14T10:00:00Z', account: { id: account }, status: statusId ? { id: statusId } : null, ...extra,
});

describe('notification groups', () => {
  it('uses the server group key when present, else groups favourites/boosts by post', () => {
    expect(groupKeyFor(n('1', 'favourite', 'a', 's1', { group_key: 'favourite-s1-123' }))).toBe('favourite-s1-123');
    expect(groupKeyFor(n('1', 'favourite', 'a', 's1'))).toBe('favourite-s1');
    expect(groupKeyFor(n('1', 'reblog', 'a', 's1'))).toBe('reblog-s1');
    expect(groupKeyFor(n('1', 'mention', 'a', 's1'))).toBe('ungrouped-1');
    expect(groupKeyFor(n('1', 'follow', 'a'))).toBe('follow-2026-12-14');
  });

  it('groups a v1 page: three favourites of one post become one group with three actors', () => {
    const page = [n('5', 'favourite', 'c', 's1'), n('4', 'mention', 'x', 's9'), n('3', 'favourite', 'b', 's1'), n('2', 'favourite', 'a', 's1')]
      .map(groupFromNotification);
    const list = mergeOlder([], page);
    expect(list.map((g) => g.group_key)).toEqual(['favourite-s1', 'ungrouped-4']);
    expect(list[0]).toMatchObject({ notifications_count: 3, sample_account_ids: ['c', 'b', 'a'], most_recent_notification_id: '5' });
  });

  it('merges a group continuing on the next page', () => {
    const first = mergeOlder([], [groupFromNotification(n('5', 'favourite', 'c', 's1'))]);
    const next = mergeOlder(first, [{ ...groupFromNotification(n('2', 'favourite', 'a', 's1')), notifications_count: 4 }]);
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ notifications_count: 5, sample_account_ids: ['c', 'a'], most_recent_notification_id: '5' });
  });

  it('moves a group to the top when a new notification for it streams in', () => {
    const list = mergeOlder([], [n('9', 'mention', 'x', 's9'), n('5', 'favourite', 'a', 's1')].map(groupFromNotification));
    const next = mergeNewer(list, groupFromNotification(n('10', 'favourite', 'b', 's1')));
    expect(next.map((g) => g.group_key)).toEqual(['favourite-s1', 'ungrouped-9']);
    expect(next[0]).toMatchObject({ notifications_count: 2, sample_account_ids: ['b', 'a'], most_recent_notification_id: '10' });
  });

  it('does not repeat an actor who favourited twice', () => {
    const next = mergeNewer([groupFromNotification(n('5', 'favourite', 'a', 's1'))], groupFromNotification(n('6', 'favourite', 'a', 's1')));
    expect(next[0].sample_account_ids).toEqual(['a']);
  });

  it('compares numeric ids for unread markers', () => {
    expect(isAfter('110', '99')).toBe(true);
    expect(isAfter('99', '110')).toBe(false);
    expect(isAfter('5', null)).toBe(false);
  });
});
