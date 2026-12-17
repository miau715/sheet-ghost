// Pure helpers for the compose form (unit tested).

const URL_RE = /(^|[\s(])(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]'])/gi;
const MENTION_RE = /(^|[^\w@])@([a-z0-9_]+(?:[a-z0-9_.-]+[a-z0-9_]+)?)@[a-z0-9.-]+[a-z0-9]+/gi;

/** Count characters the way Mastodon does: URLs count as a fixed length, remote mentions as @user. */
export function countChars(text, charsPerUrl = 23) {
  const placeholder = 'x'.repeat(charsPerUrl);
  const replaced = (text || '')
    .replace(URL_RE, (m, pre) => `${pre}${placeholder}`)
    .replace(MENTION_RE, (m, pre, user) => `${pre}@${user}`);
  return [...replaced].length;
}

/**
 * Find the token being typed at the caret for autocomplete.
 * Returns { kind: 'account'|'hashtag'|'emoji', query, start, end } or null.
 */
export function tokenAtCaret(text, caret) {
  const before = text.slice(0, caret);
  const m = before.match(/(?:^|[\s(])([@#:])([\p{L}\p{N}_.@-]*)$/u);
  if (!m) return null;
  const [, sigil, query] = m;
  if (sigil === ':' && query.length < 2) return null;
  if (sigil !== ':' && query.length < 1) return null;
  const start = caret - query.length - 1;
  return { kind: sigil === '@' ? 'account' : sigil === '#' ? 'hashtag' : 'emoji', query, start, end: caret };
}

/** Replace the token with the chosen suggestion and return { text, caret }. */
export function insertSuggestion(text, token, replacement) {
  const next = `${text.slice(0, token.start)}${replacement} ${text.slice(token.end)}`;
  return { text: next, caret: token.start + replacement.length + 1 };
}

/** Insert text at the caret, padding with spaces so shortcodes are recognised. Returns { text, caret }. */
export function insertAtCaret(text, start, end, insert, { pad = true } = {}) {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const pre = pad && before && !/\s$/.test(before) ? ' ' : '';
  const post = !pad || (after && /^\s/.test(after)) ? '' : ' ';
  const value = `${pre}${insert}${post}`;
  return { text: `${before}${value}${after}`, caret: before.length + value.length };
}

export const POLL_DURATIONS = [300, 1800, 3600, 21600, 86400, 259200, 604800];

// Addresses in typed text. Full-width punctuation never appears as such in an address, so it
// ends one (Chinese text often follows a link without a space); closing punctuation right after
// one is not part of it either.
const URL_IN_TEXT = /https?:\/\/[^\s<>"。，、！？；：（）「」『』【】]+/g;
const TRAILING = /[.,;:!?'")\]}」』）、。，！？]+$/;

/** The web addresses in a text, each once. */
export function urlsIn(text) {
  const found = (text || '').match(URL_IN_TEXT) || [];
  return [...new Set(found.map((u) => u.replace(TRAILING, '')))];
}

/**
 * The server's size limit in bytes for a file, or null when it gives none. Audio has no limit
 * of its own in the server settings: Mastodon holds it to the video one.
 */
export function uploadLimitOf(file, { imageBytes, videoBytes }) {
  const kind = (file.type || '').split('/')[0];
  if (kind === 'image') return imageBytes || null;
  if (kind === 'video' || kind === 'audio') return videoBytes || null;
  return null;
}

/** Files split into those within the server's limits and those over them (with the limit). */
export function splitBySize(files, limits) {
  const fit = [];
  const tooLarge = [];
  for (const file of files) {
    const limit = uploadLimitOf(file, limits);
    if (limit && file.size > limit) tooLarge.push({ file, limit });
    else fit.push(file);
  }
  return { fit, tooLarge };
}

/** Bytes as megabytes for people (Mastodon's 16777216 is "16 MB"), at most one decimal. */
export const megabytes = (bytes) => `${Math.round((bytes / 1048576) * 10) / 10} MB`;

/**
 * The attachments in the order of `ids` (from the rearrange dialog), always taken from the
 * current list: one that changed meanwhile keeps its new state, one that is gone stays gone, and
 * one the order does not know yet goes at the end.
 */
export function reorderById(list, ids) {
  const byId = new Map(list.map((m) => [m.id, m]));
  const ordered = ids.map((id) => byId.get(id)).filter(Boolean);
  return [...ordered, ...list.filter((m) => !ids.includes(m.id))];
}

/**
 * What the attachments allow, by the types the server gave them (files still uploading do not
 * count yet: a silent video may turn into a GIF-like "gifv"). Mastodon takes a video or audio
 * file only on its own; images and gifvs go together, up to the limit.
 *   closed:  no more attachments (a video or audio file is attached)
 *   imagesOnly: only images may be added
 *   invalid: the server would refuse the post (a video or audio file with anything else)
 */
export function attachmentRules(media) {
  const done = media.filter((m) => !m.uploading);
  const alone = done.some((m) => m.type === 'video' || m.type === 'audio');
  return {
    closed: alone,
    imagesOnly: done.some((m) => m.type === 'image' || m.type === 'gifv'),
    invalid: alone && media.length > 1,
  };
}
