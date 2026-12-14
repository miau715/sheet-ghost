// Main navigation links (right side in single-column mode, menu page on mobile).
// NavLink and NavSection are shared with the left sidebar (NavigationSidebar.jsx).
import { useEffect, useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { openModal, confirmDialog } from '../components/Dialog.jsx';
import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import { sessionStore, api } from '../store/session.js';
import { notificationsUnread } from '../store/notifications.js';
import { LayoutDialog } from './LayoutDialog.jsx';
import { signOut } from './session-actions.js';
import { followedTags, loadFollowedTags } from '../store/followedTags.js';
import { canModerate, canAdminister } from '../lib/permissions.js';
import './NavigationPanel.css';

export function NavLink({ href, icon, label, active, badge, external, onClick }) {
  const cls = `nav-panel__link${active ? ' is-active' : ''}`;
  const content = (
    <>
      {icon && (
        <span class="nav-panel__icon">
          <Icon name={icon} filled={active} className="icon--lg" />
          {badge > 0 && <span class="nav-panel__badge" aria-label={t('nav.unread', { count: badge })}>{badge > 99 ? '99+' : badge}</span>}
        </span>
      )}
      <span class="nav-panel__label">{label}</span>
      {external && <Icon name="external" className="icon--sm nav-panel__external" />}
    </>
  );
  if (onClick) return <button type="button" class={cls} onClick={onClick}>{content}</button>;
  return (
    <a class={cls} href={href} aria-current={active ? 'page' : undefined} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined}>
      {content}
    </a>
  );
}

const COLLAPSED_KEY = 'sg.navCollapsed';
const readCollapsed = () => {
  try { return JSON.parse(localStorage.getItem(COLLAPSED_KEY)) || {}; } catch { return {}; }
};

/**
 * A nav link with a chevron that shows / hides the items under it. Open state is remembered.
 * Without href the head is a plain heading; with alwaysToggle the chevron shows even when empty.
 */
export function NavSection({ id, href, icon, label, active, children, count, alwaysToggle = false }) {
  const toggleable = alwaysToggle || count > 0;
  const [open, setOpen] = useState(() => !readCollapsed()[id]);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    try { localStorage.setItem(COLLAPSED_KEY, JSON.stringify({ ...readCollapsed(), [id]: !next })); } catch { /* ignore */ }
  };
  return (
    <div class="nav-panel__section">
      <div class="nav-panel__section-head">
        {href ? <NavLink href={href} icon={icon} label={label} active={active} /> : <span class="nav-panel__heading">{label}</span>}
        {toggleable && (
          <button type="button" class="nav-panel__toggle" aria-expanded={open} aria-label={open ? t('nav.collapse', { name: label }) : t('nav.expand', { name: label })} onClick={toggle}>
            <Icon name={open ? 'collapse' : 'expand'} />
          </button>
        )}
      </div>
      {open && toggleable && <div class={`nav-panel__section-items${href ? '' : ' nav-panel__section-items--flat'}`}>{children}</div>}
    </div>
  );
}

/** How many followed hashtags the sidebar lists before "view all". */
export const MAX_SIDEBAR_TAGS = 8;

