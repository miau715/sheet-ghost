// Appearance and layout settings: appearance options, single / advanced (multi-column) mode,
// compose mode, and which column blocks are pinned.
import { Dialog } from '../components/Dialog.jsx';
import { Button, IconButton } from '../components/Button.jsx';
import { Check } from '../components/Form.jsx';
import { Icon } from '../components/Icon.jsx';
import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import { layoutStore, setMode, setComposeMode, addColumn, removeColumn, moveColumn, sameColumn, DEFAULT_LAYOUT } from '../store/layout.js';
import { COLUMN_TYPES } from './columns.js';
import { AppearanceSettings } from './AppearanceSettings.jsx';
import './dialogs.css';
import './LayoutDialog.css';

const ADDABLE = ['home', 'notifications', 'local', 'federated', 'direct', 'bookmarks', 'favourites', 'explore', 'trending'];

export function LayoutDialog({ onClose }) {
  const layout = useStore(layoutStore);
  return (
    <Dialog title={t('layout.title')} size="wide" onClose={onClose}>
      <div class="dialog-form">
        <AppearanceSettings />

        <fieldset class="dialog-form__group">
          <legend class="dialog-form__legend">{t('layout.mode')}</legend>
          <Check type="radio" name="layout-mode" checked={layout.mode === 'single'} onChange={() => setMode('single')} label={t('layout.single')} hint={t('layout.singleHint')} />
          <Check type="radio" name="layout-mode" checked={layout.mode === 'advanced'} onChange={() => setMode('advanced')} label={t('layout.advanced')} hint={t('layout.advancedHint')} />
        </fieldset>

        <fieldset class="dialog-form__group">
          <legend class="dialog-form__legend">{t('layout.compose')}</legend>
          <Check type="radio" name="layout-compose" checked={layout.compose === 'modal'} onChange={() => setComposeMode('modal')} label={t('layout.composeModal')} hint={t('layout.composeModalHint')} />
          <Check type="radio" name="layout-compose" checked={layout.compose === 'panel'} onChange={() => setComposeMode('panel')} label={t('layout.composePanel')} hint={t('layout.composePanelHint')} />
        </fieldset>

        <fieldset class="dialog-form__group">
          <legend class="dialog-form__legend">{t('layout.columns')}</legend>
          <p class="dialog-form__hint">{t('layout.columnsHint')}</p>
          <ol class="layout-dialog__columns">
            {layout.columns.map((c, i) => {
              const def = COLUMN_TYPES[c.type];
              if (!def) return null;
              return (
                <li key={c.id} class="layout-dialog__column">
                  <Icon name={def.icon} />
                  <span class="layout-dialog__column-title">{def.title(c.params)}</span>
                  <IconButton icon="left" label={t('column.moveLeft')} disabled={i === 0} onClick={() => moveColumn(c.id, -1)} />
                  <IconButton icon="right" label={t('column.moveRight')} disabled={i === layout.columns.length - 1} onClick={() => moveColumn(c.id, 1)} />
                  <IconButton icon="close" label={t('column.unpin')} onClick={() => removeColumn(c.id)} />
                </li>
              );
            })}
          </ol>
          <div class="layout-dialog__add">
            {ADDABLE.filter((type) => !layout.columns.some((c) => sameColumn(c, { type, params: {} }))).map((type) => (
              <Button key={type} size="sm" variant="secondary" icon="add" onClick={() => addColumn(type)}>
                {COLUMN_TYPES[type].title({})}
              </Button>
            ))}
          </div>
          <p class="dialog-form__hint">{t('layout.pinHint')}</p>
        </fieldset>

        <div>
          <Button variant="link" size="sm" onClick={() => layoutStore.set(structuredClone(DEFAULT_LAYOUT))}>{t('layout.reset')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
