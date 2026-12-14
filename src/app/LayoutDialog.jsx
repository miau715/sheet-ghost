// Appearance and layout settings: appearance options, single / advanced (multi-column) mode,
// compose mode, what the side panels hold (left / right in single-column mode, the drawer in
// multi-column mode; only the ones the current mode uses are listed, each edited in its own
// dialog), and which columns are pinned (multi-column mode only).
import { Dialog, openModal } from '../components/Dialog.jsx';
import { Button, IconButton } from '../components/Button.jsx';
import { Check, Select } from '../components/Form.jsx';
import { ReorderableList } from '../components/ReorderableList.jsx';
import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import {
  layoutStore, setMode, setComposeMode, addColumn, removeColumn, moveColumnTo, sameColumn, DEFAULT_LAYOUT,
  PANEL_BLOCK_TYPES, BOTTOM_AREA, addPanelBlock, removePanelBlock, movePanelBlockTo, transferPanelBlock, setPanelBottom,
} from '../store/layout.js';
import { COLUMN_TYPES } from './columns.js';
import { AppearanceSettings } from './AppearanceSettings.jsx';
import { PANEL_BLOCK_INFO } from './SidePanel.jsx';
import './dialogs.css';
import './LayoutDialog.css';

const ADDABLE = ['home', 'notifications', 'local', 'federated', 'direct', 'bookmarks', 'favourites', 'explore', 'trending'];

const blockLabel = (type) => t(PANEL_BLOCK_INFO[type][1]);
// Separators have their own button; the bottom area is turned on with its checkbox.
const ADDABLE_BLOCKS = PANEL_BLOCK_TYPES.filter((type) => type !== 'separator' && type !== BOTTOM_AREA);

/** Dialog for one side panel's blocks. other: the panel blocks can be sent to, if any. */
function PanelDialog({ panel, other, onClose }) {
  const blocks = useStore(layoutStore, (l) => l.panels[panel]);
  const hasBottom = blocks.some((b) => b.type === BOTTOM_AREA);
  const items = blocks.map((b) => (b.type === BOTTOM_AREA
    ? { id: b.id, label: t('layout.panel.bottomDivider'), divider: true }
    : { id: b.id, icon: PANEL_BLOCK_INFO[b.type][0], label: blockLabel(b.type), muted: b.type === 'separator' }));
  return (
    <Dialog
      title={t(`layout.panel.edit.${panel}`)}
      onClose={onClose}
      footer={<Button onClick={onClose}>{t('dialog.done')}</Button>}
    >
      <div class="dialog-form">
        <p class="dialog-form__hint">{t('layout.panel.dragHint')}</p>
        <Check checked={hasBottom} onChange={(on) => setPanelBottom(panel, on)} label={t('layout.panel.bottom')} hint={t('layout.panel.bottomHint')} />
        <ReorderableList
          items={items}
          onMove={(id, to) => movePanelBlockTo(panel, id, to)}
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
      </div>
    </Dialog>
  );
}

/** One line in the layout dialog: the panel's name, what it holds, and a button to edit it. */
function PanelSummary({ panel, other }) {
  const blocks = useStore(layoutStore, (l) => l.panels[panel]);
  const names = blocks.filter((b) => b.type !== 'separator' && b.type !== BOTTOM_AREA).map((b) => blockLabel(b.type));
  return (
    <div class="layout-dialog__panel">
      <span class="layout-dialog__panel-name">{t(`layout.panel.${panel}`)}</span>
      <span class="layout-dialog__panel-contents">{names.length ? names.join('、') : t('layout.panel.emptyShort')}</span>
      <Button size="sm" variant="secondary" icon="edit" onClick={() => openModal((close) => <PanelDialog panel={panel} other={other} onClose={close} />)}>
        {t(`layout.panel.edit.${panel}`)}
      </Button>
    </div>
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

        <fieldset class="dialog-form__group">
          <legend class="dialog-form__legend">{t('layout.panels')}</legend>
          {layout.mode === 'single' ? (
            <>
              <PanelSummary panel="left" other="right" />
              <PanelSummary panel="right" other="left" />
              <p class="dialog-form__hint">{t('layout.panelsHint')}</p>
            </>
          ) : (
            <PanelSummary panel="drawer" />
          )}
        </fieldset>

        {/* Pinned columns are only used by the multi-column layout. */}
        {layout.mode === 'advanced' && (
          <fieldset class="dialog-form__group">
            <legend class="dialog-form__legend">{t('layout.columns')}</legend>
            <p class="dialog-form__hint">{t('layout.columnsHint')}</p>
            <ReorderableList
              items={layout.columns.map((c) => ({ id: c.id, icon: COLUMN_TYPES[c.type]?.icon, label: COLUMN_TYPES[c.type]?.title(c.params) ?? c.type }))}
              onMove={moveColumnTo}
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
