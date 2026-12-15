import { t } from '../lib/i18n.js';
import './ContentWarning.css';

/**
 * Content-warning fold: summary line + show more/less toggle. Content renders only when expanded.
 * spoilerHtml is already sanitised.
 */
export function ContentWarning({ spoilerHtml, expanded, onToggle, children, label }) {
  return (
    <div class={`content-warning${expanded ? ' is-expanded' : ''}`}>
      <div class="content-warning__bar">
        <span class="content-warning__summary" dangerouslySetInnerHTML={{ __html: spoilerHtml }} />
        <button type="button" class="content-warning__toggle" aria-expanded={expanded} onClick={onToggle} data-hotkey="spoiler">
          {expanded ? t('status.showLess') : (label || t('status.showMore'))}
        </button>
      </div>
      {expanded && <div class="content-warning__content">{children}</div>}
    </div>
  );
}
