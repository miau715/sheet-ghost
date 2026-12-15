import { t } from '../lib/i18n.js';
import './CountBadge.css';

/**
 * An icon with an unread count on its top right corner (99+ above 99), like Mastodon's
 * notification bell. Wraps the icon itself, so it fits any container. No count, no badge.
 */
export function CountBadge({ count, children }) {
  return (
    <span class="count-badge">
      {children}
      {count > 0 && (
        <span class="count-badge__count" aria-label={t('nav.unread', { count })}>{count > 99 ? '99+' : count}</span>
      )}
    </span>
  );
}
