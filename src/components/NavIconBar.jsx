import { Icon } from './Icon.jsx';
import { CountBadge } from './CountBadge.jsx';
import './NavIconBar.css';

/**
 * A row of icon-only navigation links; the current page gets a background.
 *   items:    [{ href, icon, label, active, badge }]; an item with onClick instead of href is a
 *             button (it does something on this page rather than go to another)
 *   trailing: extra element at the end (e.g. the account menu)
 */
export function NavIconBar({ items, trailing, label }) {
  return (
    <nav class="nav-icon-bar" aria-label={label}>
      {items.map((item) => {
        const content = <CountBadge count={item.badge}><Icon name={item.icon} filled={item.active} /></CountBadge>;
        const cls = `nav-icon-bar__item${item.active ? ' is-active' : ''}`;
        return item.onClick ? (
          <button key={item.label} type="button" class={cls} title={item.label} aria-label={item.label} onClick={item.onClick}>{content}</button>
        ) : (
          <a key={item.href} class={cls} href={item.href} title={item.label} aria-label={item.label} aria-current={item.active ? 'page' : undefined}>
            {content}
          </a>
        );
      })}
      {trailing && <span class="nav-icon-bar__trailing">{trailing}</span>}
    </nav>
  );
}
