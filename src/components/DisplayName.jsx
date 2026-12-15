import { emojifyText } from '../lib/html.js';
import './DisplayName.css';

/**
 * Account display name (with custom emojis) and @handle.
 * layout: inline (name and handle on one line) | stacked (handle under name)
 * part:   both | name | acct — show only one half (when the two go in separate places)
 */
export function DisplayName({ account, layout = 'stacked', showAcct = true, size = 'md', part = 'both' }) {
  if (!account) return null;
  const name = account.display_name || account.username;
  return (
    <span class={`display-name display-name--${layout} display-name--${size}`}>
      {part !== 'acct' && <bdi class="display-name__name" dangerouslySetInnerHTML={{ __html: emojifyText(name, account.emojis) }} />}
      {showAcct && part !== 'name' && <span class="display-name__acct">@{account.acct}</span>}
    </span>
  );
}

/** Plain text with an account's custom emoji drawn, e.g. a column title that contains a name. */
export function EmojiText({ text, emojis }) {
  return <bdi dangerouslySetInnerHTML={{ __html: emojifyText(text, emojis) }} />;
}
