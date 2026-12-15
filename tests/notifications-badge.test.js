import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
vi.mock('../src/store/session.js', () => ({ api: () => ({ get }), streaming: () => ({ subscribe: () => () => {} }) }));

const { notificationsUnread, notificationsOpen, loadUnreadCount } = await import('../src/store/notifications.js');
const {
  desktopNotificationContent, desktopNotifications, shouldPopUp, DESKTOP_TYPES,
} = await import('../src/store/desktopNotifications.js');

beforeEach(() => {
  get.mockReset();
  notificationsUnread.set(0);
  notificationsOpen.set(0);
});

describe('unread badge on start', () => {
  it('uses the server count', async () => {
    get.mockResolvedValueOnce({ count: 7 });
    await loadUnreadCount();
    expect(get).toHaveBeenCalledWith('/api/v2/notifications/unread_count', { limit: 100, exclude_types: [] });
    expect(notificationsUnread.get()).toBe(7);
  });

  it('counts after the read marker on older servers', async () => {
    get.mockRejectedValueOnce(new Error('404'))
      .mockResolvedValueOnce({ notifications: { last_read_id: '5' } })
      .mockResolvedValueOnce([{ id: '8' }, { id: '7' }, { id: '6' }]);
    await loadUnreadCount();
    expect(get).toHaveBeenLastCalledWith('/api/v1/notifications', { since_id: '5', limit: 40, exclude_types: [] });
    expect(notificationsUnread.get()).toBe(3);
  });

  it('leaves the badge alone while a notifications column is open', async () => {
    notificationsOpen.set(1);
    await loadUnreadCount();
    expect(get).not.toHaveBeenCalled();
    expect(notificationsUnread.get()).toBe(0);
  });
});

describe('desktop notifications', () => {
  const bob = { id: '1', acct: 'bob@example.com', username: 'bob', display_name: 'Bob', avatar_static: 'a.png' };

  it('says who did what, with the post text, and opens the post', () => {
    const c = desktopNotificationContent({ id: '9', type: 'mention', account: bob, status: { id: '3', account: bob, content: '<p>Hello <b>there</b></p>', spoiler_text: '' } });
    expect(c).toEqual({ title: 'Bob 提及了你', body: 'Hello there', path: '/@bob@example.com/3' });
  });

  it('leaves custom emoji out of the name', () => {
    const fancy = { ...bob, display_name: 'Bob :blob: Smith', emojis: [{ shortcode: 'blob' }] };
    expect(desktopNotificationContent({ id: '9', type: 'follow', account: fancy }).title).toBe('Bob Smith 跟隨了你');
    expect(desktopNotificationContent({ id: '9', type: 'follow', account: { ...bob, display_name: ':blob:', emojis: [{ shortcode: 'blob' }] } }).title).toBe('bob 跟隨了你');
  });

  it('shows the content warning instead of hidden text, and the account for follows', () => {
    expect(desktopNotificationContent({ id: '9', type: 'favourite', account: bob, status: { id: '3', account: bob, content: '<p>secret</p>', spoiler_text: 'CW' } }).body).toBe('CW');
    expect(desktopNotificationContent({ id: '9', type: 'follow', account: bob })).toMatchObject({ body: '@bob@example.com', path: '/@bob@example.com' });
  });

  it('is off by default with every kind chosen, and needs permission', () => {
    expect(desktopNotifications.get().enabled).toBe(false);
    expect(DESKTOP_TYPES.every((type) => desktopNotifications.get().types[type])).toBe(true);
    const on = { enabled: true, types: { mention: true, favourite: false } };
    globalThis.Notification = { permission: 'granted' };
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    expect(shouldPopUp({ type: 'mention' }, on)).toBe(true);
    expect(shouldPopUp({ type: 'favourite' }, on)).toBe(false);
    globalThis.Notification = { permission: 'denied' };
    expect(shouldPopUp({ type: 'mention' }, on)).toBe(false);
    delete globalThis.Notification;
  });

  it('does not pop up while the page is in front', () => {
    globalThis.Notification = { permission: 'granted' };
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    expect(shouldPopUp({ type: 'mention' }, { enabled: true, types: { mention: true } })).toBe(false);
    delete globalThis.Notification;
  });
});
