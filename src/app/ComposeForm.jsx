// The compose form: text, content warning, media, poll, visibility, language, a quoted post.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Avatar } from '../components/Avatar.jsx';
import { DisplayName } from '../components/DisplayName.jsx';
import { AccountRow } from '../components/AccountRow.jsx';
import { Button, IconButton } from '../components/Button.jsx';
import { DropdownMenu } from '../components/DropdownMenu.jsx';
import { InfoPanel } from '../components/InfoPanel.jsx'; // also provides the suggestion list styles
import { Dialog, openModal } from '../components/Dialog.jsx';
import { Select, Textarea, TextInput, Toggle } from '../components/Form.jsx';
import { MediaGrid } from '../components/MediaGallery.jsx';
import { Icon } from '../components/Icon.jsx';
import { toast } from '../components/Toast.jsx';
import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import { htmlToText } from '../lib/html.js';
import { relativeTime } from '../lib/format.js';
import { countChars, tokenAtCaret, insertSuggestion, insertAtCaret, POLL_DURATIONS, urlsIn, splitBySize, megabytes, reorderById, attachmentRules } from '../lib/compose-utils.js';
import { withoutTracking } from '../lib/tracking.js';
import { EmojiPicker } from '../components/EmojiPicker.jsx';
import { ReorderableList } from '../components/ReorderableList.jsx';
import { composeStore, resetCompose } from '../store/compose.js';
import { appearanceStore } from '../store/appearance.js';
import { api, sessionStore, instanceLimits, supportsQuotes } from '../store/session.js';
import { putStatus, putAccount } from '../store/entities.js';
import { randomString } from '../api/auth.js';
import { appPostUrlsIn, replaceAppPostUrls } from '../store/originalPost.js';
import { quoteVisibilities } from '../lib/quote.js';
import './ComposeForm.css';

const VISIBILITIES = ['public', 'unlisted', 'private', 'direct'];
const VIS_ICON = { public: 'public', unlisted: 'unlisted', private: 'lock', direct: 'mail' };
const QUOTE_POLICIES = ['public', 'followers', 'nobody'];

// How long sending waits to look up original post addresses before sending the text as it is.
const POST_URL_LOOKUP_LIMIT = 5000;
const update = (patch) => composeStore.set((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }));

function durationLabel(sec) {
  if (sec < 3600) return t('poll.minutes', { n: sec / 60 });
  if (sec < 86400) return t('poll.hours', { n: sec / 3600 });
  return t('poll.days', { n: sec / 86400 });
}

async function uploadFile(file) {
  const form = new FormData();
  form.append('file', file);
  let media = await api().request('POST', '/api/v2/media', { form }).then((r) => r.data);
  // Large files are processed asynchronously: poll until the URL is ready.
  for (let i = 0; !media.url && i < 60; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    media = await api().request('GET', `/api/v1/media/${media.id}`).then((r) => r.data).catch(() => media);
  }
  return media;
}

/** Focus as Mastodon stores it: x and y from -1 to 1, y pointing up; the centre is 0,0. */
const focusOf = (media) => media.meta?.focus || { x: 0, y: 0 };

/**
 * The point of an image to keep in view when thumbnails crop it: click the image to set it.
 * The marker's place is worked out from the chosen point, so it is set inline.
 */
function FocalPointPicker({ src, focus, onChange }) {
  const pick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = 1 - ((e.clientY - r.top) / r.height) * 2;
    const round = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 100) / 100;
    onChange({ x: round(x), y: round(y) });
  };
  return (
    <div class="focal-picker">
      <button type="button" class="focal-picker__image" onClick={pick} aria-label={t('compose.focusHint')}>
        <img src={src} alt="" />
        <span class="focal-picker__marker" style={{ left: `${((focus.x + 1) / 2) * 100}%`, top: `${((1 - focus.y) / 2) * 100}%` }} />
      </button>
      <p class="focal-picker__hint">{t('compose.focusHint')}</p>
    </div>
  );
}

/**
 * What an attachment preview shows: the image, or for a video its server-made thumbnail; while a
 * video is still uploading, its first frame from the file itself. Audio (and anything with no
 * picture yet) gets an icon.
 */
function AttachmentPreview({ media }) {
  const src = media.preview_url;
  const local = src?.startsWith('blob:');
  if ((media.type === 'video' || media.type === 'gifv') && local) {
    return <video src={src} muted playsInline preload="metadata" aria-hidden="true" />;
  }
  if (src && media.type !== 'audio') return <img src={src} alt={media.description || ''} />;
  return <Icon name={media.type === 'audio' ? 'audio' : 'play'} className="icon--lg" />;
}

/**
 * Puts the attachments in order by dragging (or the arrow keys); saved with the button. Only the
 * order is saved, so anything that changed meanwhile is kept.
 */
