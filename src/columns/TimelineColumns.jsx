// Home, local, federated, hashtag, list, bookmarks, favourites and direct-message columns.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Column } from '../components/Column.jsx';
import { Tabs } from '../components/Tabs.jsx';
import { useStore } from '../lib/store.js';
import { layoutStore } from '../store/layout.js';
import { Toggle, TextInput, Select } from '../components/Form.jsx';
import { Button, IconButton } from '../components/Button.jsx';
import { Announcements, useUnreadAnnouncements, useHasAnnouncements } from '../components/Announcements.jsx';
import { confirmDialog } from '../components/Dialog.jsx';
import { toast } from '../components/Toast.jsx';
import { StatusList } from './Lists.jsx';
import { usePagedList } from './usePagedList.js';
import { statuses, putStatus } from '../store/entities.js';
import { api, sessionStore } from '../store/session.js';
import { updateColumnParams } from '../store/layout.js';
import { prefillHashtag } from '../store/compose.js';
import { setTagFollowed } from '../store/followedTags.js';
import { navigate } from '../lib/router.js';
import { t } from '../lib/i18n.js';
import './columns.css';

/** Column params are kept in the saved layout, so settings survive reloads. */
function useColumnSetting(columnId, params, key, fallback) {
  const [local, setLocal] = useState(params?.[key] ?? fallback);
  const value = columnId ? params?.[key] ?? fallback : local;
  const set = (v) => (columnId ? updateColumnParams(columnId, { [key]: v }) : setLocal(v));
  return [value, set];
}

const acceptUpdate = (event, payload) => (event === 'update' ? payload : null);

export function HomeColumn({ column, frame }) {
  const params = column.params;
  const [showReblogs, setShowReblogs] = useColumnSetting(column.id, params, 'showReblogs', true);
  const [showReplies, setShowReplies] = useColumnSetting(column.id, params, 'showReplies', true);
  const me = sessionStore.get().me;
  const list = usePagedList({
    path: '/api/v1/timelines/home',
    stream: { name: 'user', params: {}, accept: acceptUpdate },
  });
  const visible = useMemo(() => ({
    ...list,
    items: list.items.filter((id) => {
      const s = statuses.get(id);
      if (!s) return false;
      if (!showReblogs && s.reblog) return false;
      // Like Mastodon: hide replies to other people, keep self-threads and replies to me.
      if (!showReplies && s.in_reply_to_id && s.in_reply_to_account_id !== s.account.id && s.in_reply_to_account_id !== me?.id) return false;
      return true;
    }),
  }), [list, showReblogs, showReplies]);

  // Server announcements behind a megaphone in the header, open while some are unread.
  const unreadAnnouncements = useUnreadAnnouncements();
  const hasAnnouncements = useHasAnnouncements();
  const [showAnnouncements, setShowAnnouncements] = useState(false);
  useEffect(() => { if (unreadAnnouncements > 0) setShowAnnouncements(true); }, [unreadAnnouncements > 0]);

  return (
    <Column
      {...frame}
      icon="home"
      title={t('column.home')}
      headerActions={hasAnnouncements && (
        <IconButton
          icon="announcement"
          size="lg"
          label={showAnnouncements ? t('announcements.hide') : t('announcements.show')}
          active={showAnnouncements}
          aria-expanded={showAnnouncements}
          onClick={() => setShowAnnouncements((v) => !v)}
        />
      )}
      settings={
        <>
          <Toggle checked={showReblogs} onChange={setShowReblogs} label={t('settings.showReblogs')} />
          <Toggle checked={showReplies} onChange={setShowReplies} label={t('settings.showReplies')} />
        </>
      }
    >
      {showAnnouncements && <Announcements />}
      <StatusList list={visible} context="home" empty={t('timeline.homeEmpty')} />
    </Column>
  );
}

export function PublicColumn({ column, frame, local }) {
  const params = column.params;
  // When the side panels have the single "public feeds" link, the opened (unpinned) column
  // switches between local and federated with tabs instead.
  const tabbed = useStore(layoutStore, (l) => (l.mode === 'advanced' ? [l.panels.drawer] : [l.panels.left, l.panels.right])
    .some((blocks) => blocks.some((b) => b.type === 'publicFeeds'))) && !column.id;
  const [onlyMedia, setOnlyMedia] = useColumnSetting(column.id, params, 'onlyMedia', false);
  const [onlyRemote, setOnlyRemote] = useColumnSetting(column.id, params, 'onlyRemote', false);
  const remote = !local && onlyRemote;
  let stream = local ? 'public:local' : remote ? 'public:remote' : 'public';
  if (onlyMedia) stream += ':media';
  const list = usePagedList({
    path: '/api/v1/timelines/public',
    params: { local: local || undefined, remote: remote || undefined, only_media: onlyMedia || undefined },
    stream: { name: stream, params: {}, accept: acceptUpdate },
  });
  return (
    <Column
      {...frame}
      icon={local ? 'local' : 'federated'}
      title={tabbed ? t('nav.publicFeeds') : local ? t('column.local') : t('column.federated')}
      settings={
        <>
          <Toggle checked={onlyMedia} onChange={setOnlyMedia} label={t('settings.onlyMedia')} />
          {!local && <Toggle checked={onlyRemote} onChange={setOnlyRemote} label={t('settings.onlyRemote')} />}
        </>
      }
    >
      {tabbed && (
        <Tabs
          label={t('nav.publicFeeds')}
          value={local ? 'local' : 'federated'}
          tabs={[
            { value: 'local', label: t('public.tab.local'), href: '#/public/local' },
            { value: 'federated', label: t('public.tab.federated'), href: '#/public' },
          ]}
        />
      )}
      <StatusList list={list} context="public" />
    </Column>
  );
}