/** Data and actions both navigation layouts need. */
export function useNavData(path) {
  const me = useStore(sessionStore, (s) => s.me);
  const origin = useStore(sessionStore, (s) => s.client?.origin);
  const instance = useStore(sessionStore, (s) => s.instance);
  const unread = useStore(notificationsUnread);
  const [requests, setRequests] = useState(0);
  const [lists, setLists] = useState([]);
  const tags = useStore(followedTags);

  useEffect(() => {
    if (me?.locked) api().get('/api/v1/follow_requests', { limit: 40 }).then((r) => setRequests(r.length)).catch(() => {});
    api().get('/api/v1/lists').then(setLists).catch(() => {});
    if (followedTags.get() === null) loadFollowedTags().catch(() => {});
  }, [me?.id]);

  const is = (prefix) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`);
  const logout = async () => {
    if (await confirmDialog({ title: t('nav.logout'), message: t('nav.logoutConfirm'), confirmLabel: t('nav.logout') })) signOut();
  };
  const openLayout = () => openModal((close) => <LayoutDialog onClose={close} />);
  return { me, origin, instance, unread, requests, lists, tags, is, logout, openLayout };
}

export function NavigationPanel({ path }) {
  const { me, origin, instance, unread, requests, lists, tags, is, logout, openLayout } = useNavData(path);

  return (
    <nav class="nav-panel" aria-label={t('nav.label')}>
      <a class="nav-panel__server" href="#/home" title={instance?.title}>
        {instance?.thumbnail?.url && <img class="nav-panel__server-logo" src={instance.thumbnail.url} alt="" />}
        <span class="nav-panel__server-name">{instance?.domain || instance?.uri || origin}</span>
      </a>
      <NavLink href="#/home" icon="home" label={t('column.home')} active={is('/home')} />
      <NavLink href="#/notifications" icon="notifications" label={t('column.notifications')} active={is('/notifications')} badge={unread} />
      <NavLink href="#/explore" icon="explore" label={t('column.explore')} active={is('/explore') || is('/search')} />
      <NavLink href="#/trending" icon="trending" label={t('column.trending')} active={is('/trending')} />
      <NavLink href="#/public/local" icon="local" label={t('column.local')} active={is('/public/local')} />
      <NavLink href="#/public" icon="federated" label={t('column.federated')} active={path === '/public'} />
      <NavLink href="#/conversations" icon="mail" label={t('column.direct')} active={is('/conversations')} />
      <NavLink href="#/bookmarks" icon="bookmark" label={t('column.bookmarks')} active={is('/bookmarks')} />
      <NavLink href="#/favourites" icon="star" label={t('column.favourites')} active={is('/favourites')} />
      <NavSection id="lists" href="#/lists" icon="list" label={t('column.lists')} active={path === '/lists'} count={lists.length}>
        {lists.map((l) => (
          <NavLink key={l.id} href={`#/lists/${l.id}`} icon="list" label={l.title} active={is(`/lists/${l.id}`)} />
        ))}
      </NavSection>
      <NavSection id="tags" href="#/followed_tags" icon="hashtag" label={t('column.followedTags')} active={is('/followed_tags')} count={tags?.length || 0}>
        {(tags || []).slice(0, MAX_SIDEBAR_TAGS).map((tag) => (
          <NavLink key={tag.name} href={`#/tags/${encodeURIComponent(tag.name)}`} icon="hashtag" label={tag.name} active={path.toLowerCase() === `/tags/${tag.name.toLowerCase()}`} />
        ))}
        {tags?.length > MAX_SIDEBAR_TAGS && <a class="nav-panel__more" href="#/followed_tags">{t('nav.viewAll')}</a>}
      </NavSection>
      {requests > 0 && <NavLink href="#/follow_requests" icon="requests" label={t('column.followRequests')} active={is('/follow_requests')} badge={requests} />}
      {me && <NavLink href={`#/@${me.acct}`} icon="person" label={t('nav.profile')} active={is(`/@${me.acct}`)} />}

      <hr class="nav-panel__separator" />
      {canModerate(me) && <NavLink href={`${origin}/admin/reports`} icon="gavel" label={t('nav.moderation')} external />}
      {canAdminister(me) && <NavLink href={`${origin}/admin/dashboard`} icon="admin" label={t('nav.administration')} external />}
      <NavLink icon="layout" label={t('nav.layout')} onClick={openLayout} />
      <NavLink href={`${origin}/settings/preferences`} icon="settings" label={t('nav.preferences')} external />
      <NavLink icon="logout" label={t('nav.logout')} onClick={logout} />
    </nav>
  );
}