function RearrangeDialog({ media, onSave, onClose }) {
  const [order, setOrder] = useState(media);
  const move = (id, to) => setOrder((list) => {
    const item = list.find((m) => m.id === id);
    const rest = list.filter((m) => m.id !== id);
    return [...rest.slice(0, to), item, ...rest.slice(to)];
  });
  const items = order.map((m) => ({
    id: m.id,
    thumb: <AttachmentPreview media={m} />,
    // Only the pictures are shown, as in Mastodon; the label names the drag handle.
    label: m.description || t('compose.attachmentN', { n: media.indexOf(m) + 1 }),
    hideLabel: true,
  }));
  return (
    <Dialog
      title={t('compose.rearrange')}
      onClose={onClose}
      footer={<Button onClick={() => { onSave(order.map((m) => m.id)); onClose(); }}>{t('common.save')}</Button>}
    >
      <ReorderableList items={items} onMove={move} />
    </Dialog>
  );
}

/** The server's limit on an attachment description (Mastodon 4.4+ says it), else 1500. */
const descriptionLimit = () => sessionStore.get().instance?.configuration?.media_attachments?.description_limit || 1500;

/** "What is alt text?" behind a question mark, as in Mastodon's description editor. */
function AltTextHelp() {
  return (
    <DropdownMenu
      align="end"
      label={t('compose.altHelp')}
      trigger={({ toggle, open }) => (
        <IconButton tonal size="lg" icon="help" label={t('compose.altHelp')} active={open} filledWhenActive={false} aria-expanded={open} onClick={toggle} />
      )}
      content={() => (
        <InfoPanel title={t('compose.altHelp')}>
          <p>{t('compose.altHelpBody')}</p>
          <ul class="alt-help__tips">
            {[1, 2, 3, 4, 5].map((n) => <li key={n}>{t(`compose.altHelpTip${n}`)}</li>)}
          </ul>
        </InfoPanel>
      )}
    />
  );
}

/**
 * Editing an attachment's description (ALT text), as in Mastodon: the image (click it to choose
 * the focal point) or the playable video or audio above, the text and its count below. A video
 * or audio file can get its own preview picture, sent with Done (only before posting: the
 * server does not change an attachment that is already in a post).
 */
function MediaDescriptionDialog({ media, editing, language, onSave, onClose }) {
  const [text, setText] = useState(media.description || '');
  const [reading, setReading] = useState('idle'); // idle | busy | failed | empty: text recognition
  const [focus, setFocus] = useState(() => focusOf(media));
  const [thumbnail, setThumbnail] = useState(null); // { file, url } chosen with "change thumbnail"
  const thumbRef = useRef(null);
  useEffect(() => () => thumbnail && URL.revokeObjectURL(thumbnail.url), [thumbnail]);
  const isImage = media.type === 'image';
  const isAudio = media.type === 'audio';
  const limit = descriptionLimit();
  const poster = thumbnail?.url || (isAudio ? undefined : media.preview_url);
  const pickThumbnail = (file) => file && setThumbnail({ file, url: URL.createObjectURL(file) });
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  // Text read from the picture goes after anything already written, on a line of its own.
  const readText = async () => {
    setReading('busy');
    try {
      const { recognizeText } = await import('../lib/ocr.js');
      const found = await recognizeText(media.url || media.preview_url, language);
      if (!mounted.current) return;
      if (!found) { setReading('empty'); return; }
      setText((cur) => [cur.trim(), found].filter(Boolean).join('\n').slice(0, limit));
      setReading('idle');
    } catch {
      if (mounted.current) setReading('failed');
    }
  };
  return (
    <Dialog
      title={t('compose.editAlt')}
      size="wide"
      onClose={onClose}
      confirm={{ label: t('common.done'), onClick: () => { onSave(text, isImage ? focus : undefined, thumbnail?.file); onClose(); } }}
    >
      <div class="compose-form__describe">
        <div class="alt-editor__preview">
          {isImage && <FocalPointPicker src={media.preview_url || media.url} focus={focus} onChange={setFocus} />}
          {(media.type === 'video' || media.type === 'gifv') && (
            <video class="alt-editor__media" src={media.url} poster={poster} controls playsInline preload="metadata" />
          )}
          {isAudio && (
            <>
              {poster && <img class="alt-editor__media" src={poster} alt="" />}
              <audio class="alt-editor__audio" src={media.url} controls preload="metadata" />
            </>
          )}
          {!isImage && !editing && (
            <>
              <input ref={thumbRef} type="file" accept="image/*" hidden onChange={(e) => { pickThumbnail(e.currentTarget.files[0]); e.currentTarget.value = ''; }} />
              <Button onClick={() => thumbRef.current.click()}>{t('compose.changeThumbnail')}</Button>
            </>
          )}
        </div>
        <Textarea
          id="media-desc"
          value={text}
          onInput={setText}
          maxLength={limit}
          rows={4}
          placeholder={t(isImage ? 'compose.describeVisual' : 'compose.describeHearing')}
          aria-label={t('compose.editAlt')}
        />
        <div class="alt-editor__footer">
          <span class="alt-editor__count">{t('compose.altCount', { n: [...text].length, max: limit })}</span>
          {isImage && (
            <Button variant="link" size="sm" disabled={reading === 'busy'} onClick={readText}>
              {t(reading === 'busy' ? 'compose.ocrBusy' : 'compose.ocr')}
            </Button>
          )}
          <AltTextHelp />
        </div>
        {(reading === 'failed' || reading === 'empty') && (
          <div class="field__hint field__hint--error" role="alert">
            {t(reading === 'failed' ? 'compose.ocrFailed' : 'compose.ocrEmpty')}
          </div>
        )}
      </div>
    </Dialog>
  );
}

