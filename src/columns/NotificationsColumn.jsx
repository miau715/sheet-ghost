import { useEffect, useState } from 'preact/hooks';
import { Column } from '../components/Column.jsx';
import { Tabs } from '../components/Tabs.jsx';
import { Button, IconButton } from '../components/Button.jsx';
import { confirmDialog, openModal } from '../components/Dialog.jsx';
import { NotificationSettingsDialog } from '../app/NotificationSettingsDialog.jsx';
import { useStore } from '../lib/store.js';
import { notificationSettings, hiddenTypes, showsInColumn } from '../store/notificationSettings.js';
import { NotificationList } from './Lists.jsx';
import { FilteredNotificationsLink } from './NotificationRequests.jsx';
import { usePagedList } from './usePagedList.js';
import { api, sessionStore } from '../store/session.js';
import { extractV2, groupFromV2, normalizeV1, mergeOlder, mergeNewer, groupedTypes, isAfter } from '../store/notificationGroups.js';
import { notificationsUnread, notificationsOpen } from '../store/notifications.js';
import { updateColumnParams } from '../store/layout.js';
import { t } from '../lib/i18n.js';
import './NotificationsColumn.css';

const FILTERS = {
  all: null,
  mention: ['mention'],
  favourite: ['favourite'],
  reblog: ['reblog'],
  poll: ['poll'],
  status: ['status', 'update'],
  follow: ['follow', 'follow_request'],
};
/** Tabs shown unless the settings ask for every category, like Mastodon's quick filter bar. */
const BASIC_FILTERS = ['all', 'mention'];

export function NotificationsColumn({ column, frame }) {
  const [localFilter, setLocalFilter] = useState('all');
  const settings = useStore(notificationSettings);
  const filterKeys = settings.allCategories ? Object.keys(FILTERS) : BASIC_FILTERS;
  const chosen = column.id ? column.params.filter || 'all' : localFilter;
  const filter = filterKeys.includes(chosen) ? chosen : 'all';
  const setFilter = (v) => (column.id ? updateColumnParams(column.id, { filter: v }) : setLocalFilter(v));
  const [lastRead, setLastRead] = useState(undefined); // undefined until the server's read marker arrives
  const types = FILTERS[filter];

  // Mastodon 4.3+ (API v2) groups notifications on the server; older servers are grouped here.
  const v2 = (sessionStore.get().instance?.api_versions?.mastodon ?? 0) >= 2;
  const list = usePagedList({
    path: v2 ? '/api/v2/notifications' : '/api/v1/notifications',
    params: {
      types: types || undefined,
      exclude_types: hiddenTypes(settings),
      // v2 groups on the server; follows stay apart when the settings say so.
      grouped_types: v2 ? [...groupedTypes(settings), 'admin.sign_up'] : undefined,
    },
    extract: v2 ? extractV2 : undefined,
    normalize: v2 ? groupFromV2 : normalizeV1,
    normalizeLive: normalizeV1, // streaming always sends v1 notifications
    mergePage: mergeOlder,
    mergeLive: mergeNewer,
    stream: {
      name: 'user',
      params: {},
      accept: (event, payload) => (event === 'notification' && (!types || types.includes(payload.type)) && showsInColumn(payload.type) ? payload : null),
    },
  });

  // Read marker: highlight what arrived since last visit, then mark everything shown as read.
  useEffect(() => {
    api().get('/api/v1/markers', { timeline: ['notifications'] })
      .then((m) => setLastRead(m.notifications?.last_read_id || null))
      .catch(() => setLastRead(undefined));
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

  // Counted against the marker as it was when the column opened, so the number stays put while reading.
  const unreadCount = lastRead === undefined ? null
    : list.items.filter((g) => lastRead === null || isAfter(g.most_recent_notification_id, lastRead)).length;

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
      headerActions={(
        <IconButton icon="settings" size="lg" label={t('notificationSettings.title')} onClick={() => openModal((close) => <NotificationSettingsDialog onClose={close} />)} />
      )}
      settings={
        <>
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
        tabs={filterKeys.map((k) => ({ value: k, label: t(`notifications.filter.${k}`) }))}
      />
      <FilteredNotificationsLink />
      {unreadCount !== null && (
        <p class="notifications__unread">{t('notifications.unreadCount', { count: unreadCount })}</p>
      )}
      <NotificationList list={list} lastReadId={settings.highlightUnread ? lastRead ?? null : null} />
    </Column>
  );
}
