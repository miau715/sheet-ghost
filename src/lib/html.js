// Turning server-provided HTML and text into safe markup.
import DOMPurify from 'dompurify';

const ALLOWED_TAGS = ['p', 'br', 'span', 'a', 'del', 'pre', 'code', 'em', 'strong', 'b', 'i', 'u', 's',
  'ul', 'ol', 'li', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'sub', 'sup', 'img'];
const ALLOWED_ATTR = ['href', 'rel', 'class', 'title', 'alt', 'src', 'start', 'reversed', 'value', 'lang', 'translate', 'data-internal'];

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function emojiImg(e) {
  const src = escapeHtml(e.url);
  const code = escapeHtml(`:${e.shortcode}:`);
  return `<img class="custom-emoji" src="${src}" alt="${code}" title="${code}" draggable="false">`;
}

/** Replace :shortcode: in an HTML string (outside tags) with custom emoji images. */
export function emojifyHtml(html, emojis) {
  if (!emojis || emojis.length === 0) return html;
  const map = new Map(emojis.map((e) => [e.shortcode, e]));
  return html.replace(/(<[^>]*>)|:([a-zA-Z0-9_]{2,}):/g, (m, tag, code) => {
    if (tag) return tag;
    const e = map.get(code);
    return e ? emojiImg(e) : m;
  });
}

/** Plain text (display names, field names) -> escaped HTML with custom emojis. */
export function emojifyText(text, emojis) {
  return emojifyHtml(escapeHtml(text), emojis);
}

/**
 * Status / bio HTML -> sanitised HTML.
 * Mentions and hashtags are rewritten to point inside this app; other links open in a new tab.
 */
export function renderContent(html, { emojis = [], mentions = [], tags = [] } = {}) {
  const clean = DOMPurify.sanitize(html || '', { ALLOWED_TAGS, ALLOWED_ATTR });
  const doc = new DOMParser().parseFromString(`<div>${clean}</div>`, 'text/html');
  const root = doc.body.firstChild;
  root.querySelectorAll('a').forEach((a) => {
    const href = a.getAttribute('href') || '';
    const mention = mentions.find((m) => m.url === href);
    const cls = a.className || '';
    if (mention) {
      a.setAttribute('href', `#/@${mention.acct}`);
      a.setAttribute('data-internal', '');
      a.setAttribute('title', `@${mention.acct}`);
      return;
    }
    if (/\bhashtag\b/.test(cls) || /\/tags\//.test(href)) {
      const text = a.textContent.replace(/^#/, '');
      const tag = tags.find((t) => t.name.toLowerCase() === text.toLowerCase());
      if (tag || /\bhashtag\b/.test(cls)) {
        a.setAttribute('href', `#/tags/${encodeURIComponent(tag ? tag.name : text)}`);
        a.setAttribute('data-internal', '');
        return;
      }
    }
    if (!/^https?:/i.test(href)) {
      a.removeAttribute('href');
      return;
    }
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'nofollow noopener noreferrer');
    a.setAttribute('title', href);
  });
  return emojifyHtml(root.innerHTML, emojis);
}

/** Strip HTML to plain text (used for character counting of redrafts, titles). */
export function htmlToText(html) {
  const doc = new DOMParser().parseFromString(
    (html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p>/gi, '\n\n'),
    'text/html',
  );
  return doc.body.textContent || '';
}
