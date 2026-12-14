// Left sidebar for the single-column layout when the "navigation" appearance option is
// "sidebar" (the Mastodon 5 arrangement): server name, a row of icon links, the compose
// button, the remaining links, collapsible custom feeds and followed hashtags, and the
// server / Mastodon links. Account links live in the menu under your avatar; moderation and
// administration links (for those with the permissions) stay in the list.
import { Avatar } from '../components/Avatar.jsx';
import { Button } from '../components/Button.jsx';
import { DropdownMenu } from '../components/DropdownMenu.jsx';
import { Icon } from '../components/Icon.jsx';
import { NavIconBar } from '../components/NavIconBar.jsx';
import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import { canModerate, canAdminister } from '../lib/permissions.js';
import { layoutStore } from '../store/layout.js';
import { openComposer } from '../store/compose.js';
import { NavLink, NavSection, useNavData, MAX_SIDEBAR_TAGS } from './NavigationPanel.jsx';
import { InlineCompose } from './ComposePanel.jsx';
import { LinkFooter } from './LinkFooter.jsx';
import './NavigationSidebar.css';

export function NavigationSidebar({ path }) {
  const { me, origin, instance, unread, requests, lists, tags, is, logout, openLayout } = useNavData(path);
  const composeMode = useStore(layoutStore, (l) => l.compose);

  // Same arrangement as the Mastodon 5 account menu, plus our own appearance & layout settings.
  const accountMenu = me ? [
    { account: me, href: `#/@${me.acct}` },
    { label: t('nav.viewProfile'), icon: 'person', href: `#/@${me.acct}` },
    { label: t('nav.settings'), icon: 'settings', href: `${origin}/settings/preferences`, external: true },
    { label: t('nav.layout'), icon: 'layout', onClick: openLayout },
    null,
    { label: t('column.favourites'), icon: 'star', href: '#/favourites' },
    requests > 0 && { label: `${t('column.followRequests')} (${requests})`, icon: 'requests', href: '#/follow_requests' },
    null,
    { heading: t('nav.relationships') },
    { label: t('nav.followers'), icon: 'follow', href: `#/@${me.acct}/followers` },
    { label: t('nav.following'), icon: 'group', href: `#/@${me.acct}/following` },
    { label: t('nav.mutes'), icon: 'mute', href: '#/mutes' },
    { label: t('nav.blocks'), icon: 'block', href: '#/blocks' },
    null,
    { label: t('nav.logout'), icon: 'logout', onClick: logout },
  ] : [];

  return (
    <div class="nav-sidebar">
      <div class="nav-sidebar__server">
        <a class="nav-sidebar__server-name" href="#/home" title={instance?.title}>{instance?.domain || instance?.uri || origin}</a>
        <span class="nav-sidebar__powered">{t('nav.poweredBy')}</span>
      </div>

      <NavIconBar
        label={t('nav.label')}
        items={[
          { href: '#/home', icon: 'home', label: t('column.home'), active: is('/home') },
          { href: '#/search', icon: 'search', label: t('column.search'), active: is('/search') },
          { href: '#/conversations', icon: 'mail', label: t('column.direct'), active: is('/conversations') },
          { href: '#/notifications', icon: 'notifications', label: t('column.notifications'), active: is('/notifications'), badge: unread },
        ]}
        trailing={me && (
          <DropdownMenu
            items={accountMenu}
            label={t('nav.accountMenu')}
            trigger={({ toggle, open }) => (
              <button type="button" class={`nav-sidebar__account${open || is(`/@${me.acct}`) ? ' is-active' : ''}`} onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={t('nav.accountMenu')}>
                <Avatar account={me} size="xs" />
                <Icon name="expand" className="icon--sm" />
              </button>
            )}
          />
        )}
      />

      {composeMode === 'panel' ? <InlineCompose /> : <Button block icon="compose" onClick={openComposer}>{t('compose.newPost')}</Button>}

      <nav class="nav-panel nav-panel--compact" aria-label={t('nav.more')}>
        <NavLink href="#/explore" icon="explore" label={t('column.explore')} active={is('/explore')} />
        <NavLink href="#/trending" icon="trending" label={t('column.trending')} active={is('/trending')} />
        <NavLink href="#/public/local" icon="local" label={t('nav.publicFeeds')} active={is('/public')} />
        <NavLink href="#/bookmarks" icon="bookmark" label={t('column.bookmarks')} active={is('/bookmarks')} />
        {canModerate(me) && <NavLink href={`${origin}/admin/reports`} icon="gavel" label={t('nav.moderation')} external />}
        {canAdminister(me) && <NavLink href={`${origin}/admin/dashboard`} icon="admin" label={t('nav.administration')} external />}

        <hr class="nav-panel__separator" />
        <NavSection id="lists" label={t('column.lists')} count={lists.length} alwaysToggle>
          {lists.map((l) => <NavLink key={l.id} href={`#/lists/${l.id}`} icon="list" label={l.title} active={is(`/lists/${l.id}`)} />)}
          <NavLink href="#/lists" icon="add" label={t('lists.create')} active={path === '/lists'} />
        </NavSection>

        {tags?.length > 0 && (
          <>
            <hr class="nav-panel__separator" />
            <NavSection id="tags" label={t('column.followedTags')} count={tags.length}>
              {tags.slice(0, MAX_SIDEBAR_TAGS).map((tag) => (
                <NavLink key={tag.name} href={`#/tags/${encodeURIComponent(tag.name)}`} label={`#${tag.name}`} active={path.toLowerCase() === `/tags/${tag.name.toLowerCase()}`} />
              ))}
              {tags.length > MAX_SIDEBAR_TAGS && <a class="nav-panel__more" href="#/followed_tags">{t('nav.viewAll')}</a>}
            </NavSection>
          </>
        )}
      </nav>

      <LinkFooter layout="stacked" />
    </div>
  );
}
