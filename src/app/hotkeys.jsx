// Keyboard shortcuts, in the spirit of Mastodon's: single keys act on the focused post or go
// somewhere, "g" then a key goes to a page, "?" lists them all (KeyboardShortcutsDialog).
// Nothing fires while typing in a field, or with Ctrl / Alt / Meta held.
import { navigate, statusPath, accountPath } from '../lib/router.js';
import { openModal } from '../components/Dialog.jsx';
import { statuses } from '../store/entities.js';
import { sessionStore, supportsQuotes } from '../store/session.js';
import { openComposer, startMention, startQuote } from '../store/compose.js';
import { quoteAbility } from '../lib/quote.js';
import { KeyboardShortcutsDialog } from './KeyboardShortcutsDialog.jsx';

/** "g" then one of these keys: where to go. */
export const GO_TO = {
  h: '/home',
  n: '/notifications',
  e: '/explore',
  l: '/public/local',
  t: '/public',
  d: '/conversations',
  b: '/bookmarks',
  f: '/favourites',
  u: () => accountPath(sessionStore.get().me?.acct),
};

const typing = (el) => el && (el.isContentEditable || /^(input|textarea|select)$/i.test(el.tagName));
const visible = (el) => el.getClientRects().length > 0;

/** Posts in the same list as `from` (its column), or in the first column with posts. */
function postsAround(from) {
  const scope = from?.closest('[data-column-id]') || document.querySelector('[data-column-id] .status')?.closest('[data-column-id]') || document;
  return [...scope.querySelectorAll('article.status[tabindex="0"]')].filter(visible);
}

function move(current, step) {
  const posts = postsAround(current);
  if (!posts.length) return;
  const i = current ? posts.indexOf(current) : -1;
  const next = posts[i < 0 ? 0 : Math.min(Math.max(i + step, 0), posts.length - 1)];
  next.focus();
  next.scrollIntoView({ block: 'nearest' });
}

/**
 * Click the control marked data-hotkey="name" in the post, if there is one. With shift, as a
 * Shift+click: the boost button then boosts at once instead of opening its boost / quote menu.
 */
function press(post, name, { shift = false } = {}) {
  const el = post.querySelector(`[data-hotkey="${name}"]`);
  if (el && !el.disabled) {
    if (shift) el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }));
    else el.click();
  }
  return !!el;
}

function postAction(post, key) {
  const status = statuses.get(post.dataset.statusId);
  switch (key) {
    case 'Enter':
    case 'o': if (status) navigate(statusPath(status)); return true;
    case 'r': return press(post, 'reply');
    case 'b': return press(post, 'boost', { shift: true });
    case 'q':
      if (status && sessionStore.get().me && supportsQuotes() && quoteAbility(status).can) startQuote(status);
      return !!status;
    case 'f': return press(post, 'favourite');
    case 'd': return press(post, 'bookmark');
    case 'x': return press(post, 'spoiler');
    case 'h': return press(post, 'media-toggle');
    case 'e': return press(post, 'media-open');
    case 'm': if (status) startMention(status.account); return !!status;
    case 'p': if (status) navigate(accountPath(status.account)); return !!status;
    default: return false;
  }
}

export function installHotkeys() {
  let goPending = null;
  const onKey = (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && typing(e.target)) { e.target.blur(); return; }
    if (typing(e.target) || document.querySelector('dialog[open]')) return;

    if (goPending) {
      clearTimeout(goPending);
      goPending = null;
      const to = GO_TO[e.key];
      if (to) { e.preventDefault(); navigate(typeof to === 'function' ? to() : to); }
      return;
    }

    const post = e.target.closest?.('article.status[data-status-id]');
    const handled = (() => {
      switch (e.key) {
        case '?': openModal((close) => <KeyboardShortcutsDialog onClose={close} />); return true;
        case 'g': goPending = setTimeout(() => { goPending = null; }, 1500); return true;
        case 'n': openComposer(); return true;
        case 's':
        case '/': {
          const field = [...document.querySelectorAll('.search-form input')].find(visible);
          if (field) field.focus(); else navigate('/search');
          return true;
        }
        case 'Backspace': history.back(); return true;
        case 'j': move(post, 1); return true;
        case 'k': move(post, -1); return true;
        case 'ArrowDown': if (!post) return false; move(post, 1); return true;
        case 'ArrowUp': if (!post) return false; move(post, -1); return true;
        default: return post ? postAction(post, e.key) : false;
      }
    })();
    if (handled) e.preventDefault();
  };
  document.addEventListener('keydown', onKey);
  return () => { document.removeEventListener('keydown', onKey); clearTimeout(goPending); };
}
