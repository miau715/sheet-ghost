import { useMemo, useState } from 'preact/hooks';
import { Avatar } from './Avatar.jsx';
import { DisplayName } from './DisplayName.jsx';
import { Icon } from './Icon.jsx';
import { ActionBar } from './ActionBar.jsx';
import { ContentWarning } from './ContentWarning.jsx';
import { MediaGallery } from './MediaGallery.jsx';
import { Poll } from './Poll.jsx';
import { PreviewCard } from './PreviewCard.jsx';
import { renderContent, emojifyText, httpUrl } from '../lib/html.js';
import { relativeTime, fullDate, shortNumber } from '../lib/format.js';
import { t, locale } from '../lib/i18n.js';
import { navigate, statusPath, accountPath } from '../lib/router.js';
import { useStore } from '../lib/store.js';
import { useStatus, useAccount } from '../store/entities.js';
import { sessionStore } from '../store/session.js';
import { appearanceStore, playsAnimations } from '../store/appearance.js';
import { translateStatus } from '../store/actions.js';
import './StatusCard.css';

const VIS_ICON = { public: 'public', unlisted: 'unlisted', private: 'lock', direct: 'mail' };

/**
 * "Replied to Name" above a reply to someone else, as in Mastodon. The name comes from the
 * account if it is already loaded, else from the post's mention of it; with neither (the
 * mention was taken out), nothing is shown rather than a request per post.
 */
function ReplyTo({ status }) {
  const account = useAccount(status.in_reply_to_account_id);
  const mention = (status.mentions || []).find((m) => m.id === status.in_reply_to_account_id);
  const acct = account?.acct || mention?.acct;
  if (!acct) return null;
  const name = account ? emojifyText(account.display_name || account.username, account.emojis) : emojifyText(mention.username, []);
  const [before, after] = t('status.replyTo', { name: '\u0000' }).split('\u0000');
  return (
    <div class="status__prepend">
      <span class="status__thread-mark" aria-hidden="true" />
      <span class="status__prepend-text">
        {before}
        <a href={`#${accountPath(acct)}`} class="status__prepend-link status__prepend-link--plain"><bdi dangerouslySetInnerHTML={{ __html: name }} /></a>
        {after}
      </span>
    </div>
  );
}

/** Which server-side filter (if any) applies to a status in this context. */
function matchFilter(status, context) {
  const results = status.filtered || [];
  const hits = results.filter((r) => !context || (r.filter.context || []).includes(context));
  if (!hits.length) return null;
  const hide = hits.find((r) => r.filter.filter_action === 'hide');
  return hide ? { action: 'hide' } : { action: 'warn', title: hits.map((r) => r.filter.title).join(', ') };
}

// Quote states (Mastodon 4.5) that leave nothing to show, grouped by the message they get.
const QUOTE_MESSAGE = {
  pending: 'pending',
  rejected: 'removed',
  revoked: 'removed',
  deleted: 'deleted',
  unauthorized: 'unauthorized',
  blocked_account: 'hidden',
  blocked_domain: 'hidden',
  muted_account: 'hidden',
};

/** The post a status quotes, or why it cannot be shown. */
function QuotedPost({ quote }) {
  const id = quote.state === 'accepted' ? quote.quoted_status?.id : null;
  if (id) return <StatusCard id={id} variant="quote" />;
  return <div class="status__quote-unavailable">{t(`quote.${QUOTE_MESSAGE[quote.state] || 'unauthorized'}`)}</div>;
}

/**
 * A post. Reads the status from the shared cache so interactions in other columns stay in sync.
 *   id        status id (may be a boost wrapper)
 *   variant   timeline | detail | embedded (compact copy inside a notification)
 *             | quote (the post another one quotes, shown inside it)
 *   context   filter context: home | notifications | public | thread | account
 *   prepend   extra line above the post (notifications use this)
 *   thread    { prev, next }: in a thread, joined by a line to the post above / below it
 * The "post layout" appearance option picks classic (text under the avatar, full width) or
 * indented (name · time on one line, text in the same column as the name).
 */
