import { Icon } from './Icon.jsx';
import { renderContent, emojifyText } from '../lib/html.js';
import { t } from '../lib/i18n.js';
import './AccountFields.css';

/**
 * An account's profile fields (name / value pairs); verified links are marked.
 * variant: boxed   one bordered box, a row per field (classic profile header)
 *        | cards   a bordered card per field, short ones sharing a row (summary profile header)
 *        | compact name and value on one line, no borders (account hover card)
 */
export function AccountFields({ account, variant = 'boxed' }) {
  if (!account.fields?.length) return null;
  return (
    <dl class={`account-fields account-fields--${variant}`}>
      {account.fields.map((f) => (
        <div key={f.name} class={`account-fields__field${f.verified_at ? ' is-verified' : ''}`}>
          <dt dangerouslySetInnerHTML={{ __html: emojifyText(f.name, account.emojis) }} />
          <dd>
            {f.verified_at && <Icon name="check" className="icon--sm" label={t('account.verified')} />}
            <span class="rich-text" dangerouslySetInnerHTML={{ __html: renderContent(f.value, { emojis: account.emojis }) }} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
