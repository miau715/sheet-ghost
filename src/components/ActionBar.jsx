import { IconButton } from './Button.jsx';
import { DropdownMenu } from './DropdownMenu.jsx';
import { confirmDialog, openModal } from './Dialog.jsx';
import { obfuscatedCount, shortNumber } from '../lib/format.js';
import { t } from '../lib/i18n.js';
import { navigate, statusPath } from '../lib/router.js';
import { useStore } from '../lib/store.js';
import { sessionStore, isSignInRequired, requireSignIn, supportsQuotes } from '../store/session.js';
import { appearanceStore } from '../store/appearance.js';
import { quoteAbility } from '../lib/quote.js';
import { toggleStatus, deleteStatus, accountAction } from '../store/actions.js';
import { startReply, startMention, startFromSource, startQuote, mayReplaceDraft } from '../store/compose.js';
import { api } from '../store/session.js';
import { toast } from './Toast.jsx';
import { ReportDialog } from '../app/ReportDialog.jsx';
import { EditHistoryDialog } from '../app/EditHistoryDialog.jsx';
import { EmbedDialog } from '../app/EmbedDialog.jsx';
import { openMuteDialog } from '../app/MuteDialog.jsx';
import { httpUrl } from '../lib/html.js';
import './ActionBar.css';

function run(promise) {
  promise.catch((e) => { if (!isSignInRequired(e)) toast(e.message || t('error.generic'), 'error'); });
}

function copyLink(status) {
  navigator.clipboard?.writeText(status.url || status.uri).then(() => toast(t('status.linkCopied')));
}

/** The system share sheet where there is one, otherwise the link is copied. */
export function shareStatus(status) {
  if (navigator.share) navigator.share({ url: status.url || status.uri }).catch(() => {});
  else copyLink(status);
}

/**
 * The "more" menu of a post. Used under the post and in the header of a post's own page.
 * variant: timeline | detail (the post is already open, so no "open" item)
 */