/**
 * The post being quoted, in the compose form: its author, when, and the start of its text (two
 * lines at most; "Content:" and the warning instead for a post behind one), with a remove button.
 */
function QuotePreview({ status, onRemove }) {
  const text = status.spoiler_text
    ? t('compose.quoteSpoiler', { text: status.spoiler_text })
    : htmlToText(status.content).trim();
  return (
    <div class="compose-form__quote post-card">
      <div class="compose-form__quote-head">
        <Avatar account={status.account} size="xs" />
        <DisplayName account={status.account} part="name" />
        <span class="compose-form__quote-time">{relativeTime(status.created_at)}</span>
        {onRemove && <IconButton icon="delete" tone="danger" label={t('compose.removeQuote')} className="compose-form__quote-remove" onClick={onRemove} />}
      </div>
      {text && <p class="compose-form__quote-text line-clamp">{text}</p>}
    </div>
  );
}

function Autocomplete({ token, onPick }) {
  const [items, setItems] = useState([]);
  const emojis = useStore(sessionStore, (s) => s.customEmojis);
  useEffect(() => {
    if (!token) { setItems([]); return undefined; }
    if (token.kind === 'emoji') {
      const q = token.query.toLowerCase();
      setItems(emojis.filter((e) => e.visible_in_picker !== false && e.shortcode.toLowerCase().includes(q)).slice(0, 6)
        .map((e) => ({ key: e.shortcode, value: `:${e.shortcode}:`, emoji: e })));
      return undefined;
    }
    const timer = setTimeout(() => {
      const req = token.kind === 'account'
        ? api().get('/api/v1/accounts/search', { q: token.query, limit: 5, resolve: false })
          .then((r) => r.map((a) => ({ key: a.id, value: `@${a.acct}`, account: putAccount(a) })))
        : api().get('/api/v2/search', { q: token.query, type: 'hashtags', limit: 5 })
          .then((r) => r.hashtags.map((h) => ({ key: h.name, value: `#${h.name}`, tag: h })));
      req.then(setItems).catch(() => setItems([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [token?.kind, token?.query]);
  if (!token || !items.length) return null;
  return (
    <ul class="dropdown-menu compose-form__suggestions" role="listbox">
      {items.map((item) => (
        <li key={item.key}>
          <button type="button" class="dropdown-menu__item" onMouseDown={(e) => { e.preventDefault(); onPick(item.value); }}>
            {item.account && <><Avatar account={item.account} size="xs" /><DisplayName account={item.account} layout="inline" /></>}
            {item.tag && <span>#{item.tag.name}</span>}
            {item.emoji && <><img class="custom-emoji" src={item.emoji.static_url || item.emoji.url} alt="" /><span>:{item.emoji.shortcode}:</span></>}
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * onPosted() is called after a successful publish (the mobile page navigates back).
 * showAccount=false hides the "posting as" row when the surrounding panel already shows it.
 */
export function ComposeForm({ onPosted, autoFocus = false, showAccount = true }) {
  const s = useStore(composeStore);
  const me = useStore(sessionStore, (x) => x.me);
  const customEmojis = useStore(sessionStore, (x) => x.customEmojis);
  const limits = instanceLimits();
  // Mastodon 5 arrangement: visibility and language above the text, submit beside the tools.
  const header = useStore(appearanceStore, (a) => a.compose) === 'header';
  const spoilerRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState(null);
  const [languages, setLanguages] = useState([]);
  const textRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    api().get('/api/v1/instance/languages').then(setLanguages).catch(() => {});
  }, []);
  useEffect(() => {
    if ((s.focusSeq > 0 || autoFocus) && textRef.current) {
      const el = textRef.current;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [s.focusSeq]);

  const used = countChars(s.text, limits.charsPerUrl) + (s.spoilerOn ? countChars(s.spoiler) : 0);
  const remaining = limits.maxChars - used;
  const uploading = s.media.some((m) => m.uploading);
  const pollValid = !s.poll || s.poll.options.filter((o) => o.trim()).length >= 2;
  // Mastodon takes a video or audio file only on its own (see attachmentRules).
  const rules = attachmentRules(s.media);
  const canPost = !busy && !uploading && !rules.invalid && remaining >= 0 && pollValid && (s.text.trim() || s.media.length);

  const onTextInput = (value, e) => {
    update({ text: value });
    setToken(tokenAtCaret(value, e.currentTarget.selectionStart));
  };
  const insertEmoji = ({ text, pad }) => {
    const el = textRef.current;
    const start = el ? el.selectionStart : s.text.length;
    const end = el ? el.selectionEnd : s.text.length;
    const res = insertAtCaret(s.text, start, end, text, { pad });
    update({ text: res.text });
    requestAnimationFrame(() => {
      textRef.current?.focus();
      textRef.current?.setSelectionRange(res.caret, res.caret);
    });
  };

  const pick = (replacement) => {
    const res = insertSuggestion(s.text, token, replacement);
    update({ text: res.text });
    setToken(null);
    requestAnimationFrame(() => {
      textRef.current?.focus();
      textRef.current?.setSelectionRange(res.caret, res.caret);
    });
  };

  const addFiles = async (files) => {
    // Files over the server's size limit are not sent at all; the rest go up as usual.
    const { fit, tooLarge } = splitBySize([...files], limits);
    tooLarge.forEach(({ file, limit }) => addNotice({
      kind: `tooLarge:${file.name}`,
      message: t('compose.fileTooLarge', { name: file.name, limit: megabytes(limit) }),
    }));
    // Dropped or pasted files follow the same rules as the media button: nothing after a video
    // or audio file, only images after images.
    const current = attachmentRules(composeStore.get().media);
    const allowed = current.closed ? [] : current.imagesOnly ? fit.filter((f) => f.type.startsWith('image/')) : fit;
    if (allowed.length < fit.length) addNotice({ kind: 'videoAlone', message: t('compose.videoAlone') });
    const list = allowed.slice(0, limits.maxMedia - s.media.length);
    for (const file of list) {
      const tempId = `tmp-${randomString(6)}`;
      update((st) => ({ media: [...st.media, { id: tempId, uploading: true, type: file.type.split('/')[0], preview_url: URL.createObjectURL(file) }] }));
      try {
        const media = await uploadFile(file);
        update((st) => ({ media: st.media.map((m) => (m.id === tempId ? media : m)) }));
      } catch (e) {
        toast(e.message || t('compose.uploadFailed'), 'error');
        update((st) => ({ media: st.media.filter((m) => m.id !== tempId) }));
      }
    }
  };

  // Files dragged onto the box are attached the same way. dragenter / dragleave also fire for
  // the elements inside, hence the counter.
  const dragDepth = useRef(0);
  const [dropping, setDropping] = useState(false);
  const canDrop = (e) => e.dataTransfer?.types?.includes('Files') && !s.poll && !s.quote && !rules.closed && s.media.length < limits.maxMedia;
  const dropHandlers = {
    onDragEnter: (e) => { if (canDrop(e)) { dragDepth.current++; setDropping(true); } },
    onDragOver: (e) => { if (canDrop(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } },
    onDragLeave: (e) => { if (canDrop(e) && --dragDepth.current <= 0) { dragDepth.current = 0; setDropping(false); } },
    onDrop: (e) => {
      dragDepth.current = 0;
      setDropping(false);
      if (!canDrop(e)) return;
      e.preventDefault();
      addFiles([...e.dataTransfer.files].filter((f) => /^(image|video|audio)\//.test(f.type)));
    },
  };

  // Pasting copied images (a screenshot, "Copy image" in a browser) attaches them like the
  // media button does; pasted text is left to the browser. Not while a poll is set, which
  // cannot go with media.
  // Notices about pasted links (original address, tracking parameters) and files too large to
  // upload, shown right above the submit button until acted on, closed or the post is sent.
  // One per kind: a new one replaces it.
  const [notices, setNotices] = useState([]);
  const dropNotice = (kind) => setNotices((list) => list.filter((n) => n.kind !== kind));
  const addNotice = (notice) => setNotices((list) => [...list.filter((n) => n.kind !== notice.kind), notice]);

  const onPaste = (e) => {
    const files = [...(e.clipboardData?.files || [])].filter((f) => /^(image|video|audio)\//.test(f.type));
    if (files.length && !s.poll && !s.quote) {
      e.preventDefault();
      addFiles(files);
      return;
    }
    const pasted = e.clipboardData?.getData('text') || '';
    swapPastedPostUrls(pasted);
    offerTrackingCleanup(pasted);
  };

  // Pasted links with tracking parameters (Facebook's share links, utm_… and the like): offer
  // to remove them. Nothing changes unless the writer agrees.
  const offerTrackingCleanup = (pasted) => {
    const pairs = urlsIn(pasted).map((u) => [u, withoutTracking(u)]).filter(([u, clean]) => clean !== u);
    if (!pairs.length) return;
    addNotice({
      kind: 'tracking',
      message: t('compose.trackingFound'),
      actionLabel: t('compose.removeTracking'),
      onAction: () => update((st) => ({ text: pairs.reduce((acc, [u, clean]) => acc.split(u).join(clean), st.text) })),
    });
  };

  // An address of this app pasted for a post is pasted as it is, then, once the post's original
  // address is known, replaced by that one (if it is still in the text), which works for every
  // reader. The writer can undo it; an undone address is left alone in this draft from then on.
  const swapPastedPostUrls = async (pasted) => {
    if (!appPostUrlsIn(pasted).length) return;
    // The paste event comes before the browser puts the text in: wait for that, or a post that
    // is already known (found at once) would be looked for in text that does not have it yet.
    await new Promise((resolve) => { setTimeout(resolve, 0); });
    const { replaced } = await replaceAppPostUrls(pasted, { keep: composeStore.get().keepUrls });
    const before = composeStore.get();
    const done = replaced.filter(([u]) => before.text.includes(u) && !before.keepUrls.includes(u));
    if (!done.length) return;
    const swap = (text, from, to) => done.reduce((acc, pair) => acc.split(pair[from]).join(pair[to]), text);
    const el = textRef.current;
    const caret = el && document.activeElement === el ? el.selectionStart : null;
    const text = swap(before.text, 0, 1);
    update({ text });
    if (caret !== null) {
      // The pasted address sits before the caret: keep the caret after it.
      const pos = Math.max(0, Math.min(text.length, caret + text.length - before.text.length));
      requestAnimationFrame(() => textRef.current?.setSelectionRange(pos, pos));
    }
    addNotice({
      kind: 'originalUrl',
      message: t('compose.originalUrl'),
      actionLabel: t('compose.undoOriginalUrl'),
      onAction: () => update((st) => ({ text: swap(st.text, 1, 0), keepUrls: [...st.keepUrls, ...done.map(([u]) => u)] })),
    });
  };

  /** The text to send: this app's post addresses become the originals; never holds posting up. */
  const textToSend = async () => {
    if (!appPostUrlsIn(s.text).length) return s.text;
    const timeout = new Promise((resolve) => { setTimeout(() => resolve(null), POST_URL_LOOKUP_LIMIT); });
    const result = await Promise.race([replaceAppPostUrls(s.text, { keep: s.keepUrls }).catch(() => null), timeout]);
    return result?.text ?? s.text;
  };

  const describe = (media) => openModal((close) => (
    <MediaDescriptionDialog
      media={media}
      editing={!!s.editId}
      language={s.language}
      onClose={close}
      onSave={async (description, focus, thumbnail) => {
        const withFocus = (m) => (focus ? { ...m, meta: { ...m.meta, focus } } : m);
        const merge = (next) => update((st) => ({ media: st.media.map((m) => (m.id === media.id ? next(m) : m)) }));
        merge((m) => withFocus({ ...m, description }));
        // Editing a published post sends both with the post itself (media_attributes).
        if (s.editId) return;
        try {
          if (thumbnail) {
            // A new preview picture goes up with the rest, as a form.
            const form = new FormData();
            form.append('description', description);
            if (focus) form.append('focus', `${focus.x},${focus.y}`);
            form.append('thumbnail', thumbnail);
            const saved = await api().request('PUT', `/api/v1/media/${media.id}`, { form }).then((r) => r.data);
            merge((m) => ({ ...m, preview_url: saved.preview_url || m.preview_url }));
          } else {
            await api().put(`/api/v1/media/${media.id}`, { description, focus: focus ? `${focus.x},${focus.y}` : undefined });
          }
        } catch (e) {
          toast(e.message, 'error');
        }
      }}
    />
  ));

  const submit = async (e) => {
    e?.preventDefault();
    if (!canPost) return;
    setBusy(true);
    const text = await textToSend();
    if (text !== s.text) update({ text });
    const body = {
      status: text,
      spoiler_text: s.spoilerOn ? s.spoiler : '',
      sensitive: s.media.length ? s.sensitive || (s.spoilerOn && !!s.spoiler) : undefined,
      visibility: s.visibility,
      language: s.language || undefined,
      quote_approval_policy: supportsQuotes() ? s.quotePolicy : undefined,
      in_reply_to_id: s.inReplyTo?.id,
      // A quote is set when the post is made; an edit cannot change it.
      quoted_status_id: s.editId ? undefined : s.quote?.id,
      media_ids: s.media.map((m) => m.id),
      poll: s.poll ? { options: s.poll.options.filter((o) => o.trim()), expires_in: s.poll.expires_in, multiple: s.poll.multiple } : undefined,
    };
    try {
      let status;
      if (s.editId) {
        body.media_attributes = s.media.map((m) => ({
          id: m.id,
          description: m.description || '',
          focus: m.meta?.focus ? `${m.meta.focus.x},${m.meta.focus.y}` : undefined,
        }));
        status = await api().put(`/api/v1/statuses/${s.editId}`, body);
      } else {
        status = await api().post('/api/v1/statuses', body, { headers: { 'Idempotency-Key': randomString(16) } });
      }
      putStatus(status);
      resetCompose();
      setNotices([]);
      toast(s.editId ? t('compose.edited') : t('compose.posted'));
      onPosted?.(status);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e);
    if (e.key === 'Escape') setToken(null);
  };

  // Quoting a followers-only post keeps the quote followers-only: the other choices are off.
  const allowedVis = quoteVisibilities(s.quote);
  const visItems = VISIBILITIES.map((v) => ({
    label: t(`visibility.${v}`),
    description: t(`visibility.${v}.hint`),
    icon: VIS_ICON[v],
    active: s.visibility === v,
    disabled: allowedVis ? !allowedVis.includes(v) : false,
    onClick: () => update({ visibility: v }),
  }));

  const visibilityMenu = (
    <DropdownMenu
      align="start"
      items={visItems}
      trigger={({ toggle, open }) => (header
        ? <Button variant="tonal" trailingIcon="expand" aria-label={t('compose.visibility', { v: t(`visibility.${s.visibility}`) })} aria-haspopup="menu" aria-expanded={open} onClick={toggle} disabled={!!s.editId}>{t(`visibility.${s.visibility}`)}</Button>
        : <IconButton icon={VIS_ICON[s.visibility]} label={t('compose.visibility', { v: t(`visibility.${s.visibility}`) })} active={open} aria-haspopup="menu" aria-expanded={open} onClick={toggle} disabled={!!s.editId} />
      )}
    />
  );
  const languageMenu = languages.length > 0 && (
    <DropdownMenu
      align={header ? 'end' : 'start'}
      items={languages.map((l) => ({
        label: l.name, active: s.language === l.code, onClick: () => update({ language: l.code }),
      }))}
      trigger={({ toggle, open }) => (header
        ? <Button variant="tonal" icon="translate" aria-label={t('compose.language')} title={t('compose.language')} aria-expanded={open} onClick={toggle}>{s.language.toUpperCase()}</Button>
        : (
          <button type="button" class="compose-form__language" aria-label={t('compose.language')} title={t('compose.language')} aria-expanded={open} onClick={toggle}>
            {s.language.toUpperCase()}
          </button>
        )
      )}
    />
  );
  // Header arrangement: round tools with a background, as in Mastodon 5; plain in the toolbar.
  const toolStyle = header ? { tonal: true, size: 'lg' } : {};
  // Who may quote the post (Mastodon 4.5+), behind a gear button as in Mastodon 5.
  const quotePolicyMenu = supportsQuotes() && (
    <DropdownMenu
      align={header ? 'end' : 'start'}
      items={[
        { heading: t('compose.quotePolicy') },
        ...QUOTE_POLICIES.map((p) => ({ label: t(`compose.quotePolicy.${p}`), active: s.quotePolicy === p, onClick: () => update({ quotePolicy: p }) })),
      ]}
      trigger={({ toggle, open }) => (
        <IconButton {...toolStyle} icon="settings" label={t('compose.quotePolicy')} active={open} filledWhenActive={false} aria-haspopup="menu" aria-expanded={open} onClick={toggle} />
      )}
    />
  );
  const openSpoiler = () => {
    update({ spoilerOn: true });
    requestAnimationFrame(() => spoilerRef.current?.querySelector('input')?.focus());
  };
  const counter = (
    <span class={`compose-form__counter${remaining < 0 ? ' is-over' : ''}`} aria-live="polite">
      {header ? `${used.toLocaleString()}/${limits.maxChars.toLocaleString()}` : remaining}
    </span>
  );
  const submitLabel = s.editId ? t('compose.save') : s.inReplyTo ? t('compose.reply') : t('compose.publish');
  const pollButton = (
    <IconButton
      {...toolStyle}
      icon="poll"
      label={s.poll ? t('compose.removePoll') : t('compose.addPoll')}
      active={!!s.poll}
      disabled={s.media.length > 0 || !!s.quote}
      onClick={() => update((st) => ({ poll: st.poll ? null : { options: ['', ''], expires_in: 86400, multiple: false } }))}
    />
  );
  const noticeList = notices.length > 0 && (
    <div class="compose-form__notices" role="status">
      {notices.map((n) => (
        <div key={n.kind} class="compose-form__notice">
          <span class="compose-form__notice-text">{n.message}</span>
          {n.onAction && <Button variant="link" size="sm" onClick={() => { dropNotice(n.kind); n.onAction(); }}>{n.actionLabel}</Button>}
          <IconButton icon="close" size="sm" label={t('compose.dismissNotice')} onClick={() => dropNotice(n.kind)} />
        </div>
      ))}
    </div>
  );
  const toolbar = (
    <div class="compose-form__toolbar">
      <input
        ref={fileRef}
        type="file"
        multiple
        hidden
        accept={(sessionStore.get().instance?.configuration?.media_attachments?.supported_mime_types || ['image/*', 'video/*', 'audio/*'])
          .filter((type) => !rules.imagesOnly || type.startsWith('image/')).join(',')}
        onChange={(e) => { addFiles(e.currentTarget.files); e.currentTarget.value = ''; }}
      />
      <IconButton {...toolStyle} icon="media" label={t('compose.addMedia')} disabled={!!s.poll || !!s.quote || rules.closed || s.media.length >= limits.maxMedia} onClick={() => fileRef.current.click()} />
      {!header && pollButton}
      {!header && visibilityMenu}
      <DropdownMenu
        align="start"
        label={t('emoji.picker')}
        content={({ close }) => <EmojiPicker emojis={customEmojis} onPick={(e) => { close(); insertEmoji(e); }} />}
        trigger={({ toggle, open }) => (
          <IconButton {...toolStyle} icon="emoji" label={t('emoji.picker')} active={open} aria-haspopup="dialog" aria-expanded={open} onClick={toggle} />
        )}
      />
      {header && pollButton}
      {!header && <IconButton {...toolStyle} icon="warning" label={t('compose.contentWarning')} active={s.spoilerOn} aria-pressed={s.spoilerOn} onClick={() => update((st) => ({ spoilerOn: !st.spoilerOn }))} />}
      {!header && languageMenu}
      {!header && quotePolicyMenu}
      {counter}
      {header && <Button type="submit" disabled={!canPost}>{submitLabel}</Button>}
    </div>
  );

  // Previews of the attachments: ALT (description) at the top left, mark as sensitive and
  // remove at the top right; a note under them while any has no description.
  const missingAlt = s.media.some((m) => !m.uploading && !m.description);
  // Blur and rearrange act on all the attachments, so they appear once, in the top right corner
  // of the whole area (before that preview's own remove button), as in Mastodon 5. In the grid
  // that corner is the second preview, or the only one.
  const cornerIndex = s.media.length > 1 ? 1 : 0;
  const allMediaActions = (
    <>
      <IconButton
        overlay
        icon={s.sensitive ? 'visibility' : 'visibility_off'}
        label={s.sensitive ? t('compose.unmarkSensitive') : t('compose.markSensitive')}
        aria-pressed={s.sensitive}
        onClick={() => update((st) => ({ sensitive: !st.sensitive }))}
      />
      {s.media.length > 1 && (
        <IconButton
          overlay
          icon="rearrange"
          label={t('compose.rearrange')}
          // Not while a file is still uploading: its place would be lost when it arrives.
          disabled={uploading}
          onClick={() => openModal((close) => <RearrangeDialog media={s.media} onClose={close} onSave={(ids) => update((st) => ({ media: reorderById(st.media, ids) }))} />)}
        />
      )}
    </>
  );
  // The quoted post, short, as in Mastodon 5; only a new post can drop it (an edit cannot).
  const quoteBlock = s.quote && (
    <QuotePreview status={s.quote} onRemove={s.editId ? undefined : () => update({ quote: null })} />
  );
  const mediaNotices = s.media.length > 0 && (
    <>
      {s.sensitive && (
        <div class="compose-form__notice compose-form__notice--warning" role="status">
          <Icon name="visibility_off" />
          <span class="compose-form__notice-text">{t('compose.blurNotice')}</span>
          <Button variant="link" size="sm" onClick={() => update({ sensitive: false })}>{t('compose.blurUndo')}</Button>
        </div>
      )}
      {rules.invalid && (
        <p class="compose-form__notice compose-form__notice--warning" role="alert">
          <Icon name="warning" />
          <span class="compose-form__notice-text">{t('compose.videoAlone')}</span>
        </p>
      )}
      {missingAlt && (
        <p class="compose-form__notice compose-form__notice--warning">
          <Icon name="warning" />
          <span class="compose-form__notice-text">{t(s.media.length > 1 ? 'compose.altMissingMany' : 'compose.altMissing')}</span>
        </p>
      )}
    </>
  );
  const mediaBlock = s.media.length > 0 && (
    <div class="compose-form__media">
      <MediaGrid items={s.media} compact>
        {s.media.slice(0, 4).map((m, i) => (
          <div key={m.id} class={`media-gallery__item compose-form__thumb${m.uploading ? ' is-uploading' : ''}${s.sensitive ? ' is-sensitive' : ''}`}>
            <AttachmentPreview media={m} />
            <div class="compose-form__thumb-actions">
              {!m.uploading && (
                <button type="button" class="media-badge media-badge--button" aria-label={t('compose.describe')} title={t('compose.describe')} onClick={() => describe(m)}>
                  <Icon name={m.description ? 'check' : 'add'} className="icon--sm" />ALT
                </button>
              )}
              <span class="compose-form__thumb-end">
                {i === cornerIndex && allMediaActions}
                <IconButton overlay icon="delete" label={t('compose.removeMedia')} onClick={() => update((st) => ({ media: st.media.filter((x) => x.id !== m.id) }))} />
              </span>
            </div>
          </div>
        ))}
      </MediaGrid>
      {!header && mediaNotices}
    </div>
  );

  return (
    <form class={`compose-form${header ? ' compose-form--header' : ''}`} onSubmit={submit}>
      {showAccount && me && !s.inReplyTo && (
        <AccountRow account={me} size="sm" flush />
      )}

      {/* Mastodon 5: visibility and language stay at the top, the notices and buttons at the
          bottom; the post itself (what it replies to, the warning, the text, the attachments)
          scrolls between them when the form has a limited height (the compose dialog). */}
      {header && (
        <div class="compose-form__header">
          {visibilityMenu}
          <span class="compose-form__header-end">
            {languageMenu}
            {quotePolicyMenu}
          </span>
        </div>
      )}

      <div class="compose-form__scroll">

      {s.inReplyTo && (
        <div class="compose-form__context">
          <div class="compose-form__context-head">
            <span>{t('compose.replyingTo')}</span>
            <IconButton icon="close" label={t('compose.cancelReply')} onClick={resetCompose} />
          </div>
          <div class="compose-form__context-account">
            <Avatar account={s.inReplyTo.account} size="xs" />
            <DisplayName account={s.inReplyTo.account} layout="inline" />
          </div>
          <p class="compose-form__context-text">{htmlToText(s.inReplyTo.content).slice(0, 200)}</p>
        </div>
      )}
      {s.editId && (
        <div class="compose-form__context compose-form__context--edit">
          <div class="compose-form__context-head">
            <span>{t('compose.editing')}</span>
            <IconButton icon="close" label={t('compose.cancelEdit')} onClick={resetCompose} />
          </div>
        </div>
      )}

      {header && !s.spoilerOn && (
        <Button variant="link" size="sm" icon="add" className="compose-form__add-cw" onClick={openSpoiler}>{t('compose.addContentWarning')}</Button>
      )}

      <div class={`compose-form__box${dropping ? ' is-drop-target' : ''}`} {...dropHandlers}>
        {s.spoilerOn && (
          <div class="compose-form__spoiler" ref={spoilerRef}>
            <TextInput variant="bare" value={s.spoiler} onInput={(v) => update({ spoiler: v })} placeholder={t('compose.spoilerPlaceholder')} aria-label={t('compose.spoilerPlaceholder')} />
            {header && <IconButton icon="close" size="sm" label={t('compose.removeContentWarning')} onClick={() => update({ spoilerOn: false })} />}
          </div>
        )}
        <div class="compose-form__text">
          <Textarea
            variant="bare"
            textareaRef={textRef}
            value={s.text}
            onInput={onTextInput}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            onBlur={() => setTimeout(() => setToken(null), 150)}
            placeholder={s.visibility === 'direct' ? t('compose.placeholderDirect') : t('compose.placeholder')}
            aria-label={t('compose.placeholder')}
            rows={5}
            autoGrow
          />
          <Autocomplete token={token} onPick={pick} />
        </div>

        {!header && quoteBlock}

        {!header && mediaBlock}

        {s.poll && (
          <div class="compose-form__poll">
            {s.poll.options.map((opt, i) => (
              <div key={i} class="compose-form__poll-option">
                <TextInput
                  value={opt}
                  maxLength={50}
                  placeholder={t('compose.pollOption', { n: i + 1 })}
                  aria-label={t('compose.pollOption', { n: i + 1 })}
                  onInput={(v) => update((st) => ({ poll: { ...st.poll, options: st.poll.options.map((o, j) => (j === i ? v : o)) } }))}
                />
                {s.poll.options.length > 2 && (
                  <IconButton icon="close" label={t('compose.pollRemoveOption')} onClick={() => update((st) => ({ poll: { ...st.poll, options: st.poll.options.filter((_, j) => j !== i) } }))} />
                )}
              </div>
            ))}
            <div class="compose-form__poll-footer">
              {s.poll.options.length < limits.maxPollOptions && (
                <Button size="sm" variant="secondary" icon="add" onClick={() => update((st) => ({ poll: { ...st.poll, options: [...st.poll.options, ''] } }))}>
                  {t('compose.pollAddOption')}
                </Button>
              )}
              <Select
                value={String(s.poll.expires_in)}
                onChange={(v) => update((st) => ({ poll: { ...st.poll, expires_in: Number(v) } }))}
                options={POLL_DURATIONS.map((d) => ({ value: String(d), label: durationLabel(d) }))}
                aria-label={t('compose.pollDuration')}
              />
              <Toggle checked={s.poll.multiple} onChange={(v) => update((st) => ({ poll: { ...st.poll, multiple: v } }))} label={t('compose.pollMultiple')} />
            </div>
          </div>
        )}

        {!header && toolbar}
      </div>

      {header && quoteBlock}
      {header && mediaBlock}
      </div>

      {noticeList}
      {header && mediaNotices && <div class="compose-form__notices">{mediaNotices}</div>}
      {header ? toolbar : (
        <div class="compose-form__submit">
          <Button type="submit" block disabled={!canPost}>{submitLabel}</Button>
        </div>
      )}
    </form>
  );
}
