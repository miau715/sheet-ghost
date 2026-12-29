// Renderers for paged lists inside a column.
import { LoadMore, Loading } from '../components/LoadMore.jsx';
import { ColumnEmpty } from '../components/Column.jsx';
import { StatusCard } from '../components/StatusCard.jsx';
import { AccountRow } from '../components/AccountRow.jsx';
import { NotificationItem } from '../components/NotificationItem.jsx';
import { Button } from '../components/Button.jsx';
import { t } from '../lib/i18n.js';
import { isAfter } from '../store/notificationGroups.js';

/** A paged list's frame: new-items row, error, empty text and loading more at the end. */
export function ListFrame({ list, empty, children }) {
  const { pending, flushPending, loadMore, hasMore, loading, error, loaded, items, reload } = list;
  return (
    <div class="paged-list" role="feed" aria-busy={loading}>
      {pending.length > 0 && (
        <LoadMore variant="pending" onClick={flushPending} label={t('timeline.newItems', { count: pending.length })} />
      )}
      {children}
      {error && (
        <ColumnEmpty>
          {/* A rate limit says when to try again; other failures get the general message. */}
          {error.status === 429 ? error.message : t('error.loadFailed')} <Button variant="link" size="sm" onClick={reload}>{t('common.retry')}</Button>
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

/** Accounts, or items that carry one (accountOf picks it out); noteFor adds a line under the name. */
export function AccountList({ list, empty, actionsFor, noteFor, accountOf = (item) => item }) {
  return (
    <ListFrame list={list} empty={empty || t('accounts.empty')}>
      {list.items.map((item) => <AccountRow key={item.id} account={accountOf(item)} note={noteFor?.(item)} actions={actionsFor?.(item)} />)}
    </ListFrame>
  );
}

export function NotificationList({ list, empty, lastReadId }) {
  return (
    <ListFrame list={list} empty={empty || t('notifications.empty')}>
      {list.items.map((g) => <NotificationItem key={g.group_key} group={g} unread={isAfter(g.most_recent_notification_id, lastReadId)} />)}
    </ListFrame>
  );
}
