// Top of a profile page: header image, avatar, names, follow button, bio, fields, counts.
import { Avatar } from '../components/Avatar.jsx';
import { DisplayName } from '../components/DisplayName.jsx';
import { Button, IconButton } from '../components/Button.jsx';
import { DropdownMenu } from '../components/DropdownMenu.jsx';
import { InfoPanel } from '../components/InfoPanel.jsx';
import { Icon } from '../components/Icon.jsx';
import { AccountFields } from '../components/AccountFields.jsx';
import { confirmDialog, openModal } from '../components/Dialog.jsx';
import { toast } from '../components/Toast.jsx';
import { renderContent, httpUrl } from '../lib/html.js';
import { shortNumber } from '../lib/format.js';
import { t, locale } from '../lib/i18n.js';
import { navigate, accountPath } from '../lib/router.js';
import { useStore } from '../lib/store.js';
import { relationships, accountAction } from '../store/actions.js';
import { sessionStore, api, serverAtLeast, isGuest, requireSignIn, isSignInRequired } from '../store/session.js';
import { appearanceStore } from '../store/appearance.js';
import { startMention } from '../store/compose.js';
import { ReportDialog } from './ReportDialog.jsx';
import { AddToListDialog } from './AddToListDialog.jsx';
import { AccountNoteDialog } from './AccountNoteDialog.jsx';
import { openMuteDialog } from './MuteDialog.jsx';
import './AccountHeader.css';

/**
 * The full @username@server, which opens a short explanation of what a handle is, with a
 * button that copies it (the "summary" profile header).
 */
function HandleInfo({ username, server }) {
  const handle = `@${username}@${server}`;
  const copy = (close) => navigator.clipboard?.writeText(handle).then(() => { toast(t('account.handleInfo.copied')); close(); });
  return (
    <DropdownMenu
      align="start"
      label={t('account.handleInfo')}
      trigger={({ toggle, open }) => (
        <button type="button" class="account-header__handle" onClick={toggle} aria-expanded={open} aria-label={`${handle}, ${t('account.handleInfo')}`}>
          <span>{handle}</span>
          <Icon name="help" className="icon--sm" />
        </button>
      )}
      content={({ close }) => (
        <InfoPanel
          size="md"
          title={t('account.handleInfo.title')}
          actions={<Button variant="secondary" icon="copy" onClick={() => copy(close)}>{t('account.handleInfo.copy')}</Button>}
        >
          <ul class="handle-info__parts">
            <li><Icon name="at" /><span><strong>{username}</strong> {t('account.handleInfo.username')}</span></li>
            <li><Icon name="public" /><span><strong>{server}</strong> {t('account.handleInfo.server')}</span></li>
          </ul>
          <p class="info-panel__text--secondary">{t('account.handleInfo.body')}</p>
        </InfoPanel>
      )}
    />
  );
}

/** Runs an account action, then says it is done (or what went wrong). */
const runAction = (p) => p.then(() => toast(t('status.done'))).catch((e) => { if (!isSignInRequired(e)) toast(e.message, 'error'); });

/** Menu item: feature a followed account on one's own profile (Mastodon 4.4+), or stop. */

/** The server's own profile editor: in the web app from Mastodon 5, a settings page before. */
export const editProfileUrl = () => `${sessionStore.get().client.origin}${serverAtLeast('5.0') ? '/profile/edit' : '/settings/profile'}`;

export const endorseItem = (account, rel) => rel?.following && serverAtLeast('4.4') && {
  label: rel.endorsed ? t('account.unendorse') : t('account.endorse'),
  icon: 'person',
  onClick: () => runAction(accountAction(account.id, rel.endorsed ? 'unendorse' : 'endorse')),
};

/** Menu item: add the account to custom feeds (lists) or take it out of them. */
export const addToListItem = (account) => ({
  label: t('account.addToList'), icon: 'list', onClick: () => openModal((close) => <AddToListDialog account={account} onClose={close} />),
});

export function FollowButton({ account, rel, block = false }) {
  // A guest sees the button, which offers to sign in.
  if (!rel) return isGuest() ? <Button block={block} onClick={requireSignIn}>{t('account.follow')}</Button> : null;
  if (rel.blocking) {
    return <Button block={block} variant="danger" onClick={() => accountAction(account.id, 'unblock')}>{t('account.unblock')}</Button>;
  }
  if (rel.following || rel.requested) {
    const unfollow = async () => {
      if (rel.following) {
        const ok = await confirmDialog({ title: t('account.unfollowTitle'), message: t('account.unfollowConfirm', { name: account.acct }), confirmLabel: t('account.unfollow') });
        if (!ok) return;
      }
      accountAction(account.id, 'unfollow');
    };
    return <Button block={block} variant="secondary" onClick={unfollow}>{rel.requested ? t('account.requested') : t('account.unfollow')}</Button>;
  }
  return <Button block={block} onClick={() => accountAction(account.id, 'follow')}>{rel.followed_by ? t('account.followBack') : t('account.follow')}</Button>;
}

