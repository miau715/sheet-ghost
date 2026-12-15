// Settings export and import: one JSON file with what this client keeps in the browser, to
// move it to another browser or keep a copy. Sign-in data is never included. An imported
// file replaces only the parts it contains; every part is checked as on loading.
import { appearanceStore, sanitizeAppearance } from './appearance.js';
import { layoutStore, sanitizeLayout } from './layout.js';
import { desktopNotifications, sanitizeDesktop } from './desktopNotifications.js';
import { notificationSettings, sanitizeNotificationSettings } from './notificationSettings.js';
import { loadUsage, saveUsage, loadTone, saveTone, sanitizeUsage, sanitizeTone } from './emojiUsage.js';

export const BACKUP_FORMAT = 'sheet-ghost-settings';
const BACKUP_VERSION = 1;

/** Everything to save, as a plain object. */
export function collectSettings(now = new Date()) {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    appearance: appearanceStore.get(),
    layout: layoutStore.get(),
    // Only which kinds pop up: turning pop-ups on needs each browser's own permission.
    desktopNotifications: { types: desktopNotifications.get().types },
    notifications: notificationSettings.get(),
    emoji: { usage: loadUsage(), tone: loadTone() },
  };
}

export class BackupError extends Error {}

/** Read a backup file's text; throws BackupError when it is not one. Returns the parts found. */
export function parseSettings(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new BackupError('notJson'); }
  if (!data || typeof data !== 'object' || data.format !== BACKUP_FORMAT) throw new BackupError('notBackup');
  if (!(data.version <= BACKUP_VERSION)) throw new BackupError('tooNew');
  const out = {};
  if (data.appearance && typeof data.appearance === 'object') out.appearance = sanitizeAppearance(data.appearance);
  if (data.layout && typeof data.layout === 'object') out.layout = sanitizeLayout(data.layout);
  if (data.desktopNotifications && typeof data.desktopNotifications === 'object') out.desktopTypes = sanitizeDesktop(data.desktopNotifications).types;
  if (data.notifications && typeof data.notifications === 'object') out.notifications = sanitizeNotificationSettings(data.notifications);
  if (data.emoji && typeof data.emoji === 'object') {
    out.emojiUsage = sanitizeUsage(data.emoji.usage);
    out.emojiTone = sanitizeTone(data.emoji.tone);
  }
  if (!Object.keys(out).length) throw new BackupError('empty');
  return out;
}

/** Apply what parseSettings returned. */
export function applySettings(parts) {
  if (parts.appearance) appearanceStore.set(parts.appearance);
  if (parts.layout) layoutStore.set(parts.layout);
  if (parts.desktopTypes) desktopNotifications.set((s) => ({ ...s, types: parts.desktopTypes }));
  if (parts.notifications) notificationSettings.set(parts.notifications);
  if (parts.emojiUsage) saveUsage(parts.emojiUsage);
  if (parts.emojiTone !== undefined) saveTone(parts.emojiTone);
}

/** File name for an export, e.g. sheet-ghost-settings-2026-12-15.json (local date). */
export function backupFileName(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${BACKUP_FORMAT}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}
