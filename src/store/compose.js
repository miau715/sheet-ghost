// State of the compose form (shared by the compose dialog, the side panel / drawer and the mobile page).
import { createStore } from '../lib/store.js';
import { sessionStore, requireSignIn } from './session.js';
import { htmlToText } from '../lib/html.js';
import { navigate } from '../lib/router.js';
import { viewportKind } from '../lib/viewport.js';
import { locale } from '../lib/i18n.js';

function defaults() {
  const prefs = sessionStore.get().preferences || {};
  return {
    text: '',
    spoilerOn: false,
    spoiler: '',
    visibility: prefs['posting:default:visibility'] || 'public',
    sensitive: !!prefs['posting:default:sensitive'],
    // The account's default posting language, else the interface language (never "detect").
    language: prefs['posting:default:language'] || locale,
    // Who may quote the post (Mastodon 4.5+): public | followers | nobody.
    quotePolicy: prefs['posting:default:quote_policy'] || sessionStore.get().me?.source?.quote_policy || 'public',
    media: [], // { id, url, preview_url, description, type, uploading }
    poll: null, // { options: ['', ''], expires_in: 86400, multiple: false }
    inReplyTo: null, // status object
    quote: null, // the post being quoted (status object); sent as quoted_status_id
    editId: null,
    focusSeq: 0, // bump to ask the form to focus itself
    keepUrls: [], // this app's post addresses the writer chose to keep (undid the swap)
  };
}

export const composeStore = createStore(defaults());

/** Whether leaving the page now would lose something written: text or attachments. */
export function hasUnsavedDraft() {
  const s = composeStore.get();
  return !!(s.text.trim() || (s.spoilerOn && s.spoiler.trim()) || s.media.length);
}

/** How many compose forms are currently on screen (dialog, side panel, drawer or page). */
export const composeVisible = createStore(0);

// The app shell registers how to open the compose dialog (avoids a store -> component import).
let openDialog = null;
export function setComposeDialogOpener(fn) {
  openDialog = fn;
}

/** Make sure a compose form is on screen: the dialog, or the compose page on phones. */
function showComposer() {
  if (!requireSignIn()) return;
  if (composeVisible.get() > 0) return;
  if (viewportKind() === 'mobile' || !openDialog) navigate('/publish');
  else openDialog();
}

/** "New post" button: show the form and keep any draft. */
export function openComposer() {
  composeStore.set((s) => ({ ...s, focusSeq: s.focusSeq + 1 }));
  showComposer();
}

export function resetCompose() {
  composeStore.set(defaults());
}

function openCompose(patch) {
  composeStore.set((s) => ({ ...defaults(), ...patch, focusSeq: s.focusSeq + 1 }));
  showComposer();
}

const VIS_ORDER = ['direct', 'private', 'unlisted', 'public'];
const narrower = (a, b) => (VIS_ORDER.indexOf(a) < VIS_ORDER.indexOf(b) ? a : b);

export function startReply(status) {
  const me = sessionStore.get().me;
  const handles = [status.account, ...(status.mentions || [])]
    .filter((a) => a && a.id !== me?.id)
    .map((a) => `@${a.acct}`);
  const unique = [...new Set(handles)];
  const base = defaults();
  openCompose({
    inReplyTo: status,
    text: unique.length ? `${unique.join(' ')} ` : '',
    visibility: narrower(status.visibility, base.visibility),
    spoilerOn: !!status.spoiler_text,
    spoiler: status.spoiler_text || '',
    language: status.language || base.language,
  });
}

/**
 * Quote a post: a new post with it attached. Like a reply, this starts a fresh draft. A
 * followers-only post (only its author can quote it) is quoted followers-only.
 */
export function startQuote(status) {
  const base = defaults();
  openCompose({
    quote: status,
    visibility: status.visibility === 'private' || base.visibility === 'direct' ? 'private' : base.visibility,
    language: base.language,
  });
}

export function startMention(account, direct = false) {
  openCompose({ text: `@${account.acct} `, ...(direct ? { visibility: 'direct' } : {}) });
}

/** The quote policy a published post was given, from who may quote it automatically. */
function quotePolicyOf(status) {
  const auto = status.quote_approval?.automatic || [];
  if (auto.includes('public')) return 'public';
  if (auto.includes('followers')) return 'followers';
  return status.quote_approval ? 'nobody' : defaults().quotePolicy;
}

/** Fill the form from a deleted post (delete & redraft) or an existing one (edit). */
export function startFromSource(status, source, { edit = false } = {}) {
  const text = source?.text ?? htmlToText(status.content);
  openCompose({
    text,
    spoilerOn: !!(source?.spoiler_text ?? status.spoiler_text),
    spoiler: source?.spoiler_text ?? status.spoiler_text ?? '',
    visibility: status.visibility,
    sensitive: status.sensitive,
    language: status.language || defaults().language,
    quotePolicy: quotePolicyOf(status),
    media: (status.media_attachments || []).map((m) => ({ ...m })),
    poll: status.poll
      ? { options: status.poll.options.map((o) => o.title), expires_in: 86400, multiple: status.poll.multiple }
      : null,
    inReplyTo: null,
    // The post it quotes stays: an edit cannot change it, a redraft quotes it again.
    quote: status.quote?.state === 'accepted' ? status.quote.quoted_status || null : null,
    editId: edit ? status.id : null,
  });
}

export function prefillHashtag(tag) {
  const s = composeStore.get();
  if (!s.text) composeStore.set({ ...s, text: ` #${tag}` });
}