export function AccountHeader({ account }) {
  const me = useStore(sessionStore, (s) => s.me);
  const rel = useStore(relationships, (r) => r[account.id]);
  const isMe = me?.id === account.id;
  const profile = useStore(appearanceStore, (a) => a.profile);
  const summary = profile === 'summary';
  const instance = sessionStore.get().instance;
  const serverDomain = instance?.domain || instance?.uri || new URL(sessionStore.get().client.origin).host;
  const domain = account.acct.includes('@') ? account.acct.split('@')[1] : null;
  const run = runAction;

  const editNote = () => openModal((close) => <AccountNoteDialog account={account} note={rel?.note || ''} onClose={close} />);

  const confirmThen = async (action, titleKey, messageKey) => {
    const ok = await confirmDialog({ title: t(titleKey, { name: account.acct }), message: t(messageKey, { name: account.acct }), confirmLabel: t(titleKey, { name: '' }).trim() });
    if (ok) run(accountAction(account.id, action));
  };

  // A guest only gets the link to the original page; everything else needs an account.
  const menu = !me ? [httpUrl(account.url) && { label: t('status.openOriginal'), icon: 'external', href: account.url, external: true }]
    : isMe
    ? [
        { label: t('account.editProfile'), icon: 'edit', href: editProfileUrl(), external: true },
        { label: t('nav.preferences'), icon: 'settings', href: `${sessionStore.get().client.origin}/settings/preferences`, external: true },
        null,
        { label: t('column.blocks'), icon: 'block', onClick: () => navigate('/blocks') },
        { label: t('column.mutes'), icon: 'mute', onClick: () => navigate('/mutes') },
        { label: t('column.followedTags'), icon: 'hashtag', onClick: () => navigate('/followed_tags') },
      ]
    : [
        { label: t('status.mention', { name: account.acct }), icon: 'mail', onClick: () => startMention(account) },
        { label: t('status.direct', { name: account.acct }), icon: 'mail', onClick: () => startMention(account, true) },
        rel?.following && {
          label: rel.showing_reblogs ? t('account.hideReblogs') : t('account.showReblogs'),
          icon: 'boost',
          onClick: () => run(accountAction(account.id, 'follow', { reblogs: !rel.showing_reblogs })),
        },
        rel?.following && {
          label: rel.notifying ? t('account.stopNotify') : t('account.notify'),
          icon: 'notifications',
          onClick: () => run(accountAction(account.id, 'follow', { notify: !rel.notifying })),
        },
        endorseItem(account, rel),
        addToListItem(account),
        rel && { label: rel.note ? t('account.editNote') : t('account.addNote'), icon: 'edit', onClick: editNote },
        httpUrl(account.url) && { label: t('status.openOriginal'), icon: 'external', href: account.url, external: true },
        null,
        rel?.muting
          ? { label: t('account.unmute'), icon: 'mute', onClick: () => run(accountAction(account.id, 'unmute')) }
          : { label: t('status.muteAccount', { name: account.acct }), icon: 'mute', onClick: () => openMuteDialog(account) },
        rel?.blocking
          ? { label: t('account.unblock'), icon: 'block', onClick: () => run(accountAction(account.id, 'unblock')) }
          : { label: t('status.blockAccount', { name: account.acct }), icon: 'block', danger: true, onClick: () => confirmThen('block', 'account.blockTitle', 'account.blockConfirm') },
        { label: t('status.report', { name: account.acct }), icon: 'flag', danger: true, onClick: () => openModal((close) => <ReportDialog account={account} onClose={close} />) },
        domain && (rel?.domain_blocking
          ? { label: t('account.unblockDomain', { domain }), icon: 'block', onClick: () => run(api().del('/api/v1/domain_blocks', { domain })) }
          : { label: t('account.blockDomain', { domain }), icon: 'block', danger: true, onClick: async () => {
              const ok = await confirmDialog({ title: t('account.blockDomain', { domain }), message: t('account.blockDomainConfirm', { domain }), confirmLabel: t('account.blockDomainShort') });
              if (ok) run(api().post('/api/v1/domain_blocks', { domain }));
            } }),
      ];

  const joined = new Date(account.created_at).toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
  const base = accountPath(account);
  const joinedYear = new Date(account.created_at).toLocaleDateString(locale, { year: 'numeric' });

  const buttons = (
    <div class="account-header__buttons">
      {rel?.notifying && <Icon name="notifications" filled label={t('account.notifying')} className="account-header__notify" />}
      {isMe ? (
        <Button variant="secondary" href={editProfileUrl()} target="_blank" rel="noopener noreferrer">{t('account.editProfile')}</Button>
      ) : (
        <FollowButton account={account} rel={rel} />
      )}
      <DropdownMenu
        items={menu}
        trigger={({ toggle, open }) => <IconButton icon="more" size="lg" label={t('status.more')} active={open} onClick={toggle} aria-haspopup="menu" aria-expanded={open} />}
      />
    </div>
  );
  const badges = (
    <div class="account-header__badges">
      {(account.roles || []).filter((r) => r?.name).map((r) => (
        // A role the server shows on the profile (sponsor, moderator ...), with the server
        // that gave it. Drawn like the other badges, as Mastodon 4.5 does, whatever colour
        // the server gives the role.
        <span key={r.id || r.name} class="account-header__badge">
          <Icon name="person" className="icon--sm" />
          {r.name} <span class="account-header__badge-domain">({domain || serverDomain})</span>
        </span>
      ))}
      {rel?.followed_by && <span class="account-header__badge">{t('account.followsYou')}</span>}
      {account.bot && <span class="account-header__badge">{t('account.bot')}</span>}
      {account.group && <span class="account-header__badge">{t('account.group')}</span>}
      {account.locked && <span class="account-header__badge"><Icon name="lock" className="icon--sm" /> {t('account.locked')}</span>}
      {rel?.blocking && <span class="account-header__badge">{t('account.blocked')}</span>}
      {rel?.muting && <span class="account-header__badge">{t('account.muted')}</span>}
    </div>
  );

  return (
    <div class={`account-header account-header--${profile}`}>
      <div class="account-header__image">
        {account.header_static && !/missing\.png$/.test(account.header_static) && <img src={account.header_static} alt="" />}
      </div>
      <div class="account-header__bar">
        <Avatar account={account} size="lg" ring />
        {!summary && buttons}
      </div>
      <div class="account-header__info">
        {summary ? (
          <div class="account-header__title">
            <div class="account-header__names">
              <DisplayName account={account} size="lg" part="name" />
              <HandleInfo username={account.username} server={domain || serverDomain} />
            </div>
            {buttons}
          </div>
        ) : <DisplayName account={account} size="lg" />}
        {badges}
        {summary && (
          <div class="account-header__stats">
            <a class="account-header__stat" href={`#${base}/followers`}><span>{t('account.followers')}</span><strong>{shortNumber(account.followers_count)}</strong></a>
            <a class="account-header__stat" href={`#${base}/following`}><span>{t('account.following')}</span><strong>{shortNumber(account.following_count)}</strong></a>
            <a class="account-header__stat" href={`#${base}`}><span>{t('account.posts')}</span><strong>{shortNumber(account.statuses_count)}</strong></a>
            <span class="account-header__stat"><span>{t('account.joinedLabel')}</span><strong>{joinedYear}</strong></span>
          </div>
        )}
        {account.note && (
          <div
            class="account-header__note rich-text rich-text--compact"
            onClick={(e) => {
              const a = e.target.closest('a[data-internal]');
              if (a) { e.preventDefault(); navigate(a.getAttribute('href').slice(1)); }
            }}
            dangerouslySetInnerHTML={{ __html: renderContent(account.note, { emojis: account.emojis }) }}
          />
        )}
        {!isMe && rel?.note && (
          <button type="button" class="account-header__private-note" onClick={editNote} title={t('account.editNote')}>
            <span class="account-header__private-note-label">{t('account.note')}</span>
            <span class="account-header__private-note-text">{rel.note}</span>
          </button>
        )}
        <AccountFields account={account} variant={summary ? 'cards' : 'boxed'} />
        {!summary && (
          <>
            <div class="account-header__joined">{t('account.joined', { date: joined })}</div>
            <div class="account-header__counts">
              <a href={`#${base}`}><strong>{shortNumber(account.statuses_count)}</strong> {t('account.posts')}</a>
              <a href={`#${base}/following`}><strong>{shortNumber(account.following_count)}</strong> {t('account.following')}</a>
              <a href={`#${base}/followers`}><strong>{shortNumber(account.followers_count)}</strong> {t('account.followers')}</a>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
