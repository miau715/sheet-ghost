import { IconButton } from './Button.jsx';
import { t } from '../lib/i18n.js';
import './InfoPanel.css';

/**
 * Information shown in a small panel (DropdownMenu's content): a title, an optional close
 * button, the content, and optional actions under it.
 *   size: sm (notes on media: ALT text, help) | md (larger text, e.g. what a handle is)
 * Content can use .info-panel__text (keeps line breaks) and .info-panel__text--secondary.
 */
export function InfoPanel({ title, onClose, size = 'sm', actions, children }) {
  return (
    <div class={`info-panel info-panel--${size}`}>
      <div class="info-panel__header">
        <p class="info-panel__title">{title}</p>
        {onClose && <IconButton icon="close" label={t('dialog.close')} onClick={onClose} />}
      </div>
      {children}
      {actions && <div class="info-panel__actions">{actions}</div>}
    </div>
  );
}
