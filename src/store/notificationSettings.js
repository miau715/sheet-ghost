// How notifications are shown here: which kinds appear in the notifications column, which
// play a sound, whether follows are grouped, whether unread ones are highlighted and whether
// the column shows every category tab. Like the options of Mastodon's notification settings
// that its web app keeps for itself; saved in this browser. (Which kinds pop up as desktop
// notifications is in desktopNotifications.js; the server's filtering policy is on the server.)
import { createStore } from '../lib/store.js';

const KEY = 'sg.notificationSettings';

/** Kinds of notification, in the order the settings list them. */
export const NOTIFICATION_TYPES = ['follow', 'follow_request', 'favourite', 'mention', 'reblog', 'quote', 'poll', 'status', 'update'];
/** Kinds only moderators and administrators get. */
export const ADMIN_TYPES = ['admin.sign_up', 'admin.report'];
const ALL_TYPES = [...NOTIFICATION_TYPES, ...ADMIN_TYPES];

/** Types that follow another one's settings: an edit of a post that quotes you goes with quotes. */
const SETTING_OF = { quoted_update: 'quote' };
export const settingType = (type) => SETTING_OF[type] || type;

const flags = (raw, on) => Object.fromEntries(ALL_TYPES.map((type) => [type, raw?.[type] === undefined ? on : raw[type] === true]));

export function sanitizeNotificationSettings(raw) {
  return {
    highlightUnread: raw?.highlightUnread !== false,
    allCategories: raw?.allCategories === true, // like Mastodon: only "All" and "Mentions" unless turned on
    groupFollows: raw?.groupFollows !== false,
    column: flags(raw?.column, true),
    sound: flags(raw?.sound, true),
  };
}

function load() {
  try { return sanitizeNotificationSettings(JSON.parse(localStorage.getItem(KEY))); } catch { return sanitizeNotificationSettings(null); }
}

export const notificationSettings = createStore(load());
notificationSettings.subscribe((s) => {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or disabled */ }
});

export function setNotificationSetting(key, value) {
  notificationSettings.set((s) => ({ ...s, [key]: value }));
}
/** part: column | sound */
export function setNotificationTypeSetting(part, type, on) {
  notificationSettings.set((s) => ({ ...s, [part]: { ...s[part], [type]: on } }));
}

/** Types kept out of the notifications column (for the API's exclude_types). */
export function hiddenTypes(s = notificationSettings.get()) {
  const hidden = ALL_TYPES.filter((type) => !s.column[type]);
  if (hidden.includes('quote')) hidden.push('quoted_update');
  return hidden;
}

export const showsInColumn = (type, s = notificationSettings.get()) => s.column[settingType(type)] !== false;
export const playsSound = (type, s = notificationSettings.get()) => s.sound[settingType(type)] === true;
