import { t } from '../lib/i18n.js';
import { Icon } from './Icon.jsx';
import './ContentWarning.css';

/**
 * Content-warning fold: summary line + show more/less toggle. Content renders only when expanded.
 * spoilerHtml is already sanitised.
 * variant: classic (small upper-case toggle, Mastodon 4)
 *        | prominent (hidden-content icon before the summary and a larger toggle, Mastodon 5)
 */
export function ContentWarning({ spoilerHtml, expanded, onToggle, children, label, variant = 'classic' }) {
  return (
    <div class={`content-warning content-warning--${variant}${expanded ? ' is-expanded' : ''}`}>
      <div class="content-warning__bar">
        {variant === 'prominent' && <Icon name="visibility_off" className="content-warning__icon" />}
        <span class="content-warning__summary" dangerouslySetInnerHTML={{ __html: spoilerHtml }} />
        <button type="button" class="content-warning__toggle" aria-expanded={expanded} onClick={onToggle} data-hotkey="spoiler">
          {expanded ? t('status.showLess') : (label || t('status.showMore'))}
        </button>
      </div>
      {expanded && <div class="content-warning__content">{children}</div>}
    </div>
  );
}
