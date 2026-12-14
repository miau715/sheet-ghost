import { Avatar } from './Avatar.jsx';
import { DisplayName } from './DisplayName.jsx';
import { accountPath } from '../lib/router.js';
import './AccountRow.css';

/**
 * One account in a list (followers, search results, follow requests). `actions` go on the right.
 * `flush` drops the row's own padding and border, for use inside a container that already has spacing.
 */
export function AccountRow({ account, actions, size = 'md', note, flush = false }) {
  if (!account) return null;
  return (
    <div class={`account-row account-row--${size}${flush ? ' account-row--flush' : ''}`}>
      <a class="account-row__link" href={`#${accountPath(account)}`}>
        <Avatar account={account} size={size === 'sm' ? 'sm' : 'md'} />
        <span class="account-row__text">
          <DisplayName account={account} />
          {note && <span class="account-row__note">{note}</span>}
        </span>
      </a>
      {actions && <div class="account-row__actions">{actions}</div>}
    </div>
  );
}
