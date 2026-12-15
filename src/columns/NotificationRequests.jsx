// Filtered notifications (Mastodon 4.3+): the server holds back notifications from accounts the
// notification policy filters, as one request per account, to accept or dismiss.
import { useEffect, useState } from 'preact/hooks';
import { Column, ColumnEmpty } from '../components/Column.jsx';
import { Button } from '../components/Button.jsx';
import { Icon } from '../components/Icon.jsx';
import { EmojiText } from '../components/DisplayName.jsx';
import { toast } from '../components/Toast.jsx';
import { AccountList, NotificationList } from './Lists.jsx';
import { usePagedList } from './usePagedList.js';
import { api, serverAtLeast } from '../store/session.js';
import { putAccount, useAccount } from '../store/entities.js';
import { normalizeV1, mergeOlder } from '../store/notificationGroups.js';
import { navigate } from '../lib/router.js';
import { t } from '../lib/i18n.js';
import './NotificationRequests.css';

const requestPath = (id) => `/notifications/requests/${id}`;

function respond(id, accept) {
  return api().post(`/api/v1/notifications/requests/${id}/${accept ? 'accept' : 'dismiss'}`)
    .catch((e) => { toast(e.message || t('error.generic'), 'error'); throw e; });
}

/** At the top of the notifications column: how much is held back, opening the list. */
export function FilteredNotificationsLink() {
  const [summary, setSummary] = useState(null);
  useEffect(() => {
    if (!serverAtLeast('4.3')) return;
    api().get('/api/v2/notifications/policy')
      .then((p) => setSummary(p.summary))
      .catch(() => {});
  }, []);
  if (!summary?.pending_requests_count) return null;
  return (
    <a class="filtered-notifications" href="#/notifications/requests">
      <Icon name="filter" />
      <span class="filtered-notifications__text">
        <strong>{t('notificationRequests.title')}</strong>
        <span>{t('notificationRequests.summary', { accounts: summary.pending_requests_count, count: summary.pending_notifications_count })}</span>
      </span>
      <Icon name="right" className="icon--sm" />
    </a>
  );
}

/** Every account with held-back notifications. */
export function NotificationRequestsColumn({ frame }) {
  const list = usePagedList({
    path: '/api/v1/notifications/requests',
    normalize: (r) => ({ ...r, account: putAccount(r.account) }),
  });
  const answer = (r, accept) => respond(r.id, accept)
    .then(() => list.setItems((items) => items.filter((x) => x.id !== r.id)), () => {});
  return (
    <Column {...frame} icon="filter" title={t('notificationRequests.title')}>
      <p class="filtered-notifications__intro">{t('notificationRequests.intro')}</p>
      <AccountList
        list={list}
        empty={t('notificationRequests.empty')}
        accountOf={(r) => r.account}
        // The row itself links to the profile, so the notifications open from a button.
        noteFor={(r) => t('notificationRequests.count', { count: Number(r.notifications_count) })}
        actionsFor={(r) => (
          <>
            <Button size="sm" variant="link" href={`#${requestPath(r.id)}`}>{t('notificationRequests.view')}</Button>
            <Button size="sm" onClick={() => answer(r, true)}>{t('notificationRequests.accept')}</Button>
            <Button size="sm" variant="secondary" onClick={() => answer(r, false)}>{t('notificationRequests.dismiss')}</Button>
          </>
        )}
      />
    </Column>
  );
}

/** The notifications held back from one account. */
export function NotificationRequestColumn({ column, frame }) {
  const { requestId } = column.params;
  const [request, setRequest] = useState(null);
  const [missing, setMissing] = useState(false);
  const account = useAccount(request?.account?.id);
  useEffect(() => {
    api().get(`/api/v1/notifications/requests/${requestId}`)
      .then((r) => { putAccount(r.account); setRequest(r); }, () => setMissing(true));
  }, [requestId]);
  const list = usePagedList({
    path: '/api/v1/notifications',
    params: { account_id: request?.account?.id, include_filtered: true },
    normalize: normalizeV1,
    mergePage: mergeOlder,
    enabled: !!request,
  });
  const answer = (accept) => respond(requestId, accept).then(() => navigate('/notifications/requests'), () => {});
  const name = account ? account.display_name || account.username : '';
  return (
    <Column
      {...frame}
      icon="filter"
      title={name ? <EmojiText text={t('notificationRequests.from', { name })} emojis={account.emojis} /> : t('notificationRequests.title')}
      label={t('notificationRequests.title')}
      headerActions={request && (
        <>
          <Button size="sm" variant="secondary" onClick={() => answer(false)}>{t('notificationRequests.dismiss')}</Button>
          <Button size="sm" onClick={() => answer(true)}>{t('notificationRequests.accept')}</Button>
        </>
      )}
    >
      {missing ? <ColumnEmpty>{t('notificationRequests.gone')}</ColumnEmpty> : <NotificationList list={list} />}
    </Column>
  );
}
