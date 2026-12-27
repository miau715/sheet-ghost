// Checks and email formatting for the feedback Worker, kept free of Cloudflare-only imports
// so they can be tested with the rest of the project. The Worker serves several sites: which
// one sent a report comes from the browser's Origin, looked up in the PROJECTS setting.

export const TYPES = ['bug', 'wish'];
export const SUBJECT_MAX = 80;
export const MESSAGE_MAX = 5000;
export const CONTACT_MAX = 200;
export const DEBUG_MAX = 4000; // characters of JSON

/** The request body as a report, or null when it is not acceptable. */
export function parseReport(body) {
  if (!body || typeof body !== 'object') return null;
  const { type, subject, message, contact = '', debug = null, token } = body;
  if (!TYPES.includes(type)) return null;
  if (typeof subject !== 'string' || !subject.trim() || subject.length > SUBJECT_MAX) return null;
  if (typeof message !== 'string' || !message.trim() || message.length > MESSAGE_MAX) return null;
  if (typeof contact !== 'string' || contact.length > CONTACT_MAX) return null;
  if (contact.trim() && !EMAIL.test(contact.trim())) return null; // email only, or nothing
  if (typeof token !== 'string' || !token) return null;
  let debugText = '';
  if (debug !== null) {
    if (typeof debug !== 'object') return null;
    debugText = JSON.stringify(debug, null, 2);
    if (debugText.length > DEBUG_MAX) return null;
  }
  // The subject goes in a header: one line.
  return { type, subject: subject.replace(/\s+/g, ' ').trim(), message: message.trim(), contact: contact.trim(), debugText, token };
}

/**
 * The project the app at `origin` belongs to, from the PROJECTS setting: an object (or its
 * JSON text) of origin → { name, to? }. Null when the origin is not listed or its entry has
 * no name; `to` is null when the project uses the default recipient.
 */
export function projectFor(projects, origin) {
  if (typeof projects === 'string') {
    try { projects = JSON.parse(projects); } catch { return null; }
  }
  if (!origin || !projects || typeof projects !== 'object' || !Object.hasOwn(projects, origin)) return null;
  const { name, to } = projects[origin] ?? {};
  if (typeof name !== 'string' || !name.trim()) return null;
  return { name: name.trim(), to: typeof to === 'string' && to.trim() ? to.trim() : null };
}

/**
 * Whether Turnstile's siteverify answer passes for a report from `origin`: solved, and on the
 * same host, so a token solved on one listed site is not accepted for another.
 */
export function turnstilePassed(answer, origin) {
  if (answer?.success !== true) return false;
  try { return answer.hostname === new URL(origin).hostname; } catch { return false; }
}

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

// Base64 of UTF-8 text, in lines of 76 characters as email requires.
function base64(text) {
  let bin = '';
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin);
}
const wrap = (s) => s.match(/.{1,76}/g)?.join('\r\n') ?? '';
/**
 * A header value as RFC 2047 encoded-words. Each word stays within the 75 characters the
 * standard allows (45 bytes of UTF-8 per word, never splitting a character), and the words
 * go on folded lines.
 */
function encodeHeader(text) {
  const enc = new TextEncoder();
  const words = [];
  let cur = '';
  for (const ch of text) {
    if (cur && enc.encode(cur + ch).length > 45) { words.push(cur); cur = ''; }
    cur += ch;
  }
  if (cur || !words.length) words.push(cur);
  return words.map((w) => `=?UTF-8?B?${base64(w)}?=`).join('\r\n ');
}

/** Subject and body of the email; the subject starts with the project's name. */
export function reportText({ type, subject, message, contact, debugText }, projectName) {
  const label = type === 'bug' ? '問題回報' : '許願';
  const parts = [message, '', '—', `聯絡 email：${contact || '（未填）'}`];
  if (debugText) parts.push('', '除錯資訊：', debugText);
  return { subject: `[${projectName} ${label}] ${subject}`, body: parts.join('\n') };
}

/** A complete plain-text email (RFC 5322 / MIME) for Cloudflare's send_email binding. */
export function rawEmail({ from, fromName, to, subject, body, replyTo, date = new Date(), id = crypto.randomUUID() }) {
  const domain = from.split('@')[1];
  const headers = [
    `From: ${encodeHeader(fromName)} <${from}>`,
    `To: <${to}>`,
    ...(replyTo && EMAIL.test(replyTo) ? [`Reply-To: <${replyTo}>`] : []),
    `Subject: ${encodeHeader(subject)}`,
    `Message-ID: <${id}@${domain}>`,
    `Date: ${date.toUTCString().replace('GMT', '+0000')}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
  ];
  return `${headers.join('\r\n')}\r\n\r\n${wrap(base64(body))}\r\n`;
}
