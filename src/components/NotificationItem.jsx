import { useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { Avatar } from './Avatar.jsx';
import { AccountRow } from './AccountRow.jsx';
import { StatusCard } from './StatusCard.jsx';
import { Button } from './Button.jsx';
import { emojifyText } from '../lib/html.js';
import { relativeTime } from '../lib/format.js';
import { t } from '../lib/i18n.js';
import { accountPath, statusPath, navigate } from '../lib/router.js';
import { accounts, statuses } from '../store/entities.js';
import { authorizeFollowRequest } from '../store/actions.js';
import './NotificationItem.css';

/** How many actor avatars a group shows, like Mastodon. */
const MAX_AVATARS = 8;

const KIND = {
  favourite: { icon: 'star', tone: 'favourite', key: 'notification.favourite', groupKey: 'notification.favouriteGroup' },
  reblog: { icon: 'boost', tone: 'boost', key: 'notification.reblog', groupKey: 'notification.reblogGroup' },
  follow: { icon: 'follow', tone: 'accent', key: 'notification.follow', groupKey: 'notification.followGroup' },
  follow_request: { icon: 'requests', tone: 'accent', key: 'notification.followRequest' },
  poll: { icon: 'poll', tone: 'accent', key: 'notification.poll' },
  status: { icon: 'notifications', tone: 'accent', key: 'notification.status' },
  update: { icon: 'edit', tone: 'accent', key: 'notification.update' },
  quote: { icon: 'quote', tone: 'accent', key: 'notification.quote' },
  quoted_update: { icon: 'edit', tone: 'accent', key: 'notification.quotedUpdate' },
  'admin.sign_up': { icon: 'person', tone: 'accent', key: 'notification.signUp', groupKey: 'notification.signUpGroup' },
  'admin.report': { icon: 'flag', tone: 'danger', key: 'notification.report' },
  severed_relationships: { icon: 'unfollow', tone: 'danger', key: 'notification.severed' },
  moderation_warning: { icon: 'warning', tone: 'danger', key: 'notification.moderation' },
};

/** Types whose group shows the row of actor avatars. */
const SHOW_AVATARS = new Set(['favourite', 'reblog', 'follow', 'follow_request', 'admin.sign_up']);

/** "Bob and 3 others favourited your post", with Bob's name as a link. */
function Message({ kind, group, first }) {
  const others = group.notifications_count - 1;
  const key = others > 0 && kind.groupKey ? kind.groupKey : kind.key;
  const parts = t(key, { name: '\u0000', count: others }).split('\u0000');
  if (parts.length < 2 || !first) return <span class="notification-item__text">{parts.join('')}</span>;
  return (
    <span class="notification-item__text">
      {parts[0]}
      <a
        href={`#${accountPath(first)}`}
        class="notification-item__name"
        dangerouslySetInnerHTML={{ __html: emojifyText(first.display_name || first.username, first.emojis) }}
      />
      {parts[1]}
    </span>
  );
}

/**
 * One notification group. Mentions render as a normal post; posts by people you get notified
 * about render as a post with a line above it; everything else is an icon, the actors' avatars,
 * a message and (if any) a compact copy of the post.
 */
export function NotificationItem({ group, unread }) {
  const [handled, setHandled] = useState(null);
  const kind = KIND[group.type] || { icon: 'notifications', tone: 'accent', key: 'notification.unknown' };
  const actors = group.sample_account_ids.map((id) => accounts.get(id)).filter(Boolean);
  const first = actors[0];

  if (group.type === 'mention') {
    return <StatusCard id={group.status_id} context="notifications" unread={unread} />;
  }

  const time = (
    <time class="notification-item__time" datetime={group.latest_page_notification_at}>
      {relativeTime(group.latest_page_notification_at)}
    </time>
  );

  if (group.type === 'status' || group.type === 'update' || group.type === 'quote' || group.type === 'quoted_update') {
    const prepend = (
      <div class="notification-item__line">
        <Icon name={kind.icon} filled className={`icon--lg notification-item__icon--${kind.tone}`} />
        <Message kind={kind} group={group} first={first} />
        {time}
      </div>
    );
    return <StatusCard id={group.status_id} context="notifications" prepend={prepend} unread={unread} />;
  }

  const respond = async (accept) => {
    await authorizeFollowRequest(first.id, accept);
    setHandled(accept ? 'accepted' : 'rejected');
  };

  // Clicking the empty part of a post notification opens the post, like Mastodon.
  const status = group.status_id && statuses.get(group.status_id);
  const onClick = (e) => {
    if (!status) return;
    const path = e.composedPath();
    const inside = path.slice(0, path.indexOf(e.currentTarget));
    if (inside.some((el) => el.matches?.('a, button, .status'))) return;
    navigate(statusPath(status.reblog || status));
  };

  return (
    <article class={`notification-item${unread ? ' is-unread' : ''}${status ? ' is-clickable' : ''}`} onClick={onClick}>
      <Icon name={kind.icon} filled className={`icon--lg notification-item__icon--${kind.tone}`} />
      <div class="notification-item__main">
        {SHOW_AVATARS.has(group.type) && actors.length > 0 && (
          <div class="notification-item__avatars">
            {actors.slice(0, MAX_AVATARS).map((a) => (
              <a key={a.id} href={`#${accountPath(a)}`} title={`@${a.acct}`} class="notification-item__avatar-link">
                <Avatar account={a} size="xsm" />
              </a>
            ))}
          </div>
        )}
        <div class="notification-item__line">
          <Message kind={kind} group={group} first={first} />
          {time}
        </div>

        {status && <StatusCard id={group.status_id} variant="embedded" context="notifications" />}

        {group.type === 'follow_request' && first && (
          <div class="notification-item__actions">
            {handled ? <span class="notification-item__handled">{t(`notification.${handled}`)}</span> : (
              <>
                <Button size="sm" onClick={() => respond(true)}>{t('followRequests.accept')}</Button>
                <Button size="sm" variant="secondary" onClick={() => respond(false)}>{t('followRequests.reject')}</Button>
              </>
            )}
          </div>
        )}
        {group.type === 'admin.report' && group.report && (
          <AccountRow account={group.report.target_account} size="sm" note={group.report.comment || t('notification.noComment')} />
        )}
        {group.type === 'moderation_warning' && (
          <p class="notification-item__note">{group.moderation_warning?.text || t('notification.moderationHint')}</p>
        )}
        {group.type === 'severed_relationships' && group.event && (
          <p class="notification-item__note">
            {t('notification.severedDetail', {
              target: group.event.target_name,
              followers: group.event.followers_count,
              following: group.event.following_count,
            })}
          </p>
        )}
      </div>
    </article>
  );
}
