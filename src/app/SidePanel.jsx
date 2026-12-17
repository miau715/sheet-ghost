// A side panel built from the blocks the user chose (left / right panel in single-column mode,
// the drawer in multi-column mode, the menu page on small screens). The list of blocks lives in
// the layout store; this file only knows how to draw each one.
//
// Blocks after the "bottom area" marker sit together at the bottom of the panel.
//
// Blocks that only make sense sometimes (follow requests, moderation, …) are left out when they
// do not apply, and separators are tidied afterwards so none sit at an edge or next to another.
// Links, sections and separators next to each other share one <nav> list; the "navigation link
// style" appearance option decides whether they are large (Mastodon 4) or compact (Mastodon 5).
import { useEffect, useRef } from 'preact/hooks';
import { Avatar } from '../components/Avatar.jsx';
import { AccountRow } from '../components/AccountRow.jsx';
import { Button } from '../components/Button.jsx';
import { DropdownMenu } from '../components/DropdownMenu.jsx';
import { Icon } from '../components/Icon.jsx';
import { NavIconBar } from '../components/NavIconBar.jsx';
import { SearchForm } from '../components/SearchForm.jsx';
import { useStore, createStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import { canModerate, canAdminister } from '../lib/permissions.js';
import { appearanceStore } from '../store/appearance.js';
import { layoutStore, tidySeparators, splitBottom } from '../store/layout.js';
import { openComposer } from '../store/compose.js';
import { NavLink, NavSection, useNavData, MAX_SIDEBAR_TAGS } from './NavigationPanel.jsx';
import { InlineCompose } from './ComposePanel.jsx';
import { LinkFooter } from './LinkFooter.jsx';
import './SidePanel.css';
import { accountPath } from '../lib/router.js';

/** Blocks that go in the shared link list; the rest stand on their own. */
const NAV_ITEMS = new Set([
  'server', 'home', 'notifications', 'explore', 'trending', 'local', 'federated', 'publicFeeds', 'direct',
  'bookmarks', 'favourites', 'followRequests', 'profile', 'lists', 'followedTags',
  'moderation', 'administration', 'layout', 'preferences', 'logout', 'separator',
]);

/** Icon and name of each block, for the panel editor. */
export const PANEL_BLOCK_INFO = {
  server: ['info', 'panel.block.server'],
  iconBar: ['menu', 'panel.block.iconBar'],
  search: ['search', 'column.search'],
  account: ['person', 'panel.block.account'],
  compose: ['compose', 'panel.block.compose'],
  home: ['home', 'column.home'],
  notifications: ['notifications', 'column.notifications'],
  explore: ['explore', 'column.explore'],
  trending: ['trending', 'column.trending'],
  local: ['local', 'column.local'],
  federated: ['federated', 'column.federated'],
  publicFeeds: ['local', 'panel.block.publicFeeds'],
  direct: ['mail', 'column.direct'],
  bookmarks: ['bookmark', 'column.bookmarks'],
  favourites: ['star', 'column.favourites'],
  followRequests: ['requests', 'panel.block.followRequests'],
  profile: ['person', 'nav.profile'],
  lists: ['list', 'column.lists'],
  followedTags: ['hashtag', 'column.followedTags'],
  moderation: ['gavel', 'panel.block.moderation'],
  administration: ['admin', 'panel.block.administration'],
  layout: ['layout', 'nav.layout'],
  preferences: ['settings', 'nav.preferences'],
  logout: ['logout', 'nav.logout'],
  footer: ['link', 'panel.block.footer'],
  separator: [null, 'panel.block.separator'],
  bottomArea: [null, 'panel.block.bottomArea'],
};

/** True when the blocks give a way to the appearance & layout dialog. */
export const opensLayoutDialog = (blocks) => blocks.some((b) => b.type === 'layout' || b.type === 'iconBar');

function shown(type, nav) {
  switch (type) {
    case 'account':
    case 'profile':
    case 'iconBar': return !!nav.me;
    case 'followRequests': return nav.requests > 0;
    case 'moderation': return canModerate(nav.me);
    case 'administration': return canAdminister(nav.me);
    case 'followedTags': return nav.tags?.length > 0; // only once there are some, as in Mastodon 5
    default: return true;
  }
}

function accountMenu({ me, origin, requests, logout, openLayout }) {
  // Same arrangement as the Mastodon 5 account menu, plus our own appearance & layout settings.
  return [
    { account: me, href: `#${accountPath(me)}` },
    { label: t('nav.viewProfile'), icon: 'person', href: `#${accountPath(me)}` },
    { label: t('nav.settings'), icon: 'settings', href: `${origin}/settings/preferences`, external: true },
    { label: t('nav.layout'), icon: 'layout', onClick: openLayout },
    null,
    { label: t('column.favourites'), icon: 'star', href: '#/favourites' },
    requests > 0 && { label: `${t('column.followRequests')} (${requests})`, icon: 'requests', href: '#/follow_requests' },
    null,
    { heading: t('nav.relationships') },
    { label: t('nav.followers'), icon: 'follow', href: `#${accountPath(me, '/followers')}` },
    { label: t('nav.following'), icon: 'group', href: `#${accountPath(me, '/following')}` },
    { label: t('nav.mutes'), icon: 'mute', href: '#/mutes' },
    { label: t('nav.blocks'), icon: 'block', href: '#/blocks' },
    null,
    { label: t('nav.logout'), icon: 'logout', onClick: logout },
  ];
}

/** Whether the side panel's icon bar has turned into a search box. */
const sidePanelSearch = createStore(false);
/** What was typed there: kept when the box turns back into the icon bar, as in Mastodon. */
const sidePanelSearchText = createStore('');

function Block({ type, nav, path, compact, composeMode }) {
  const searching = useStore(sidePanelSearch);
  const { me, origin, instance, unread, requests, lists, tags, is, logout, openLayout } = nav;
  const serverName = instance?.domain || instance?.uri || origin;
  switch (type) {
    case 'server':
      return (
        <a class="nav-panel__server" href="#/home" title={instance?.title}>
          <span class="nav-panel__server-name">{serverName}</span>
        </a>
      );
    case 'iconBar':
      // Mastodon 5: the search button turns the bar into a search box until it is closed.
      if (searching) {
        return (
          <SearchForm
            inPanel
            autoFocus
            initial={sidePanelSearchText.get()}
            onQueryChange={(q) => sidePanelSearchText.set(q)}
            onClose={() => sidePanelSearch.set(false)}
          />
        );
      }
      return (
        <NavIconBar
          label={t('nav.label')}
          items={[
            { href: '#/home', icon: 'home', label: t('column.home'), active: is('/home') },
            { onClick: () => sidePanelSearch.set(true), icon: 'search', label: t('column.search'), active: is('/search') },
            { href: '#/conversations', icon: 'mail', label: t('column.direct'), active: is('/conversations') },
            { href: '#/notifications', icon: 'notifications', label: t('column.notifications'), active: is('/notifications'), badge: unread },
          ]}
          trailing={(
            <DropdownMenu
              items={accountMenu(nav)}
              label={t('nav.accountMenu')}
              trigger={({ toggle, open }) => (
                <button type="button" class={`side-panel__account-menu${open || is(accountPath(me)) ? ' is-active' : ''}`} onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={t('nav.accountMenu')}>
                  <Avatar account={me} size="xs" />
                  <Icon name="expand" className="icon--sm" />
                </button>
              )}
            />
          )}
        />
      );
    case 'search': return <SearchForm inPanel />;
    case 'account': return <AccountRow account={me} size="sm" flush />;
    case 'compose':
      return composeMode === 'panel'
        ? <InlineCompose />
        : <Button block icon="compose" onClick={openComposer}>{t('compose.newPost')}</Button>;
    case 'home': return <NavLink href="#/home" icon="home" label={t('column.home')} active={is('/home')} />;
    case 'notifications': return <NavLink href="#/notifications" icon="notifications" label={t('column.notifications')} active={is('/notifications')} badge={unread} />;
    case 'explore': return <NavLink href="#/explore" icon="explore" label={t('column.explore')} active={is('/explore')} />;
    case 'trending': return <NavLink href="#/trending" icon="trending" label={t('column.trending')} active={is('/trending')} />;
    case 'local': return <NavLink href="#/public/local" icon="local" label={t('column.local')} active={is('/public/local')} />;
    case 'federated': return <NavLink href="#/public" icon="federated" label={t('column.federated')} active={path === '/public'} />;
    case 'publicFeeds': return <NavLink href="#/public/local" icon="local" label={t('nav.publicFeeds')} active={is('/public')} />;
    case 'direct': return <NavLink href="#/conversations" icon="mail" label={t('column.direct')} active={is('/conversations')} />;
    case 'bookmarks': return <NavLink href="#/bookmarks" icon="bookmark" label={t('column.bookmarks')} active={is('/bookmarks')} />;
    case 'favourites': return <NavLink href="#/favourites" icon="star" label={t('column.favourites')} active={is('/favourites')} />;
    case 'followRequests': return <NavLink href="#/follow_requests" icon="requests" label={t('column.followRequests')} active={is('/follow_requests')} badge={requests} />;
    case 'profile': return <NavLink href={`#${accountPath(me)}`} icon="person" label={t('nav.profile')} active={is(accountPath(me))} />;
    case 'lists':
      return compact ? (
        // "Create" first, above the lists, like Mastodon's.
        <NavSection id="lists" label={t('column.lists')} count={lists.length} alwaysToggle>
          <NavLink href="#/lists" icon="add" label={t('lists.create')} active={path === '/lists'} />
          {lists.map((l) => <NavLink key={l.id} href={`#/lists/${l.id}`} icon="list" label={l.title} active={is(`/lists/${l.id}`)} />)}
        </NavSection>
      ) : (
        <NavSection id="lists" href="#/lists" icon="list" label={t('column.lists')} active={path === '/lists'} count={lists.length}>
          <NavLink href="#/lists" icon="add" label={t('lists.create')} active={false} />
          {lists.map((l) => <NavLink key={l.id} href={`#/lists/${l.id}`} icon="list" label={l.title} active={is(`/lists/${l.id}`)} />)}
        </NavSection>
      );
    case 'followedTags': {
      const list = tags || [];
      const tagLink = (tag) => (
        <NavLink
          key={tag.name}
          href={`#/tags/${encodeURIComponent(tag.name)}`}
          icon={compact ? undefined : 'hashtag'}
          label={compact ? `#${tag.name}` : tag.name}
          active={path.toLowerCase() === `/tags/${tag.name.toLowerCase()}`}
        />
      );
      const more = list.length > MAX_SIDEBAR_TAGS && <a class="nav-panel__more" href="#/followed_tags">{t('nav.viewAll')}</a>;
      return compact ? (
        <NavSection id="tags" label={t('column.followedTags')} count={list.length}>
          {list.slice(0, MAX_SIDEBAR_TAGS).map(tagLink)}{more}
        </NavSection>
      ) : (
        <NavSection id="tags" href="#/followed_tags" icon="hashtag" label={t('column.followedTags')} active={is('/followed_tags')} count={list.length}>
          {list.slice(0, MAX_SIDEBAR_TAGS).map(tagLink)}{more}
        </NavSection>
      );
    }
    case 'moderation': return <NavLink href={`${origin}/admin/reports`} icon="gavel" label={t('nav.moderation')} external />;
    case 'administration': return <NavLink href={`${origin}/admin/dashboard`} icon="admin" label={t('nav.administration')} external />;
    case 'layout': return <NavLink icon="layout" label={t('nav.layout')} onClick={openLayout} />;
    case 'preferences': return <NavLink href={`${origin}/settings/preferences`} icon="settings" label={t('nav.preferences')} external />;
    case 'logout': return <NavLink icon="logout" label={t('nav.logout')} onClick={logout} />;
    case 'separator': return <hr class="nav-panel__separator" />;
    case 'footer': return <LinkFooter layout="stacked" />;
    default: return null;
  }
}

export function SidePanel({ blocks, path }) {
  const navStyle = useStore(appearanceStore, (a) => a.navStyle);
  const composeMode = useStore(layoutStore, (l) => l.compose);
  const nav = useNavData(path);
  const compact = navStyle === 'compact';
  // Going to another page turns the search box back into the icon bar (the search page itself,
  // where a search leads, keeps it).
  const lastPath = useRef(path);
  useEffect(() => {
    if (path === lastPath.current) return;
    lastPath.current = path;
    if (!path.startsWith('/search')) sidePanelSearch.set(false);
  }, [path]);

  const draw = (b) => <Block key={b.id} type={b.type} nav={nav} path={path} compact={compact} composeMode={composeMode} />;

  /** Blocks of one area; links, sections and separators next to each other share one list. */
  const area = (list) => {
    const groups = [];
    for (const b of tidySeparators(list.filter((x) => shown(x.type, nav)))) {
      const inNav = NAV_ITEMS.has(b.type);
      const last = groups[groups.length - 1];
      if (inNav && last?.nav) last.blocks.push(b);
      else groups.push({ nav: inNav, blocks: [b] });
    }
    return groups.map((g) => {
      if (!g.nav) return g.blocks.map(draw);
      const cls = `nav-panel${compact ? ' nav-panel--compact' : ''}`;
      // A list of only separators is no navigation.
      return g.blocks.some((b) => b.type !== 'separator')
        ? <nav key={g.blocks[0].id} class={cls} aria-label={t('nav.label')}>{g.blocks.map(draw)}</nav>
        : <div key={g.blocks[0].id} class={cls}>{g.blocks.map(draw)}</div>;
    });
  };

  const { top, bottom } = splitBottom(blocks);
  return (
    <div class={`side-panel side-panel--${navStyle}`}>
      {area(top)}
      {bottom && <div class="side-panel__bottom">{area(bottom)}</div>}
    </div>
  );
}
