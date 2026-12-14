import { emojifyText } from '../lib/html.js';
import './DisplayName.css';

/**
 * Account display name (with custom emojis) and @handle.
 * layout: inline (name and handle on one line) | stacked (handle under name)
 */
export function DisplayName({ account, layout = 'stacked', showAcct = true, size = 'md' }) {
  if (!account) return null;
  const name = account.display_name || account.username;
  return (
    <span class={`display-name display-name--${layout} display-name--${size}`}>
      <bdi class="display-name__name" dangerouslySetInnerHTML={{ __html: emojifyText(name, account.emojis) }} />
      {showAcct && <span class="display-name__acct">@{account.acct}</span>}
    </span>
  );
}
