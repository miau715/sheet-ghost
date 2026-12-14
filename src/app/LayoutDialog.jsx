// Appearance and layout settings: appearance options, single / advanced (multi-column) mode,
// compose mode, what the side panels hold (left / right in single-column mode, the drawer in
// multi-column mode; only the ones the current mode uses are shown), and which columns are pinned.
import { Dialog } from '../components/Dialog.jsx';
import { Button, IconButton } from '../components/Button.jsx';
import { Check, Select } from '../components/Form.jsx';
import { ReorderableList } from '../components/ReorderableList.jsx';
import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import {
  layoutStore, setMode, setComposeMode, addColumn, removeColumn, moveColumn, sameColumn, DEFAULT_LAYOUT,
  PANEL_BLOCK_TYPES, addPanelBlock, removePanelBlock, movePanelBlock, transferPanelBlock,
} from '../store/layout.js';
import { COLUMN_TYPES } from './columns.js';
import { AppearanceSettings } from './AppearanceSettings.jsx';
import { PANEL_BLOCK_INFO } from './SidePanel.jsx';
import './dialogs.css';
import './LayoutDialog.css';

const ADDABLE = ['home', 'notifications', 'local', 'federated', 'direct', 'bookmarks', 'favourites', 'explore', 'trending'];

const blockLabel = (type) => t(PANEL_BLOCK_INFO[type][1]);
// Separators have their own button.
const ADDABLE_BLOCKS = PANEL_BLOCK_TYPES.filter((type) => type !== 'separator');

/** One side panel's blocks. other: the panel blocks can be sent to, if any. */
function PanelEditor({ panel, other }) {
  const blocks = useStore(layoutStore, (l) => l.panels[panel]);
  const items = blocks.map((b) => ({ id: b.id, icon: PANEL_BLOCK_INFO[b.type][0], label: blockLabel(b.type), muted: b.type === 'separator' }));
  return (
    <fieldset class="dialog-form__group">
      <legend class="dialog-form__legend">{t(`layout.panel.${panel}`)}</legend>
      <ReorderableList
        items={items}
        onMove={(id, delta) => movePanelBlock(panel, id, delta)}
        onRemove={(id) => removePanelBlock(panel, id)}
        removeLabel={t('layout.panel.remove')}
        empty={t('layout.panel.empty')}
        actions={other && ((item) => (
          <IconButton icon={other === 'right' ? 'right' : 'left'} label={t(`layout.panel.moveTo.${other}`)} onClick={() => transferPanelBlock(panel, other, item.id)} />
        ))}
      />
      <div class="layout-dialog__add">
        <Select
          value=""
          aria-label={t('layout.panel.add')}
          onChange={(type, e) => {
            if (type) addPanelBlock(panel, type);
            e.currentTarget.value = ''; // back to the "add" prompt
          }}
          options={[{ value: '', label: t('layout.panel.add') }, ...ADDABLE_BLOCKS.map((type) => ({ value: type, label: blockLabel(type) }))]}
        />
        <Button size="sm" variant="secondary" icon="add" onClick={() => addPanelBlock(panel, 'separator')}>{t('layout.panel.addSeparator')}</Button>
      </div>
    </fieldset>
  );
}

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

        {layout.mode === 'single' ? (
          <>
            <p class="dialog-form__hint">{t('layout.panelsHint')}</p>
            <PanelEditor panel="left" other="right" />
            <PanelEditor panel="right" other="left" />
          </>
        ) : (
          <PanelEditor panel="drawer" />
        )}

        {/* Pinned columns are only used by the multi-column layout. */}
        {layout.mode === 'advanced' && (
          <fieldset class="dialog-form__group">
            <legend class="dialog-form__legend">{t('layout.columns')}</legend>
            <p class="dialog-form__hint">{t('layout.columnsHint')}</p>
            <ReorderableList
              direction="horizontal"
              items={layout.columns.filter((c) => COLUMN_TYPES[c.type]).map((c) => ({ id: c.id, icon: COLUMN_TYPES[c.type].icon, label: COLUMN_TYPES[c.type].title(c.params) }))}
              onMove={moveColumn}
              onRemove={removeColumn}
              removeLabel={t('column.unpin')}
            />
            <div class="layout-dialog__add">
              {ADDABLE.filter((type) => !layout.columns.some((c) => sameColumn(c, { type, params: {} }))).map((type) => (
                <Button key={type} size="sm" variant="secondary" icon="add" onClick={() => addColumn(type)}>
                  {COLUMN_TYPES[type].title({})}
                </Button>
              ))}
            </div>
            <p class="dialog-form__hint">{t('layout.pinHint')}</p>
          </fieldset>
        )}

        <div>
          <Button variant="link" size="sm" onClick={() => layoutStore.set(structuredClone(DEFAULT_LAYOUT))}>{t('layout.reset')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