export function StatusCard({ id, variant = 'timeline', context, prepend, unread = false, thread }) {
  const wrapper = useStatus(id);
  const inner = useStatus(wrapper?.reblog?.id);
  const prefs = useStore(sessionStore, (s) => s.preferences);
  const cardLayout = useStore(appearanceStore, (a) => a.card);
  const animate = useStore(appearanceStore, playsAnimations); // custom emoji in the text
  const status = wrapper?.reblog ? inner || wrapper.reblog : wrapper;

  const [expanded, setExpanded] = useState(() => !!prefs['reading:expand:spoilers']);
  const [showFiltered, setShowFiltered] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [translating, setTranslating] = useState(false);

  const contentHtml = useMemo(() => status && renderContent(status.content, status), [status?.content, status?.emojis, animate]);
  const spoilerHtml = useMemo(() => status && emojifyText(status.spoiler_text, status.emojis), [status?.spoiler_text, animate]);

  if (!wrapper || !status) return null;

  const filter = matchFilter(status, context);
  if (filter?.action === 'hide') return null;
  if (filter?.action === 'warn' && !showFiltered) {
    return (
      <article class="status status--filtered">
        <span>{t('status.filtered', { title: filter.title })}</span>
        <button type="button" class="status__inline-button" onClick={() => setShowFiltered(true)}>{t('status.showAnyway')}</button>
      </article>
    );
  }

  const isDetail = variant === 'detail';
  const isQuote = variant === 'quote';
  const isEmbedded = variant === 'embedded' || isQuote;
  const indented = cardLayout === 'indented' && !isEmbedded;
  // Media shown at first, by the account's setting. With the default one, sensitive media
  // (always the case behind a content warning) stays covered after the warning is opened,
  // and takes a second click, as in Mastodon.
  const mediaPref = prefs['reading:expand:media'];
  const mediaVisible = mediaPref === 'show_all' ? true : mediaPref === 'hide_all' ? false : !status.sensitive;
  const translation = showTranslation && status.translation;
  const instanceTranslation = sessionStore.get().instance?.configuration?.translation?.enabled;
  const canTranslate = instanceTranslation && status.language && !locale.startsWith(status.language) && (status.visibility === 'public' || status.visibility === 'unlisted') && status.content;

  const onTranslate = async () => {
    if (status.translation) { setShowTranslation((v) => !v); return; }
    setTranslating(true);
    try { await translateStatus(status.id); setShowTranslation(true); } finally { setTranslating(false); }
  };

  // Clicking on empty space in a post opens it; links, buttons and media keep their own behaviour.
  const onClick = (e) => {
    if (isDetail || e.defaultPrevented) return;
    // composedPath() is fixed when the event starts; e.target may already be detached
    // if a button handler re-rendered its icon before the event bubbled here.
    const path = e.composedPath();
    const inside = path.slice(0, path.indexOf(e.currentTarget));
    // The content warning's bar does nothing either, as in Mastodon: only its button opens it.
    const interactive = inside.some((el) => el.matches?.('a, button, video, audio, input, label, .poll, .content-warning__bar'));
    if (interactive) return;
    if (window.getSelection()?.toString()) return;
    navigate(statusPath(status));
    e.preventDefault(); // a quoted post sits inside another one, which must not open too
  };
  const onContentClick = (e) => {
    const a = e.target.closest('a[data-internal]');
    if (a) {
      e.preventDefault();
      navigate(a.getAttribute('href').slice(1));
    }
  };

  const time = (
    <a class="status__time" href={`#${statusPath(status)}`} title={fullDate(status.created_at)}>
      {/* Classic layout shows the visibility icon on every post, like Mastodon 4; the indented one names it in words instead. */}
      {!indented && !isQuote && <Icon name={VIS_ICON[status.visibility]} className="icon--sm" label={t(`visibility.${status.visibility}`)} />}
      <time datetime={status.created_at}>{relativeTime(status.created_at)}</time>
      {status.edited_at && <span class="status__edited">*</span>}
    </a>
  );

  const body = (
    <>
      <div
        class="status__content rich-text"
        lang={status.language || undefined}
        onClick={onContentClick}
        dangerouslySetInnerHTML={{ __html: translation ? renderContent(translation.content, status) : contentHtml }}
      />
      {canTranslate && (
        <div class="status__translate">
          {translation && <span>{t('status.translatedFrom', { lang: translation.detected_source_language, provider: translation.provider })}</span>}
          <button type="button" class="status__inline-button" onClick={onTranslate} disabled={translating}>
            {translating ? t('status.translating') : translation ? t('status.showOriginal') : t('status.translate')}
          </button>
        </div>
      )}
      {status.poll && <Poll poll={status.poll} statusId={status.id} isOwn={status.account.id === sessionStore.get().me?.id} />}
      {variant === 'embedded' && status.media_attachments?.length > 0 && (
        <div class="status__attachments">
          <Icon name="media" className="icon--sm" /> {t('status.attachments', { count: status.media_attachments.length })}
        </div>
      )}
      {variant !== 'embedded' && status.media_attachments?.length > 0 && (
        // Opening a content warning also reveals its media, like Mastodon.
        <MediaGallery media={status.media_attachments} sensitive={status.sensitive} defaultVisible={mediaVisible} />
      )}
      {!isEmbedded && !status.media_attachments?.length && !status.poll && !status.quote && status.card && <PreviewCard card={status.card} large={isDetail} />}
      {/* A quote inside a quote is only mentioned, as in Mastodon. */}
      {status.quote && (isEmbedded
        ? <div class="status__quote-unavailable">{t('quote.nested')}</div>
        : <QuotedPost quote={status.quote} />)}
    </>
  );

  return (
    <article
      class={`status status--${variant}${indented ? ' status--indented' : ''}${unread ? ' is-unread' : ''}${thread?.prev ? ' status--thread-prev' : ''}${thread?.next ? ' status--thread-next' : ''}`}
      onClick={onClick}
      tabIndex={isDetail || isQuote ? -1 : 0}
      data-status-id={status.id}
      aria-label={`${status.account.display_name || status.account.username}: ${status.spoiler_text || ''}`}
      onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) navigate(statusPath(status)); }}
    >
      {prepend}
      {wrapper.reblog && (
        <div class="status__prepend">
          <Icon name="boost" className="status__prepend-icon icon--sm" />
          <a href={`#${accountPath(wrapper.account)}`} class="status__prepend-link">
            <bdi dangerouslySetInnerHTML={{ __html: emojifyText(wrapper.account.display_name || wrapper.account.username, wrapper.account.emojis) }} />
          </a>
          <span>{t('status.boosted')}</span>
        </div>
      )}
      {/* A reply to the author's own post, outside its thread: "Continued thread", as in Mastodon. */}
      {!wrapper.reblog && context !== 'thread' && variant !== 'embedded' && !isDetail
        && status.in_reply_to_id && status.in_reply_to_account_id === status.account.id && (
        <div class="status__prepend">
          <span class="status__thread-mark" aria-hidden="true" />
          <span>{t('status.continuedThread')}</span>
        </div>
      )}
      {!wrapper.reblog && context !== 'thread' && variant !== 'embedded' && !isDetail
        && status.in_reply_to_id && status.in_reply_to_account_id !== status.account.id && <ReplyTo status={status} />}
      {!wrapper.reblog && status.pinned && context === 'account' && (
        <div class="status__prepend">
          <Icon name="pin" className="status__prepend-icon icon--sm" />
          <span>{t('status.pinned')}</span>
        </div>
      )}

      {indented ? (
        <header class="status__header">
          <a class="status__avatar" href={`#${accountPath(status.account)}`} tabIndex={-1} aria-hidden="true">
            <Avatar account={status.account} size="md" overlay={wrapper.reblog ? wrapper.account : undefined} />
          </a>
          <div class="status__byline">
            <div class="status__name-line">
              <a class="status__account" href={`#${accountPath(status.account)}`}>
                <DisplayName account={status.account} part="name" />
              </a>
              {status.visibility !== 'public' && (
                <span class="status__audience">
                  {t(`status.audience.${status.visibility}`)}
                  {status.mentions?.length > 0 && ` ${t('status.audienceOthers', { count: status.mentions.length })}`}
                </span>
              )}
              {time}
            </div>
            <a class="status__account" href={`#${accountPath(status.account)}`} tabIndex={-1}>
              <DisplayName account={status.account} part="acct" />
            </a>
          </div>
        </header>
      ) : (
        <header class="status__header">
          <a class="status__account" href={`#${accountPath(status.account)}`}>
            <Avatar
              account={status.account}
              size={isEmbedded ? 'xs' : 'md'}
              overlay={wrapper.reblog && !isEmbedded ? wrapper.account : undefined}
            />
            <DisplayName account={status.account} layout={isEmbedded ? 'inline' : 'stacked'} />
          </a>
          {!isDetail && (!isEmbedded || isQuote) && time}
        </header>
      )}

      {status.spoiler_text ? (
        <ContentWarning spoilerHtml={spoilerHtml} expanded={expanded} onToggle={() => setExpanded((v) => !v)} variant={indented ? 'prominent' : 'classic'}>
          {body}
        </ContentWarning>
      ) : body}


      {isDetail && !indented && (
        <div class="status__detail-meta">
          <a href={httpUrl(status.url)} target="_blank" rel="noopener noreferrer">
            <time datetime={status.created_at}>{fullDate(status.created_at)}</time>
          </a>
          {status.edited_at && <span>· {t('status.editedAt', { date: fullDate(status.edited_at) })}</span>}
          <span>· <Icon name={VIS_ICON[status.visibility]} className="icon--sm" label={t(`visibility.${status.visibility}`)} /></span>
          {status.application?.name && <span>· {status.application.name}</span>}
          <span class="status__detail-counts">
            <span><strong>{shortNumber(status.reblogs_count)}</strong> {t('status.boostsCount', { count: status.reblogs_count })}</span>
            <span><strong>{shortNumber(status.favourites_count)}</strong> {t('status.favouritesCount', { count: status.favourites_count })}</span>
          </span>
        </div>
      )}

      {!isEmbedded && <ActionBar status={status} variant={isDetail ? 'detail' : 'timeline'} arrangement={indented ? 'grouped' : 'spread'} />}

      {/* Indented layout, like Mastodon 5: date, app and visibility, then every count, under the buttons. */}
      {isDetail && indented && (
        <div class="status__detail-info">
          <div class="status__detail-line">
            <a href={httpUrl(status.url)} target="_blank" rel="noopener noreferrer">
              <time datetime={status.created_at}>{fullDate(status.created_at)}</time>
            </a>
            {status.edited_at && <span>{t('status.editedAt', { date: fullDate(status.edited_at) })}</span>}
            {status.application?.name && <span>{status.application.name}</span>}
            <span>{t(`visibility.${status.visibility}`)}</span>
          </div>
          <div class="status__detail-line">
            <span>{shortNumber(status.replies_count || 0)} {t('status.repliesCount', { count: status.replies_count })}</span>
            {typeof status.quotes_count === 'number' && <span>{shortNumber(status.quotes_count)} {t('status.quotesCount', { count: status.quotes_count })}</span>}
            <span>{shortNumber(status.reblogs_count || 0)} {t('status.boostsCount', { count: status.reblogs_count })}</span>
            <span>{shortNumber(status.favourites_count || 0)} {t('status.favouritesCount', { count: status.favourites_count })}</span>
          </div>
        </div>
      )}
    </article>
  );
}
