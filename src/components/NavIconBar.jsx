import { Icon } from './Icon.jsx';
import { CountBadge } from './CountBadge.jsx';
import './NavIconBar.css';

/**
 * A row of icon-only navigation links; the current page gets a background.
 *   items:    [{ href, icon, label, active, badge }]
 *   trailing: extra element at the end (e.g. the account menu)
 */
export function NavIconBar({ items, trailing, label }) {
  return (
    <nav class="nav-icon-bar" aria-label={label}>
      {items.map((item) => (
        <a
          key={item.href}
          class={`nav-icon-bar__item${item.active ? ' is-active' : ''}`}
          href={item.href}
          title={item.label}
          aria-label={item.label}
          aria-current={item.active ? 'page' : undefined}
        >
          <CountBadge count={item.badge}><Icon name={item.icon} filled={item.active} /></CountBadge>
        </a>
      ))}
      {trailing && <span class="nav-icon-bar__trailing">{trailing}</span>}
    </nav>
  );
}
