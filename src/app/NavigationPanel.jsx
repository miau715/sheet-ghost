// Building blocks for the side panels (SidePanel.jsx): a navigation link, a collapsible
// section of links, and the data the panels need.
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

/** Data and actions the side panel blocks need. */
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
