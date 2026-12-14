// Renderers for paged lists inside a column.
import { LoadMore, Loading } from '../components/LoadMore.jsx';
import { ColumnEmpty } from '../components/Column.jsx';
import { StatusCard } from '../components/StatusCard.jsx';
import { AccountRow } from '../components/AccountRow.jsx';
import { NotificationItem } from '../components/NotificationItem.jsx';
import { Button } from '../components/Button.jsx';
import { t } from '../lib/i18n.js';

function ListFrame({ list, empty, children }) {
  const { pending, flushPending, loadMore, hasMore, loading, error, loaded, items, reload } = list;
  return (
    <div class="paged-list" role="feed" aria-busy={loading}>
      {pending.length > 0 && (
        <LoadMore variant="pending" onClick={flushPending} label={t('timeline.newItems', { count: pending.length })} />
      )}
      {children}
      {error && (
        <ColumnEmpty>
          {t('error.loadFailed')} <Button variant="link" size="sm" onClick={reload}>{t('common.retry')}</Button>
        </ColumnEmpty>
      )}
      {!error && loaded && items.length === 0 && !loading && <ColumnEmpty>{empty}</ColumnEmpty>}
      {!error && (loading ? <Loading /> : hasMore && <LoadMore onClick={loadMore} auto />)}
    </div>
  );
}

export function StatusList({ list, context, empty, variantFor }) {
  return (
    <ListFrame list={list} empty={empty || t('timeline.empty')}>
      {list.items.map((id) => <StatusCard key={id} id={id} context={context} variant={variantFor?.(id)} />)}
    </ListFrame>
  );
}

export function AccountList({ list, empty, actionsFor }) {
  return (
    <ListFrame list={list} empty={empty || t('accounts.empty')}>
      {list.items.map((a) => <AccountRow key={a.id} account={a} actions={actionsFor?.(a)} />)}
    </ListFrame>
  );
}

export function NotificationList({ list, empty, lastReadId }) {
  const isUnread = (n) => {
    if (!lastReadId) return false;
    try { return BigInt(n.id) > BigInt(lastReadId); } catch { return n.id > lastReadId; }
  };
  return (
    <ListFrame list={list} empty={empty || t('notifications.empty')}>
      {list.items.map((n) => <NotificationItem key={n.id} notification={n} unread={isUnread(n)} />)}
    </ListFrame>
  );
}
