// Top of a profile page: header image, avatar, names, follow button, bio, fields, counts.
import { Avatar } from '../components/Avatar.jsx';
import { DisplayName } from '../components/DisplayName.jsx';
import { Button, IconButton } from '../components/Button.jsx';
import { DropdownMenu } from '../components/DropdownMenu.jsx';
import { Icon } from '../components/Icon.jsx';
import { confirmDialog, openModal } from '../components/Dialog.jsx';
import { toast } from '../components/Toast.jsx';
import { renderContent, emojifyText, httpUrl } from '../lib/html.js';
import { shortNumber } from '../lib/format.js';
import { t, locale } from '../lib/i18n.js';
import { navigate } from '../lib/router.js';
import { useStore } from '../lib/store.js';
import { relationships, accountAction } from '../store/actions.js';
import { sessionStore, api } from '../store/session.js';
import { startMention } from '../store/compose.js';
import { ReportDialog } from './ReportDialog.jsx';
import { AddToListDialog } from './AddToListDialog.jsx';
import './AccountHeader.css';

function FollowButton({ account, rel }) {
  if (!rel) return null;
  if (rel.blocking) {
    return <Button variant="danger" onClick={() => accountAction(account.id, 'unblock')}>{t('account.unblock')}</Button>;
  }
  if (rel.following || rel.requested) {
    const unfollow = async () => {
      if (rel.following) {
        const ok = await confirmDialog({ title: t('account.unfollowTitle'), message: t('account.unfollowConfirm', { name: account.acct }), confirmLabel: t('account.unfollow') });
        if (!ok) return;
      }
      accountAction(account.id, 'unfollow');
    };
    return <Button variant="secondary" onClick={unfollow}>{rel.requested ? t('account.requested') : t('account.unfollow')}</Button>;
  }
  return <Button onClick={() => accountAction(account.id, 'follow')}>{rel.followed_by ? t('account.followBack') : t('account.follow')}</Button>;
}

export function AccountHeader({ account }) {
  const me = useStore(sessionStore, (s) => s.me);
  const rel = useStore(relationships, (r) => r[account.id]);
  const isMe = me?.id === account.id;
  const instance = sessionStore.get().instance;
  const serverDomain = instance?.domain || instance?.uri || new URL(sessionStore.get().client.origin).host;
  const domain = account.acct.includes('@') ? account.acct.split('@')[1] : null;
  const run = (p) => p.then(() => toast(t('status.done'))).catch((e) => toast(e.message, 'error'));

  const confirmThen = async (action, titleKey, messageKey) => {
    const ok = await confirmDialog({ title: t(titleKey, { name: account.acct }), message: t(messageKey, { name: account.acct }), confirmLabel: t(titleKey, { name: '' }).trim() });
    if (ok) run(accountAction(account.id, action));
  };

  const menu = isMe
    ? [
        { label: t('account.editProfile'), icon: 'edit', href: `${sessionStore.get().client.origin}/settings/profile`, external: true },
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
        { label: t('account.addToList'), icon: 'list', onClick: () => openModal((close) => <AddToListDialog account={account} onClose={close} />) },
        httpUrl(account.url) && { label: t('status.openOriginal'), icon: 'external', href: account.url, external: true },
        null,
        rel?.muting
          ? { label: t('account.unmute'), icon: 'mute', onClick: () => run(accountAction(account.id, 'unmute')) }
          : { label: t('status.muteAccount', { name: account.acct }), icon: 'mute', onClick: () => confirmThen('mute', 'account.muteTitle', 'account.muteConfirm') },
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
  const base = `/@${account.acct}`;

  return (
    <div class="account-header">
      <div class="account-header__image">
        {account.header_static && !/missing\.png$/.test(account.header_static) && <img src={account.header_static} alt="" />}
      </div>
      <div class="account-header__bar">
        <Avatar account={account} size="lg" ring />
        <div class="account-header__buttons">
          {rel?.notifying && <Icon name="notifications" filled label={t('account.notifying')} className="account-header__notify" />}
          {isMe ? (
            <Button variant="secondary" href={`${sessionStore.get().client.origin}/settings/profile`} target="_blank" rel="noopener noreferrer">{t('account.editProfile')}</Button>
          ) : (
            <FollowButton account={account} rel={rel} />
          )}
          <DropdownMenu
            items={menu}
            trigger={({ toggle, open }) => <IconButton icon="more" size="lg" label={t('status.more')} active={open} onClick={toggle} aria-haspopup="menu" aria-expanded={open} />}
          />
        </div>
      </div>
      <div class="account-header__info">
        <DisplayName account={account} size="lg" />
        <div class="account-header__badges">
          {(account.roles || []).filter((r) => r?.name).map((r) => {
            // A role the server shows on the profile (sponsor, moderator ...), with the server
            // that gave it. Its colour is the server's own setting, hence the inline variable.
            const color = /^#[0-9a-f]{3,8}$/i.test(r.color || '') ? r.color : null;
            return (
              <span
                key={r.id || r.name}
                class={`account-header__badge account-header__badge--role${color ? ' has-color' : ''}`}
                style={color ? { '--role-color': color } : undefined}
              >
                <Icon name="person" className="icon--sm" />
                {r.name} <span class="account-header__badge-domain">({domain || serverDomain})</span>
              </span>
            );
          })}
          {rel?.followed_by && <span class="account-header__badge">{t('account.followsYou')}</span>}
          {account.bot && <span class="account-header__badge">{t('account.bot')}</span>}
          {account.group && <span class="account-header__badge">{t('account.group')}</span>}
          {account.locked && <span class="account-header__badge"><Icon name="lock" className="icon--sm" /> {t('account.locked')}</span>}
          {rel?.blocking && <span class="account-header__badge">{t('account.blocked')}</span>}
          {rel?.muting && <span class="account-header__badge">{t('account.muted')}</span>}
        </div>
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
        {account.fields?.length > 0 && (
          <dl class="account-header__fields">
            {account.fields.map((f) => (
              <div key={f.name} class={`account-header__field${f.verified_at ? ' is-verified' : ''}`}>
                <dt dangerouslySetInnerHTML={{ __html: emojifyText(f.name, account.emojis) }} />
                <dd>
                  {f.verified_at && <Icon name="check" className="icon--sm" label={t('account.verified')} />}
                  <span class="rich-text" dangerouslySetInnerHTML={{ __html: renderContent(f.value, { emojis: account.emojis }) }} />
                </dd>
              </div>
            ))}
          </dl>
        )}
        <div class="account-header__joined">{t('account.joined', { date: joined })}</div>
        <div class="account-header__counts">
          <a href={`#${base}`}><strong>{shortNumber(account.statuses_count)}</strong> {t('account.posts')}</a>
          <a href={`#${base}/following`}><strong>{shortNumber(account.following_count)}</strong> {t('account.following')}</a>
          <a href={`#${base}/followers`}><strong>{shortNumber(account.followers_count)}</strong> {t('account.followers')}</a>
        </div>
      </div>
    </div>
  );
}
