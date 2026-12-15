import { useEffect, useState } from 'preact/hooks';
import { Column } from '../components/Column.jsx';
import { Tabs } from '../components/Tabs.jsx';
import { Button } from '../components/Button.jsx';
import { confirmDialog } from '../components/Dialog.jsx';
import { NotificationList } from './Lists.jsx';
import { FilteredNotificationsLink } from './NotificationRequests.jsx';
import { DesktopNotificationSettings } from './DesktopNotificationSettings.jsx';
import { usePagedList } from './usePagedList.js';
import { api, sessionStore } from '../store/session.js';
import { extractV2, groupFromV2, normalizeV1, mergeOlder, mergeNewer } from '../store/notificationGroups.js';
import { notificationsUnread, notificationsOpen } from '../store/notifications.js';
import { updateColumnParams } from '../store/layout.js';
import { t } from '../lib/i18n.js';

const FILTERS = {
  all: null,
  mention: ['mention'],
  favourite: ['favourite'],
  reblog: ['reblog'],
  poll: ['poll'],
  status: ['status', 'update'],
  follow: ['follow', 'follow_request'],
};

export function NotificationsColumn({ column, frame }) {
  const [localFilter, setLocalFilter] = useState('all');
  const filter = column.id ? column.params.filter || 'all' : localFilter;
  const setFilter = (v) => (column.id ? updateColumnParams(column.id, { filter: v }) : setLocalFilter(v));
  const [lastRead, setLastRead] = useState(null);
  const types = FILTERS[filter];

  // Mastodon 4.3+ (API v2) groups notifications on the server; older servers are grouped here.
  const v2 = (sessionStore.get().instance?.api_versions?.mastodon ?? 0) >= 2;
  const list = usePagedList({
    path: v2 ? '/api/v2/notifications' : '/api/v1/notifications',
    params: { types: types || undefined },
    extract: v2 ? extractV2 : undefined,
    normalize: v2 ? groupFromV2 : normalizeV1,
    normalizeLive: normalizeV1, // streaming always sends v1 notifications
    mergePage: mergeOlder,
    mergeLive: mergeNewer,
    stream: {
      name: 'user',
      params: {},
      accept: (event, payload) => (event === 'notification' && (!types || types.includes(payload.type)) ? payload : null),
    },
  });

  // Read marker: highlight what arrived since last visit, then mark everything shown as read.
  useEffect(() => {
    api().get('/api/v1/markers', { timeline: ['notifications'] })
      .then((m) => setLastRead(m.notifications?.last_read_id || null))
      .catch(() => {});
  }, []);
  useEffect(() => {
    notificationsOpen.set((n) => n + 1);
    notificationsUnread.set(0);
    return () => notificationsOpen.set((n) => n - 1);
  }, []);
  const newest = list.items[0]?.most_recent_notification_id;
  useEffect(() => {
    if (!newest || filter !== 'all') return;
    notificationsUnread.set(0);
    api().post('/api/v1/markers', { notifications: { last_read_id: newest } }).catch(() => {});
  }, [newest]);

  const clearAll = async () => {
    const ok = await confirmDialog({ title: t('notifications.clearTitle'), message: t('notifications.clearConfirm'), confirmLabel: t('notifications.clear') });
    if (!ok) return;
    await api().post('/api/v1/notifications/clear');
    list.setItems([]);
  };

  return (
    <Column
      {...frame}
      icon="notifications"
      title={t('column.notifications')}
      settings={
        <>
          <DesktopNotificationSettings />
          <div>
            <Button size="sm" variant="danger" icon="delete" onClick={clearAll}>{t('notifications.clear')}</Button>
          </div>
        </>
      }
    >
      <Tabs
        label={t('notifications.filter')}
        value={filter}
        onChange={setFilter}
        tabs={Object.keys(FILTERS).map((k) => ({ value: k, label: t(`notifications.filter.${k}`) }))}
      />
      <FilteredNotificationsLink />
      <NotificationList list={list} lastReadId={lastRead} />
    </Column>
  );
}