export function StatusMenu({ status, variant = 'timeline', size = 'md' }) {
  const me = useStore(sessionStore, (s) => s.me);
  const isOwn = me && status.account.id === me.id;
  const remote = httpUrl(status.url) && !status.url.startsWith(sessionStore.get().client.origin);
  const guest = !me; // reading without signing in: only the items about the post's address

  const doDelete = async (redraft) => {
    // Asked before deleting: the deleted post's text would be lost if the writer then kept the draft.
    if (redraft && !(await mayReplaceDraft())) return;
    const ok = await confirmDialog({
      title: redraft ? t('status.redraftConfirmTitle') : t('status.deleteConfirmTitle'),
      message: redraft ? t('status.redraftConfirm') : t('status.deleteConfirm'),
      confirmLabel: redraft ? t('status.redraft') : t('status.delete'),
    });
    if (!ok) return;
    run(deleteStatus(status.id).then((source) => {
      if (redraft) startFromSource({ ...status, media_attachments: source.media_attachments || status.media_attachments }, source, { replace: true });
    }));
  };

  const doEdit = () => run(
    api().get(`/api/v1/statuses/${status.id}/source`).then((source) => startFromSource(status, source, { edit: true })),
  );

  const confirmAccount = async (action, titleKey, messageKey) => {
    const ok = await confirmDialog({
      title: t(titleKey, { name: status.account.acct }),
      message: t(messageKey, { name: status.account.acct }),
      confirmLabel: t(titleKey, { name: '' }).trim(),
    });
    if (ok) run(accountAction(status.account.id, action).then(() => toast(t('status.done'))));
  };

  const items = [
    variant !== 'detail' && { label: t('status.open'), icon: 'external', onClick: () => navigate(statusPath(status)) },
    { label: t('status.copyLink'), icon: 'copy', onClick: () => copyLink(status) },
    remote && { label: t('status.openOriginal'), icon: 'external', href: status.url, external: true },
    navigator.share && { label: t('status.share'), icon: 'share', onClick: () => shareStatus(status) },
    // Only public posts can be embedded (the server's oEmbed endpoint refuses the others).
    status.visibility === 'public' && httpUrl(status.url) && { label: t('status.embed'), icon: 'code', onClick: () => openModal((close) => <EmbedDialog status={status} onClose={close} />) },
    status.edited_at && { label: t('status.editHistory'), icon: 'edit', onClick: () => openModal((close) => <EditHistoryDialog status={status} onClose={close} />) },
    null,
    ...(guest ? [] : isOwn
      ? [
          (status.visibility === 'public' || status.visibility === 'unlisted' || status.visibility === 'private') && {
            label: status.pinned ? t('status.unpin') : t('status.pin'), icon: 'pin', onClick: () => run(toggleStatus(status.id, 'pin')),
          },
          { label: status.muted ? t('status.unmuteConversation') : t('status.muteConversation'), icon: 'mute', onClick: () => run(toggleStatus(status.id, 'mute')) },
          null,
          { label: t('status.edit'), icon: 'edit', onClick: doEdit },
          { label: t('status.delete'), icon: 'delete', onClick: () => doDelete(false), danger: true },
          { label: t('status.redraft'), icon: 'refresh', onClick: () => doDelete(true), danger: true },
        ]
      : [
          { label: t('status.mention', { name: status.account.acct }), icon: 'mail', onClick: () => startMention(status.account) },
          { label: t('status.direct', { name: status.account.acct }), icon: 'mail', onClick: () => startMention(status.account, true) },
          null,
          { label: t('status.muteAccount', { name: status.account.acct }), icon: 'mute', onClick: () => openMuteDialog(status.account) },
          { label: t('status.blockAccount', { name: status.account.acct }), icon: 'block', danger: true, onClick: () => confirmAccount('block', 'account.blockTitle', 'account.blockConfirm') },
          { label: t('status.report', { name: status.account.acct }), icon: 'flag', danger: true, onClick: () => openModal((close) => <ReportDialog account={status.account} status={status} onClose={close} />) },
        ]),
  ];

  return (
    <DropdownMenu
      items={items}
      trigger={({ toggle, open }) => (
        <IconButton icon="more" label={t('status.more')} size={size} active={open} aria-haspopup="menu" aria-expanded={open} onClick={toggle} />
      )}
    />
  );
}

/** Bookmark toggle; under the post and in the header of a post's own page. */
export function BookmarkButton({ status, size = 'md' }) {
  return (
    <IconButton
      icon="bookmark"
      label={status.bookmarked ? t('status.unbookmark') : t('status.bookmark')}
      tone="bookmark"
      size={size}
      active={status.bookmarked}
      aria-pressed={!!status.bookmarked}
      onClick={() => requireSignIn() && run(toggleStatus(status.id, 'bookmark'))}
      data-hotkey="bookmark"
    />
  );
}

const QUOTE_REASON = { followers: 'status.quoteFollowersOnly', denied: 'status.cannotQuote', direct: 'status.cannotQuote' };

/**
 * The boost button. On a server that takes quotes it opens a menu with "Boost" and "Quote",
 * like Mastodon's; Shift+click (and the b key) still boosts at once. Quote is greyed out, with
 * the reason under it, when the post's author does not let this person quote it.
 */
function BoostButton({ status, size, label, canBoost, counter, onMedia = false, onLeave }) {
  const boost = () => requireSignIn() && run(toggleStatus(status.id, 'reblog', !status.reblogged ? { visibility: 'public' } : undefined));
  const common = {
    icon: 'boost', tone: 'boost', size, onMedia, active: status.reblogged, filledWhenActive: false, counter, 'data-hotkey': 'boost',
  };
  if (!canBoost || !supportsQuotes() || !sessionStore.get().me) {
    return <IconButton {...common} label={label} disabled={!canBoost} aria-pressed={!!status.reblogged} onClick={boost} />;
  }
  const quote = quoteAbility(status);
  const items = [
    { label, icon: 'boost', onClick: boost },
    {
      label: quote.manual ? t('status.requestQuote') : t('status.quote'),
      icon: 'quote',
      description: quote.manual ? t('status.quoteManualReview') : quote.can ? undefined : t(QUOTE_REASON[quote.reason]),
      disabled: !quote.can,
      onClick: () => { onLeave?.(); startQuote(status); },
    },
  ];
  return (
    <DropdownMenu
      align="start"
      items={items}
      trigger={({ toggle, open }) => (
        <IconButton
          {...common}
          label={t('status.reblogOrQuote')}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={(e) => (e.shiftKey ? boost() : toggle(e))}
        />
      )}
    />
  );
}

