// Unread notification badge, fed by the user stream while no notifications column is on screen.
import { createStore } from '../lib/store.js';
import { streaming } from './session.js';

export const notificationsUnread = createStore(0);
/** Number of notification columns currently mounted. */
export const notificationsOpen = createStore(0);

export function watchNotifications() {
  return streaming().subscribe('user', {}, (event) => {
    if (event === 'notification' && notificationsOpen.get() === 0) {
      notificationsUnread.set((n) => n + 1);
    }
  });
}
