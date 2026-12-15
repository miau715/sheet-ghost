// Turning server-provided HTML and text into safe markup.
import DOMPurify from 'dompurify';
import { accountPath, isMastodonPostUrl } from './router.js';

// What Mastodon puts in post and bio HTML. No <img>: posts never contain one, and from a
// non-standard server it could only be a tracking image. Custom emoji are added afterwards.
const ALLOWED_TAGS = ['p', 'br', 'span', 'a', 'del', 'pre', 'code', 'em', 'strong', 'b', 'i', 'u', 's',
  'ul', 'ol', 'li', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'sub', 'sup'];
const ALLOWED_ATTR = ['href', 'rel', 'class', 'title', 'alt', 'start', 'reversed', 'value', 'lang', 'translate', 'data-internal'];

/** A URL from the server, if it is an http(s) one; undefined otherwise (javascript:, data: ...). */
export function httpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url) ? url : undefined;
}

const SHORTCODE = /:([a-zA-Z0-9_]{2,}):/g;
const emojiMap = (emojis) => new Map((emojis || []).filter((e) => httpUrl(e.url)).map((e) => [e.shortcode, e]));

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Whether custom emoji are drawn animated; the appearance store sets this from its option.
let animateEmoji = () => true;
export function setEmojiAnimation(fn) { animateEmoji = fn; }
const emojiSrc = (e) => (animateEmoji() ? e.url : httpUrl(e.static_url) || e.url);

function emojiImg(e) {
  const src = escapeHtml(emojiSrc(e));
  const code = escapeHtml(`:${e.shortcode}:`);
  return `<img class="custom-emoji" src="${src}" alt="${code}" title="${code}" draggable="false">`;
}

/** Plain text (display names, field names) -> escaped HTML with custom emojis. */
export function emojifyText(text, emojis) {
  const map = emojiMap(emojis);
  const str = String(text ?? '');
  if (map.size === 0) return escapeHtml(str);
  let out = '';
  let last = 0;
  for (const m of str.matchAll(SHORTCODE)) {
    const e = map.get(m[1]);
    if (!e) continue;
    out += escapeHtml(str.slice(last, m.index)) + emojiImg(e);
    last = m.index + m[0].length;
  }
  return out + escapeHtml(str.slice(last));
}

/**
 * Replace :shortcode: in the text nodes under root with custom emoji images. Working on the
 * nodes, not on serialised HTML, keeps attribute values (a link to ">:x:") out of reach.
 */
function emojifyNodes(root, emojis) {
  const map = emojiMap(emojis);
  if (map.size === 0) return;
  const doc = root.ownerDocument;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const text = node.data;
    const parts = [];
    let last = 0;
    for (const m of text.matchAll(SHORTCODE)) {
      const e = map.get(m[1]);
      if (!e) continue;
      parts.push(text.slice(last, m.index));
      const img = doc.createElement('img');
      img.className = 'custom-emoji';
      img.src = emojiSrc(e);
      img.alt = img.title = `:${e.shortcode}:`;
      img.draggable = false;
      parts.push(img);
      last = m.index + m[0].length;
    }
    if (!parts.length) continue;
    parts.push(text.slice(last));
    node.replaceWith(...parts.filter((x) => x !== ''));
  }
}

/**
 * Status / bio HTML -> sanitised HTML.
 * Mentions, hashtags and links to Mastodon posts are rewritten to open inside this app; other
 * links open in a new tab.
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
      a.setAttribute('href', `#${accountPath(mention)}`);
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
    a.setAttribute('title', href);
    // A link to a page of this app (a shared address): open it here, not in another tab.
    const appBase = `${location.origin}${location.pathname}`;
    if (href.startsWith(`${appBase}#/`)) {
      a.setAttribute('href', href.slice(appBase.length));
      a.setAttribute('data-internal', '');
      return;
    }
    if (isMastodonPostUrl(href)) {
      // Looked up from the reader's own server (or read from the post's, for a guest).
      a.setAttribute('href', `#/${href}`);
      a.setAttribute('data-internal', '');
      return;
    }
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'nofollow noopener noreferrer');
  });
  emojifyNodes(root, emojis);
  return root.innerHTML;
}

/** Strip HTML to plain text (used for character counting of redrafts, titles). */
export function htmlToText(html) {
  const doc = new DOMParser().parseFromString(
    (html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p>/gi, '\n\n'),
    'text/html',
  );
  return doc.body.textContent || '';
}