/**
 * Reply / boost / favourite / bookmark / more buttons under a post.
 * variant: timeline | detail (a post's own page)
 * The appearance options decide the arrangement (actionBar: grouped = reply / boost / favourite
 * with share, bookmark and more pushed right; spread = spaced across the bar) and the numbers
 * (counts: all, 0 included | nonzero | none). Replies show as 1 / 1+ when only non-zero counts
 * are shown, as Mastodon 4 did.
 * variant media: the media viewer's bar, as in Mastodon: reply / boost / favourite and a button
 * that opens the post, light on the dark viewer. onLeave closes the viewer before replying,
 * quoting or opening the post.
 */
export function ActionBar({ status, variant = 'timeline', onLeave }) {
  const me = useStore(sessionStore, (s) => s.me);
  const arrangement = useStore(appearanceStore, (a) => a.actionBar);
  const counts = useStore(appearanceStore, (a) => a.counts);
  const isOwn = me && status.account.id === me.id;
  const canBoost = status.visibility === 'public' || status.visibility === 'unlisted' || (isOwn && status.visibility === 'private');
  const onMedia = variant === 'media';
  const grouped = arrangement === 'grouped' && !onMedia;
  const size = 'md'; // the same size on a post's own page, as in Mastodon 5
  const count = (n) => (counts === 'all' ? shortNumber(n || 0) : counts === 'nonzero' && n ? shortNumber(n) : undefined);
  const replyCount = counts === 'nonzero' ? obfuscatedCount(status.replies_count) || undefined : count(status.replies_count);

  const boostLabel = !canBoost
    ? (status.visibility === 'direct' ? t('status.cannotBoostDirect') : t('status.cannotBoostPrivate'))
    : status.reblogged ? t('status.unboost') : (isOwn && status.visibility === 'private' ? t('status.boostPrivate') : t('status.boost'));

  return (
    <div class={`action-bar action-bar--${variant} action-bar--${arrangement}`}>
      <IconButton
        icon={status.in_reply_to_id ? 'reply_all' : 'reply'}
        label={t('status.reply')}
        size={size}
        counter={replyCount}
        onMedia={onMedia}
        onClick={() => { onLeave?.(); startReply(status); }}
        data-hotkey="reply"
      />
      <BoostButton
        status={status}
        size={size}
        label={boostLabel}
        canBoost={canBoost}
        counter={count(status.reblogs_count)}
        onMedia={onMedia}
        onLeave={onLeave}
      />
      <IconButton
        icon="star"
        label={status.favourited ? t('status.unfavourite') : t('status.favourite')}
        tone="favourite"
        size={size}
        active={status.favourited}
        aria-pressed={!!status.favourited}
        counter={count(status.favourites_count)}
        onMedia={onMedia}
        onClick={() => requireSignIn() && run(toggleStatus(status.id, 'favourite'))}
        data-hotkey="favourite"
      />
      {onMedia ? (
        <IconButton icon="external" label={t('media.openPost')} size={size} onMedia onClick={() => { onLeave?.(); navigate(statusPath(status)); }} />
      ) : (
        <>
          {grouped && <span class="action-bar__spacer" />}
          {grouped && <IconButton icon="share" label={t('status.share')} size={size} onClick={() => shareStatus(status)} />}
          <BookmarkButton status={status} size={size} />
          <StatusMenu status={status} variant={variant} size={size} />
        </>
      )}
    </div>
  );
}
