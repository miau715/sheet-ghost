// A post with its thread (ancestors above, replies below).
import { useEffect, useRef, useState } from 'preact/hooks';
import { Column, ColumnEmpty } from '../components/Column.jsx';
import { Loading } from '../components/LoadMore.jsx';
import { StatusCard } from '../components/StatusCard.jsx';
import { api, streaming } from '../store/session.js';
import { RECONNECTED } from '../api/streaming.js';
import { putStatus, putAccount, statuses, useStatus } from '../store/entities.js';
import { loadRelationships } from '../store/actions.js';
import { usePagedList } from './usePagedList.js';
import { AccountList, StatusList } from './Lists.jsx';
import { AccountRowActions } from '../app/AccountRowActions.jsx';
import { BookmarkButton, StatusMenu } from '../components/ActionBar.jsx';
import { useStore } from '../lib/store.js';
import { appearanceStore } from '../store/appearance.js';
import { t } from '../lib/i18n.js';
import { EmojiText } from '../components/DisplayName.jsx';
import './StatusColumn.css';

/** Order replies depth-first so conversations read top to bottom. */
export function orderDescendants(rootId, list) {
  const children = new Map();
  list.forEach((s) => {
    const arr = children.get(s.in_reply_to_id) || [];
    arr.push(s);
    children.set(s.in_reply_to_id, arr);
  });
  const out = [];
  const walk = (id, depth) => {
    (children.get(id) || []).forEach((s) => {
      out.push(s.id);
      if (depth < 100) walk(s.id, depth + 1);
    });
  };
  walk(rootId, 0);
  // Anything not reachable (missing parents) goes at the end in API order.
  list.forEach((s) => { if (!out.includes(s.id)) out.push(s.id); });
  return out;
}

/**
 * Which posts of a thread are joined by a line: a post and the one right after it when that one
 * answers it. Nothing leaves the open post, whose details sit under its buttons.
 * Returns Map(id → { prev, next }).
 */
export function threadLinks(order, mainId, parentOf) {
  const links = new Map(order.map((id) => [id, { prev: false, next: false }]));
  for (let i = 0; i + 1 < order.length; i++) {
    if (order[i] !== mainId && parentOf(order[i + 1]) === order[i]) {
      links.get(order[i]).next = true;
      links.get(order[i + 1]).prev = true;
    }
  }
  return links;
}

export function StatusColumn({ column, frame }) {
  const { statusId } = column.params;
  const [state, setState] = useState({ loading: true, ancestors: [], descendants: [], error: null });
  const mainRef = useRef(null);

  const load = async () => {
    try {
      const [status, context] = await Promise.all([
        api().get(`/api/v1/statuses/${statusId}`),
        api().get(`/api/v1/statuses/${statusId}/context`),
      ]);
      putStatus(status);
      context.ancestors.forEach(putStatus);
      context.descendants.forEach(putStatus);
      setState({
        loading: false,
        ancestors: context.ancestors.map((s) => s.id),
        descendants: orderDescendants(statusId, context.descendants),
        error: null,
      });
    } catch (e) {
      setState({ loading: false, ancestors: [], descendants: [], error: e });
    }
  };

  useEffect(() => {
    setState({ loading: true, ancestors: [], descendants: [], error: null });
    load();
  }, [statusId]);

  // Refresh replies when someone replies in this thread (arrives through the home stream).
  useEffect(() => streaming()?.subscribe('user', {}, (event, payload) => {
    if (event === RECONNECTED) { load(); return; }
    if (event === 'update' && payload?.in_reply_to_id && (payload.in_reply_to_id === statusId || state.descendants.includes(payload.in_reply_to_id))) load();
  }), [statusId, state.descendants.join(',')]);

  useEffect(() => {
    if (!state.loading && mainRef.current && state.ancestors.length) {
      mainRef.current.scrollIntoView({ block: 'start' });
    }
  }, [state.loading]);

  const exists = statuses.get(statusId);
  const status = useStatus(state.loading ? null : statusId);
  // The centred header of Mastodon 5 also holds the post's bookmark and more buttons.
  const centred = useStore(appearanceStore, (a) => a.columnHeader) === 'center';
  // The author's custom emoji are drawn in the title, as in their name elsewhere.
  const title = status
    ? <EmojiText text={t('column.threadBy', { name: status.account.display_name || status.account.username })} emojis={status.account.emojis} />
    : t('column.thread');
  const headerActions = status && centred && (
    <>
      <BookmarkButton status={status} size="lg" />
      <StatusMenu status={status} variant="detail" size="lg" />
    </>
  );
  const links = threadLinks([...state.ancestors, statusId, ...state.descendants], statusId, (id) => statuses.get(id)?.in_reply_to_id);
  return (
    <Column {...frame} icon="chat" title={title} label={t('column.thread')} headerActions={headerActions}>
      {state.loading && <Loading />}
      {state.error && <ColumnEmpty>{state.error.status === 404 ? t('status.notFound') : t('error.loadFailed')}</ColumnEmpty>}
      {!state.loading && !state.error && exists && (
        <div class="thread">
          {state.ancestors.map((id) => <StatusCard key={id} id={id} context="thread" thread={links.get(id)} />)}
          <div ref={mainRef} class="thread__main">
            <StatusCard id={statusId} variant="detail" context="thread" thread={links.get(statusId)} />
          </div>
          {state.descendants.map((id) => <StatusCard key={id} id={id} context="thread" thread={links.get(id)} />)}
          <p class="thread__end">{t(state.descendants.length ? 'thread.end' : 'thread.none')}</p>
        </div>
      )}
    </Column>
  );
}

/** Who boosted or favourited a post (reached from the counts under an open post). */
export function StatusAccountsColumn({ column, frame }) {
  const { statusId, kind } = column.params; // kind: reblogs | favourites
  const list = usePagedList({ path: `/api/v1/statuses/${statusId}/${kind === 'reblogs' ? 'reblogged_by' : 'favourited_by'}`, normalize: putAccount });
  // Follow buttons beside each person need the relationships.
  useEffect(() => {
    if (list.items.length) loadRelationships(list.items.map((a) => a.id)).catch(() => {});
  }, [list.items.length]);
  const icon = kind === 'reblogs' ? 'boost' : 'star';
  return (
    <Column {...frame} icon={icon} title={t(`column.${kind}Of`)}>
      <AccountList list={list} empty={t(`status.${kind}.empty`)} actionsFor={(a) => <AccountRowActions account={a} />} />
    </Column>
  );
}

/** Posts that quote a post (Mastodon 4.5+). */
export function StatusQuotesColumn({ column, frame }) {
  const list = usePagedList({ path: `/api/v1/statuses/${column.params.statusId}/quotes`, normalize: putStatus });
  return (
    <Column {...frame} icon="quote" title={t('column.quotesOf')}>
      <StatusList list={list} empty={t('status.quotes.empty')} />
    </Column>
  );
}