export function HashtagColumn({ column, frame }) {
  const tag = column.params.tag;
  const [localOnly, setLocalOnly] = useColumnSetting(column.id, column.params, 'localOnly', false);
  const [info, setInfo] = useState(null);
  useEffect(() => {
    setInfo(null);
    api().get(`/api/v1/tags/${encodeURIComponent(tag)}`).then(setInfo).catch(() => {});
  }, [tag]);
  const list = usePagedList({
    path: `/api/v1/timelines/tag/${encodeURIComponent(tag)}`,
    params: { local: localOnly || undefined },
    stream: { name: localOnly ? 'hashtag:local' : 'hashtag', params: { tag }, accept: acceptUpdate },
  });
  const toggleFollow = async () => {
    try {
      const res = await api().post(`/api/v1/tags/${encodeURIComponent(tag)}/${info.following ? 'unfollow' : 'follow'}`);
      setInfo(res);
      setTagFollowed(res, res.following);
    } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <Column
      {...frame}
      icon="hashtag"
      title={`#${tag}`}
      headerActions={info && (
        <Button size="sm" variant={info.following ? 'secondary' : 'primary'} onClick={toggleFollow}>
          {info.following ? t('hashtag.unfollow') : t('hashtag.follow')}
        </Button>
      )}
      settings={<Toggle checked={localOnly} onChange={setLocalOnly} label={t('settings.localOnly')} />}
    >
      <StatusList list={list} context="public" empty={t('hashtag.empty')} />
    </Column>
  );
}

export function ListColumn({ column, frame }) {
  const listId = column.params.listId;
  const [info, setInfo] = useState(null);
  const [title, setTitle] = useState('');
  useEffect(() => {
    api().get(`/api/v1/lists/${listId}`).then((l) => { setInfo(l); setTitle(l.title); }).catch(() => {});
  }, [listId]);
  const list = usePagedList({
    path: `/api/v1/timelines/list/${listId}`,
    stream: { name: 'list', params: { list: listId }, accept: acceptUpdate },
  });
  const save = async (patch) => {
    try {
      setInfo(await api().put(`/api/v1/lists/${listId}`, { title: info.title, replies_policy: info.replies_policy, exclusive: info.exclusive, ...patch }));
    } catch (e) { toast(e.message, 'error'); }
  };
  const remove = async () => {
    if (!(await confirmDialog({ title: t('lists.deleteTitle'), message: t('lists.deleteConfirm'), confirmLabel: t('lists.delete') }))) return;
    await api().del(`/api/v1/lists/${listId}`);
    navigate('/lists');
  };
  return (
    <Column
      {...frame}
      icon="list"
      title={info?.title || t('column.list')}
      settings={info && (
        <>
          <form class="inline-form" onSubmit={(e) => { e.preventDefault(); save({ title }); }}>
            <TextInput value={title} onInput={setTitle} aria-label={t('lists.title')} />
            <Button type="submit" size="sm" variant="secondary">{t('common.save')}</Button>
          </form>
          <Select
            value={info.replies_policy}
            onChange={(v) => save({ replies_policy: v })}
            aria-label={t('lists.repliesPolicy')}
            options={[
              { value: 'followed', label: t('lists.repliesFollowed') },
              { value: 'list', label: t('lists.repliesList') },
              { value: 'none', label: t('lists.repliesNone') },
            ]}
          />
          <Toggle checked={!!info.exclusive} onChange={(v) => save({ exclusive: v })} label={t('lists.exclusive')} />
          <div class="inline-form">
            <Button size="sm" variant="secondary" icon="person" href={`#/lists/${listId}/members`}>{t('lists.members')}</Button>
            <Button size="sm" variant="danger" icon="delete" onClick={remove}>{t('lists.delete')}</Button>
          </div>
        </>
      )}
    >
      <StatusList list={list} context="home" empty={t('lists.timelineEmpty')} />
    </Column>
  );
}

function simpleStatusColumn({ path, icon, titleKey, emptyKey, context = 'home' }) {
  return function SimpleColumn({ frame }) {
    const list = usePagedList({ path });
    return (
      <Column {...frame} icon={icon} title={t(titleKey)}>
        <StatusList list={list} context={context} empty={t(emptyKey)} />
      </Column>
    );
  };
}

export const BookmarksColumn = simpleStatusColumn({ path: '/api/v1/bookmarks', icon: 'bookmark', titleKey: 'column.bookmarks', emptyKey: 'bookmarks.empty' });
export const FavouritesColumn = simpleStatusColumn({ path: '/api/v1/favourites', icon: 'star', titleKey: 'column.favourites', emptyKey: 'favourites.empty' });

/** Private mentions, from the conversations API. Each conversation shows its latest post. */
export function DirectColumn({ frame }) {
  const normalize = (c) => {
    if (!c.last_status) return null;
    return putStatus(c.last_status);
  };
  const list = usePagedList({
    path: '/api/v1/conversations',
    normalize,
    stream: { name: 'direct', params: {}, accept: (event, payload) => (event === 'conversation' ? payload : null) },
  });
  return (
    <Column {...frame} icon="mail" title={t('column.direct')}>
      <StatusList list={list} context="thread" empty={t('direct.empty')} />
    </Column>
  );
}
