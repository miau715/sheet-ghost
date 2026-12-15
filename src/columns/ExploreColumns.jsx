// Explore (trends), search, and list management.
import { useEffect, useState } from 'preact/hooks';
import { Column, ColumnEmpty } from '../components/Column.jsx';
import { Tabs } from '../components/Tabs.jsx';
import { Button } from '../components/Button.jsx';
import { TextInput } from '../components/Form.jsx';
import { SearchForm, panelSearchForms } from '../components/SearchForm.jsx';
import { Loading } from '../components/LoadMore.jsx';
import { HashtagRow } from '../components/HashtagRow.jsx';
import { AccountRow } from '../components/AccountRow.jsx';
import { PreviewCard } from '../components/PreviewCard.jsx';
import { StatusCard } from '../components/StatusCard.jsx';
import { confirmDialog } from '../components/Dialog.jsx';
import { toast } from '../components/Toast.jsx';
import { StatusList, AccountList } from './Lists.jsx';
import { usePagedList } from './usePagedList.js';
import { putAccount, putStatus } from '../store/entities.js';
import { api } from '../store/session.js';
import { accountAction, loadRelationships } from '../store/actions.js';
import { navigate } from '../lib/router.js';
import { useStore } from '../lib/store.js';
import { relationships } from '../store/actions.js';
import { t } from '../lib/i18n.js';
import './ExploreColumns.css';

function FollowToggle({ account }) {
  const rel = useStore(relationships, (r) => r[account.id]);
  if (!rel) return null;
  const following = rel.following || rel.requested;
  return (
    <Button size="sm" variant={following ? 'secondary' : 'primary'} onClick={() => accountAction(account.id, following ? 'unfollow' : 'follow')}>
      {rel.requested ? t('account.requested') : following ? t('account.unfollow') : t('account.follow')}
    </Button>
  );
}

function TrendingPosts() {
  const list = usePagedList({ path: '/api/v1/trends/statuses' });
  return <StatusList list={list} context="public" empty={t('explore.empty')} />;
}

function TrendingTags() {
  const list = usePagedList({ path: '/api/v1/trends/tags', normalize: (tag) => ({ ...tag, id: tag.name }) });
  return (
    <>
      {list.items.map((tag) => <HashtagRow key={tag.name} tag={tag} />)}
      {list.loading && <Loading />}
      {list.loaded && !list.items.length && <ColumnEmpty>{t('explore.empty')}</ColumnEmpty>}
    </>
  );
}

function TrendingLinks() {
  const list = usePagedList({ path: '/api/v1/trends/links', normalize: (card) => ({ ...card, id: card.url }) });
  return (
    <div class="explore__cards">
      {list.items.map((card) => <PreviewCard key={card.url} card={card} />)}
      {list.loading && <Loading />}
      {list.loaded && !list.items.length && <ColumnEmpty>{t('explore.empty')}</ColumnEmpty>}
    </div>
  );
}

function Suggestions() {
  const list = usePagedList({ path: '/api/v2/suggestions', normalize: (s) => putAccount(s.account || s) });
  useEffect(() => {
    if (list.items.length) loadRelationships(list.items.map((a) => a.id)).catch(() => {});
  }, [list.items.length]);
  return <AccountList list={list} empty={t('explore.empty')} actionsFor={(a) => <FollowToggle account={a} />} />;
}

/** The server's trending posts as a column of its own (the "熱門" link). */
export function TrendingColumn({ frame }) {
  return (
    <Column {...frame} icon="trending" title={t('column.trending')}>
      <TrendingPosts />
    </Column>
  );
}

export function ExploreColumn({ column, frame }) {
  const tab = column.params.tab || 'posts';
  return (
    <Column {...frame} icon="explore" title={t('column.explore')}>
      <Tabs
        label={t('column.explore')}
        value={tab}
        tabs={[
          { value: 'posts', label: t('explore.posts'), href: '#/explore' },
          { value: 'tags', label: t('explore.tags'), href: '#/explore/tags' },
          { value: 'people', label: t('explore.people'), href: '#/explore/suggestions' },
          { value: 'links', label: t('explore.links'), href: '#/explore/links' },
        ]}
      />
      {tab === 'posts' && <TrendingPosts />}
      {tab === 'tags' && <TrendingTags />}
      {tab === 'people' && <Suggestions />}
      {tab === 'links' && <TrendingLinks />}
    </Column>
  );
}

// ---- Search ----

