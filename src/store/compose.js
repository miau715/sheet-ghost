// State of the compose form (shared by the compose dialog, the side panel / drawer and the mobile page).
import { createStore } from '../lib/store.js';
import { sessionStore, requireSignIn } from './session.js';
import { htmlToText } from '../lib/html.js';
import { navigate } from '../lib/router.js';
import { viewportKind } from '../lib/viewport.js';
import { locale } from '../lib/i18n.js';

/** What a draft is made of, to tell a draft from a form as it was opened. */
function draftKey(s) {
  return JSON.stringify({
    text: s.text.trim(),
    spoiler: s.spoilerOn ? s.spoiler.trim() : '',
    media: s.media.map((m) => m.id),
    poll: s.poll,
    quote: s.quote?.id || null,
  });
}
const withBaseline = (s) => ({ ...s, baseline: draftKey(s) });

function defaults() {
  const prefs = sessionStore.get().preferences || {};
  return withBaseline({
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
    // draftKey of the form as it was opened (a reply's mentions, an edited post's text), so
    // only what the writer changed or added counts as a draft.
    baseline: '',
  });
}

export const composeStore = createStore(defaults());

/** Whether leaving the page now would lose something written: text or attachments. */
export function hasUnsavedDraft() {
  const s = composeStore.get();
  return !!(s.text.trim() || (s.spoilerOn && s.spoiler.trim()) || s.media.length);
}

/**
 * Whether the form holds a draft worth keeping: anything written, attached or quoted since it
 * was opened. Closing the dialog keeps it (minimised at the corner); starting another post
 * asks first.
 */
export function hasDraft(s = composeStore.get()) {
  const key = draftKey(s);
  return key !== s.baseline && key !== EMPTY_DRAFT; // e.g. a quote removed again leaves nothing
}
const EMPTY_DRAFT = draftKey({ text: '', spoilerOn: false, spoiler: '', media: [], poll: null, quote: null });

/** How many compose forms are currently on screen (dialog, side panel, drawer or page). */
export const composeVisible = createStore(0);

// The app shell registers how to open the compose dialog (avoids a store -> component import).
let openDialog = null;
export function setComposeDialogOpener(fn) {
  openDialog = fn;
}

// The app shell registers the questions to ask about a draft and the notice to show (the
// store does not import components). Each confirm resolves true, false, or null when dismissed.
let prompts = {
  replaceDraft: async () => true, // before another post replaces the draft
  newPostWithDraft: async () => 'keep', // "New post" with a draft: 'keep' | 'discard' | null
  notice: () => {},
};
export function setComposePrompts(p) {
  prompts = { ...prompts, ...p };
}

/** Whether the draft, if any, may be replaced: asks the writer when there is one. */
export async function mayReplaceDraft() {
  if (!hasDraft()) return true;
  return (await prompts.replaceDraft()) === true;
}

/** Make sure a compose form is on screen: the dialog, or the compose page on phones. */
function showComposer() {
  if (!requireSignIn()) return;
  if (composeVisible.get() > 0) return;
  if (viewportKind() === 'mobile' || !openDialog) navigate('/publish');
  else openDialog();
}

/** Bring back the draft (the minimised dialog at the corner). */
export function resumeDraft() {
  composeStore.set((s) => ({ ...s, focusSeq: s.focusSeq + 1 }));
  showComposer();
}

/**
 * "New post" button. With the form on screen, it only moves focus there. Otherwise a new post
 * starts, after asking whether to go on with a draft instead, as in Mastodon.
 */
export async function openComposer() {
  if (composeVisible.get() > 0) { resumeDraft(); return; }
  if (hasDraft()) {
    const choice = await prompts.newPostWithDraft();
    if (choice === 'keep') resumeDraft();
    else if (choice === 'discard') openCompose({});
    return;
  }
  openCompose({});
}

export function resetCompose() {
  composeStore.set(defaults());
}

function openCompose(patch) {
  composeStore.set((s) => withBaseline({ ...defaults(), ...patch, focusSeq: s.focusSeq + 1 }));
  showComposer();
}

const VIS_ORDER = ['direct', 'private', 'unlisted', 'public'];
const narrower = (a, b) => (VIS_ORDER.indexOf(a) < VIS_ORDER.indexOf(b) ? a : b);

export async function startReply(status) {
  if (!(await mayReplaceDraft())) return;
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
 * Quote a post. With a draft, the quote is added to it (a post quotes one post at most: with
 * one already, a notice says so and nothing changes); an edit cannot take a quote, so its
 * draft is replaced, after asking. Otherwise a new post starts with the quote. A followers-only
 * post (only its author can quote it) is quoted followers-only.
 */
export async function startQuote(status) {
  const quotedVisibility = (visibility) => (status.visibility === 'private' || visibility === 'direct' ? 'private' : visibility);
  const s = composeStore.get();
  if (hasDraft(s) && !s.editId) {
    if (s.quote) { prompts.notice('oneQuote'); return; }
    composeStore.set({ ...s, quote: status, visibility: quotedVisibility(s.visibility), focusSeq: s.focusSeq + 1 });
    showComposer();
    return;
  }
  if (!(await mayReplaceDraft())) return;
  const base = defaults();
  openCompose({ quote: status, visibility: quotedVisibility(base.visibility), language: base.language });
}

export async function startMention(account, direct = false) {
  if (!(await mayReplaceDraft())) return;
  openCompose({ text: `@${account.acct} `, ...(direct ? { visibility: 'direct' } : {}) });
}

/** The quote policy a published post was given, from who may quote it automatically. */
function quotePolicyOf(status) {
  const auto = status.quote_approval?.automatic || [];
  if (auto.includes('public')) return 'public';
  if (auto.includes('followers')) return 'followers';
  return status.quote_approval ? 'nobody' : defaults().quotePolicy;
}

/**
 * Fill the form from a deleted post (delete & redraft) or an existing one (edit). replace:
 * the writer already agreed to replace a draft (asked before the post was deleted).
 */
export async function startFromSource(status, source, { edit = false, replace = false } = {}) {
  if (!replace && !(await mayReplaceDraft())) return;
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
