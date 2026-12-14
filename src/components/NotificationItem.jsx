import { useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { Avatar } from './Avatar.jsx';
import { AccountRow } from './AccountRow.jsx';
import { StatusCard } from './StatusCard.jsx';
import { Button } from './Button.jsx';
import { emojifyText } from '../lib/html.js';
import { relativeTime } from '../lib/format.js';
import { t } from '../lib/i18n.js';
import { accountPath } from '../lib/router.js';
import { authorizeFollowRequest } from '../store/actions.js';
import './NotificationItem.css';

const STATUS_TYPES = new Set(['favourite', 'reblog', 'poll', 'update', 'status']);

const KIND = {
  favourite: { icon: 'star', tone: 'favourite', key: 'notification.favourite' },
  reblog: { icon: 'boost', tone: 'boost', key: 'notification.reblog' },
  follow: { icon: 'follow', tone: 'accent', key: 'notification.follow' },
  follow_request: { icon: 'requests', tone: 'accent', key: 'notification.followRequest' },
  poll: { icon: 'poll', tone: 'accent', key: 'notification.poll' },
  status: { icon: 'notifications', tone: 'accent', key: 'notification.status' },
  update: { icon: 'edit', tone: 'accent', key: 'notification.update' },
  'admin.sign_up': { icon: 'person', tone: 'accent', key: 'notification.signUp' },
  'admin.report': { icon: 'flag', tone: 'danger', key: 'notification.report' },
  severed_relationships: { icon: 'unfollow', tone: 'danger', key: 'notification.severed' },
  moderation_warning: { icon: 'warning', tone: 'danger', key: 'notification.moderation' },
};

/**
 * One notification. Mentions render as a normal post; everything else gets an icon line
 * ("X favourited your post") followed by the post (muted) or the account.
 */
export function NotificationItem({ notification: n, unread }) {
  const [handled, setHandled] = useState(null);

  if (n.type === 'mention') {
    return <StatusCard id={n.status?.id} context="notifications" unread={unread} />;
  }

  const kind = KIND[n.type] || { icon: 'notifications', tone: 'accent', key: 'notification.unknown' };
  const name = emojifyText(n.account.display_name || n.account.username, n.account.emojis);
  const line = t(kind.key, { name: '\u0000' }).split('\u0000');

  const respond = async (accept) => {
    await authorizeFollowRequest(n.account.id, accept);
    setHandled(accept ? 'accepted' : 'rejected');
  };

  const notificationLine = (
    <div class="notification-item__line">
      <Icon name={kind.icon} filled className={`icon--lg notification-item__icon--${kind.tone}`} />
      <span class="notification-item__text">
        {line[0]}
        {line.length > 1 && (
          <>
            <a href={`#${accountPath(n.account)}`} class="notification-item__name" dangerouslySetInnerHTML={{ __html: name }} />
            {line[1]}
          </>
        )}
      </span>
      <time class="notification-item__time" datetime={n.created_at}>{relativeTime(n.created_at)}</time>
    </div>
  );

  if (n.status && STATUS_TYPES.has(n.type)) {
    const full = n.type === 'status' || n.type === 'update';
    return <StatusCard id={n.status.id} variant={full ? 'timeline' : 'muted'} context="notifications" prepend={notificationLine} unread={unread} />;
  }

  return (
    <article class={`notification-item${unread ? ' is-unread' : ''}`}>
      {notificationLine}
      <div class="notification-item__body">
        {(n.type === 'follow' || n.type === 'admin.sign_up') && <AccountRow account={n.account} size="sm" />}
        {n.type === 'follow_request' && (
          <AccountRow
            account={n.account}
            size="sm"
            actions={handled ? <span class="notification-item__handled">{t(`notification.${handled}`)}</span> : (
              <>
                <Button size="sm" onClick={() => respond(true)}>{t('followRequests.accept')}</Button>
                <Button size="sm" variant="secondary" onClick={() => respond(false)}>{t('followRequests.reject')}</Button>
              </>
            )}
          />
        )}
        {n.type === 'admin.report' && n.report && (
          <p class="notification-item__note">
            <Avatar account={n.report.target_account} size="xs" /> @{n.report.target_account?.acct} — {n.report.comment || t('notification.noComment')}
          </p>
        )}
        {n.type === 'moderation_warning' && n.moderation_warning && (
          <p class="notification-item__note">{n.moderation_warning.text || t('notification.moderationHint')}</p>
        )}
        {n.type === 'severed_relationships' && n.relationship_severance_event && (
          <p class="notification-item__note">
            {t('notification.severedDetail', {
              target: n.relationship_severance_event.target_name,
              followers: n.relationship_severance_event.followers_count,
              following: n.relationship_severance_event.following_count,
            })}
          </p>
        )}
      </div>
    </article>
  );
}