export function SearchColumn({ column, frame }) {
  const q = column.params.q || '';
  const type = column.params.type || 'all';
  // The box to search with: a side panel may hold one (Mastodon 4); otherwise it is here, at the
  // top of the page (Mastodon 5's compact navigation only links to this page).
  const ownForm = useStore(panelSearchForms) === 0;
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!q) return;
    setResult(null);
    setError(null);
    api().get('/api/v2/search', { q, resolve: true, limit: type === 'all' ? 5 : 40, type: type === 'all' ? undefined : type })
      .then((r) => {
        r.accounts.forEach(putAccount);
        r.statuses.forEach(putStatus);
        setResult(r);
        if (r.accounts.length) loadRelationships(r.accounts.map((a) => a.id)).catch(() => {});
      })
      .catch(setError);
  }, [q, type]);

  const href = (tp) => `#/search?q=${encodeURIComponent(q)}${tp === 'all' ? '' : `&type=${tp}`}`;
  const section = (key, items, render, tp) => items?.length > 0 && (
    <section class="search-results__section">
      <h3 class="search-results__heading">
        {t(key)}
        {type === 'all' && <a href={href(tp)} class="search-results__more">{t('search.seeAll')}</a>}
      </h3>
      {items.map(render)}
    </section>
  );

  return (
    <Column {...frame} icon="search" title={q ? t('search.resultsFor', { q }) : t('column.search')}>
      {ownForm && <div class="search-results__form"><SearchForm initial={q} autoFocus={!q} /></div>}
      {q && (
        <Tabs
          label={t('column.search')}
          value={type}
          tabs={[
            { value: 'all', label: t('search.all'), href: href('all') },
            { value: 'accounts', label: t('search.accounts'), href: href('accounts') },
            { value: 'hashtags', label: t('search.hashtags'), href: href('hashtags') },
            { value: 'statuses', label: t('search.statuses'), href: href('statuses') },
          ]}
        />
      )}
      {!q && <ColumnEmpty>{t('search.hint')}</ColumnEmpty>}
      {q && !result && !error && <Loading />}
      {error && <ColumnEmpty>{t('error.loadFailed')}</ColumnEmpty>}
      {result && (
        <div class="search-results">
          {section('search.accounts', result.accounts, (a) => <AccountRow key={a.id} account={a} actions={<FollowToggle account={a} />} />, 'accounts')}
          {section('search.hashtags', result.hashtags, (tag) => <HashtagRow key={tag.name} tag={tag} />, 'hashtags')}
          {section('search.statuses', result.statuses, (s) => <StatusCard key={s.id} id={s.id} context="public" />, 'statuses')}
          {!result.accounts.length && !result.hashtags.length && !result.statuses.length && <ColumnEmpty>{t('search.noResults')}</ColumnEmpty>}
        </div>
      )}
    </Column>
  );
}

// ---- Lists ----

export function ListsColumn({ frame }) {
  const [lists, setLists] = useState(null);
  const [title, setTitle] = useState('');
  const reload = () => api().get('/api/v1/lists').then((l) => setLists(l.sort((a, b) => a.title.localeCompare(b.title))));
  useEffect(() => { reload().catch(() => setLists([])); }, []);
  const create = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await api().post('/api/v1/lists', { title: title.trim() });
      setTitle('');
      reload();
    } catch (err) { toast(err.message, 'error'); }
  };
  return (
    <Column {...frame} icon="list" title={t('column.lists')}>
      <form class="lists__new" onSubmit={create}>
        <TextInput value={title} onInput={setTitle} placeholder={t('lists.newPlaceholder')} aria-label={t('lists.newPlaceholder')} />
        <Button type="submit" disabled={!title.trim()}>{t('lists.create')}</Button>
      </form>
      {!lists && <Loading />}
      {lists && !lists.length && <ColumnEmpty>{t('lists.none')}</ColumnEmpty>}
      {lists && lists.map((l) => (
        <a key={l.id} class="row-link" href={`#/lists/${l.id}`}>{l.title}</a>
      ))}
    </Column>
  );
}

export function ListMembersColumn({ column, frame }) {
  const { listId } = column.params;
  const [query, setQuery] = useState('');
  const [found, setFound] = useState([]);
  const list = usePagedList({ path: `/api/v1/lists/${listId}/accounts`, normalize: putAccount });
  const memberIds = new Set(list.items.map((a) => a.id));

  useEffect(() => {
    if (!query.trim()) { setFound([]); return undefined; }
    const timer = setTimeout(() => {
      api().get('/api/v1/accounts/search', { q: query, following: true, limit: 10 })
        .then((r) => setFound(r.map(putAccount))).catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const add = async (a) => {
    try {
      await api().post(`/api/v1/lists/${listId}/accounts`, { account_ids: [a.id] });
      list.setItems((items) => [a, ...items]);
    } catch (e) { toast(e.status === 422 ? t('lists.mustFollow') : e.message, 'error'); }
  };
  const remove = async (a) => {
    const ok = await confirmDialog({ title: t('lists.removeMember'), message: t('lists.removeMemberConfirm', { name: a.acct }), confirmLabel: t('lists.removeMember') });
    if (!ok) return;
    await api().del(`/api/v1/lists/${listId}/accounts`, { account_ids: [a.id] });
    list.setItems((items) => items.filter((x) => x.id !== a.id));
  };

  return (
    <Column {...frame} icon="list" title={t('lists.members')} onBack={frame.onBack || (() => navigate(`/lists/${listId}`))}>
      <div class="lists__new">
        <TextInput icon="search" value={query} onInput={setQuery} placeholder={t('lists.searchFollowing')} aria-label={t('lists.searchFollowing')} />
      </div>
      {found.map((a) => (
        <AccountRow key={`f-${a.id}`} account={a} actions={memberIds.has(a.id)
          ? <Button size="sm" variant="secondary" onClick={() => remove(a)}>{t('lists.removeMember')}</Button>
          : <Button size="sm" onClick={() => add(a)}>{t('lists.addMember')}</Button>} />
      ))}
      {found.length > 0 && <hr class="lists__divider" />}
      <AccountList list={list} empty={t('lists.noMembers')} actionsFor={(a) => <Button size="sm" variant="secondary" onClick={() => remove(a)}>{t('lists.removeMember')}</Button>} />
    </Column>
  );
}
