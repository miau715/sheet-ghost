// Main navigation links (right side in single-column mode, menu page on mobile).
import { useEffect, useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { openModal, confirmDialog } from '../components/Dialog.jsx';
import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import { sessionStore, api } from '../store/session.js';
import { notificationsUnread } from '../store/notifications.js';
import { LayoutDialog } from './LayoutDialog.jsx';
import { signOut } from './session-actions.js';
import './NavigationPanel.css';

function NavLink({ href, icon, label, active, badge, external, onClick }) {
  const cls = `nav-panel__link${active ? ' is-active' : ''}`;
  const content = (
    <>
      <span class="nav-panel__icon">
        <Icon name={icon} filled={active} className="icon--lg" />
        {badge > 0 && <span class="nav-panel__badge" aria-label={t('nav.unread', { count: badge })}>{badge > 99 ? '99+' : badge}</span>}
      </span>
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

export function NavigationPanel({ path }) {
  const me = useStore(sessionStore, (s) => s.me);
  const origin = useStore(sessionStore, (s) => s.client?.origin);
  const instance = useStore(sessionStore, (s) => s.instance);
  const unread = useStore(notificationsUnread);
  const [requests, setRequests] = useState(0);
  const [lists, setLists] = useState([]);

  useEffect(() => {
    if (me?.locked) api().get('/api/v1/follow_requests', { limit: 40 }).then((r) => setRequests(r.length)).catch(() => {});
    api().get('/api/v1/lists').then(setLists).catch(() => {});
  }, [me?.id]);

  const is = (prefix) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`);
  const logout = async () => {
    if (await confirmDialog({ title: t('nav.logout'), message: t('nav.logoutConfirm'), confirmLabel: t('nav.logout') })) signOut();
  };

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
      <NavLink href="#/lists" icon="list" label={t('column.lists')} active={path === '/lists'} />
      {lists.map((l) => (
        <NavLink key={l.id} href={`#/lists/${l.id}`} icon="list" label={l.title} active={is(`/lists/${l.id}`)} />
      ))}
      {requests > 0 && <NavLink href="#/follow_requests" icon="requests" label={t('column.followRequests')} active={is('/follow_requests')} badge={requests} />}
      {me && <NavLink href={`#/@${me.acct}`} icon="person" label={t('nav.profile')} active={is(`/@${me.acct}`)} />}

      <hr class="nav-panel__separator" />
      <NavLink icon="layout" label={t('nav.layout')} onClick={() => openModal((close) => <LayoutDialog onClose={close} />)} />
      <NavLink href={`${origin}/settings/preferences`} icon="settings" label={t('nav.preferences')} external />
      <NavLink icon="logout" label={t('nav.logout')} onClick={logout} />
    </nav>
  );
}
