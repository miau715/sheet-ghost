// Desktop notifications: the browser's own pop-ups for new notifications while this page is
// not in front. Turned on per browser (it needs the browser's permission), saved locally,
// with a choice of which kinds of notification pop up.
import { createStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import { htmlToText } from '../lib/html.js';
import { navigate, accountPath, statusPath } from '../lib/router.js';

const KEY = 'sg.desktopNotifications';

/** Kinds of notification that can pop up, in the order the settings list them. */
export const DESKTOP_TYPES = ['follow', 'follow_request', 'favourite', 'mention', 'reblog', 'quote', 'poll', 'status', 'update', 'admin.sign_up', 'admin.report'];

const BODY_MAX = 140;

export function sanitizeDesktop(raw) {
  const types = {};
  for (const type of DESKTOP_TYPES) types[type] = raw?.types?.[type] !== false; // all on unless turned off
  return { enabled: raw?.enabled === true, types };
}

function load() {
  try { return sanitizeDesktop(JSON.parse(localStorage.getItem(KEY))); } catch { return sanitizeDesktop(null); }
}

export const desktopNotifications = createStore(load());
desktopNotifications.subscribe((s) => {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or disabled */ }
});

export const desktopSupported = () => typeof Notification !== 'undefined';
/** granted | denied | default | unsupported */
export const desktopPermission = () => (desktopSupported() ? Notification.permission : 'unsupported');

/** Turn pop-ups on (asking the browser for permission first) or off. Returns the permission. */
export async function setDesktopEnabled(on) {
  if (!on) {
    desktopNotifications.set((s) => ({ ...s, enabled: false }));
    return desktopPermission();
  }
  if (!desktopSupported()) return 'unsupported';
  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  desktopNotifications.set((s) => ({ ...s, enabled: permission === 'granted' }));
  return permission;
}

export function setDesktopType(type, on) {
  desktopNotifications.set((s) => ({ ...s, types: { ...s.types, [type]: on } }));
}

/** Whether one kind pops up, as the per-kind switch shows it. */
export const desktopTypeOn = (type, s = desktopNotifications.get()) => s.enabled && s.types[type] !== false;

/**
 * The per-kind switch, as in Mastodon's settings: turning one on while pop-ups are off asks the
 * browser for permission and turns on only that kind. Returns the permission.
 */
export async function setDesktopTypeOn(type, on) {
  if (!on) { setDesktopType(type, false); return desktopPermission(); }
  const wasEnabled = desktopNotifications.get().enabled;
  const permission = await setDesktopEnabled(true);
  if (permission !== 'granted') return permission;
  desktopNotifications.set((s) => ({
    ...s,
    types: wasEnabled ? { ...s.types, [type]: true } : Object.fromEntries(DESKTOP_TYPES.map((x) => [x, x === type])),
  }));
  return permission;
}

const MESSAGE_KEYS = {
  mention: 'notification.mention',
  status: 'notification.status',
  reblog: 'notification.reblog',
  favourite: 'notification.favourite',
  follow: 'notification.follow',
  follow_request: 'notification.followRequest',
  poll: 'notification.poll',
  update: 'notification.update',
  quote: 'notification.quote',
  quoted_update: 'notification.quotedUpdate',
  'admin.sign_up': 'notification.signUp',
  'admin.report': 'notification.report',
};

/** A display name as plain text: custom emoji shortcodes are left out (pop-ups show no images). */
function plainName(account) {
  let name = account?.display_name || '';
  for (const e of account?.emojis || []) name = name.split(`:${e.shortcode}:`).join('');
  return name.replace(/\s+/g, ' ').trim() || account?.username || '';
}

/** Title, text and the page to open for one notification (as the streaming API sends it). */
export function desktopNotificationContent(n) {
  const name = plainName(n.account);
  const title = t(MESSAGE_KEYS[n.type] || 'notification.unknown', { name });
  let body = '';
  if (n.status) {
    const text = n.status.spoiler_text || htmlToText(n.status.content).trim();
    body = text.length > BODY_MAX ? `${text.slice(0, BODY_MAX - 1)}…` : text;
  } else if (n.account) {
    body = `@${n.account.acct}`;
  }
  const path = n.status ? statusPath(n.status) : n.account ? accountPath(n.account) : '/notifications';
  return { title, body, path };
}

/** Whether a notification should pop up now. */
export function shouldPopUp(n, settings = desktopNotifications.get()) {
  if (!settings.enabled || !settings.types[n.type === 'quoted_update' ? 'quote' : n.type]) return false;
  if (desktopPermission() !== 'granted') return false;
  return document.visibilityState === 'hidden' || !document.hasFocus();
}

export function showDesktopNotification(n) {
  if (!shouldPopUp(n)) return;
  const { title, body, path } = desktopNotificationContent(n);
  try {
    const popup = new Notification(title, { body, icon: n.account?.avatar_static || undefined, tag: `sg-${n.id}` });
    popup.onclick = () => {
      window.focus();
      navigate(path);
      popup.close();
    };
  } catch { /* some browsers only allow notifications from a service worker */ }
}
