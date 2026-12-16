// Appearance and layout settings: appearance options, single / advanced (multi-column) mode,
// compose mode, what the side panels hold (left / right in single-column mode, the drawer in
// multi-column mode; only the ones the current mode uses are listed, each edited in its own
// dialog), and which columns are pinned (multi-column mode only).
import { useEffect, useState } from 'preact/hooks';
import { Dialog, openModal } from '../components/Dialog.jsx';
import { Button } from '../components/Button.jsx';
import { Check, Field, Select, TextInput } from '../components/Form.jsx';
import { ReorderableList } from '../components/ReorderableList.jsx';
import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import {
  layoutStore, setMode, setComposeMode, addColumn, removeColumn, moveColumnTo, sameColumn, resetLayout,
  PANEL_BLOCK_TYPES, BOTTOM_AREA, SINGLE_WIDTH_MIN, SINGLE_WIDTH_MAX, setSingleWidth, addPanelBlock, removePanelBlock, movePanelBlockTo, setPanelBottom,
} from '../store/layout.js';
import { appearanceStore, basePreset } from '../store/appearance.js';
import { COLUMN_TYPES } from './columns.js';
import { AppearanceSettings, AppearanceSelect } from './AppearanceSettings.jsx';
import { SettingsBackup } from './SettingsBackup.jsx';
import { openFeedback } from './FeedbackDialog.jsx';
import { feedbackEnabled } from '../store/feedback.js';
import { cssPx } from '../lib/viewport.js';
import { PANEL_BLOCK_INFO } from './SidePanel.jsx';
import './dialogs.css';
import './LayoutDialog.css';

const ADDABLE = ['home', 'notifications', 'local', 'federated', 'direct', 'bookmarks', 'favourites', 'explore', 'trending'];

const blockLabel = (type) => t(PANEL_BLOCK_INFO[type][1]);
// Separators have their own button; the bottom area is turned on with its checkbox.
const ADDABLE_BLOCKS = PANEL_BLOCK_TYPES.filter((type) => type !== 'separator' && type !== BOTTOM_AREA);

/** Dialog for one side panel's blocks. */
function PanelDialog({ panel, onClose }) {
  const blocks = useStore(layoutStore, (l) => l.panels[panel]);
  const hasBottom = blocks.some((b) => b.type === BOTTOM_AREA);
  const items = blocks.map((b) => (b.type === BOTTOM_AREA
    ? { id: b.id, label: t('layout.panel.bottomDivider'), divider: true, emptyText: t('layout.panel.bottomEmpty') }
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

/**
 * Post area width for the single-column layout, typed in. Empty = the default width. Applied
 * (and held to the allowed range) only on leaving the field or pressing Enter: while typing
 * "800", the "8" on its way must not turn into the minimum.
 */
function SingleWidthField() {
  const width = useStore(layoutStore, (l) => l.singleWidth);
  const [text, setText] = useState(String(width ?? ''));
  useEffect(() => setText(String(width ?? '')), [width]); // changed elsewhere (a reset, a backup)
  const commit = () => {
    const n = Number(text.trim());
    if (text.trim() === '' || !Number.isFinite(n)) setSingleWidth(null);
    else setSingleWidth(n);
    setText(String(layoutStore.get().singleWidth ?? '')); // show the value after clamping
  };
  return (
    <Field
      id="layout-single-width"
      label={t('layout.singleWidth')}
      hint={t('layout.singleWidthHint', { def: cssPx('--size-single-column-max'), min: SINGLE_WIDTH_MIN, max: SINGLE_WIDTH_MAX })}
    >
      <TextInput
        id="layout-single-width"
        type="number"
        inputMode="numeric"
        min={SINGLE_WIDTH_MIN}
        max={SINGLE_WIDTH_MAX}
        step="10"
        value={text}
        placeholder={String(cssPx('--size-single-column-max'))}
        onInput={setText}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } }}
      />
    </Field>
  );
}

/** Button that opens one side panel's dialog. */
function PanelButton({ panel }) {
  return (
    <Button size="sm" variant="secondary" icon="edit" onClick={() => openModal((close) => <PanelDialog panel={panel} onClose={close} />)}>
      {t(`layout.panel.edit.${panel}`)}
    </Button>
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
          {/* Settings only the chosen mode uses */}
          <div class="layout-dialog__mode-setting">
            {layout.mode === 'single' ? <SingleWidthField /> : <AppearanceSelect option="deck" />}
          </div>
        </fieldset>

        <fieldset class="dialog-form__group">
          <legend class="dialog-form__legend">{t('layout.compose')}</legend>
          <Check type="radio" name="layout-compose" checked={layout.compose === 'modal'} onChange={() => setComposeMode('modal')} label={t('layout.composeModal')} hint={t('layout.composeModalHint')} />
          <Check type="radio" name="layout-compose" checked={layout.compose === 'panel'} onChange={() => setComposeMode('panel')} label={t('layout.composePanel')} hint={t('layout.composePanelHint')} />
        </fieldset>

        <fieldset class="dialog-form__group">
          <legend class="dialog-form__legend">{t('layout.panels')}</legend>
          <div class="layout-dialog__add">
            {layout.mode === 'single' ? (
              <>
                <PanelButton panel="left" />
                <PanelButton panel="right" />
              </>
            ) : (
              <PanelButton panel="drawer" />
            )}
          </div>
          {layout.mode === 'single' && <p class="dialog-form__hint">{t('layout.panelsHint')}</p>}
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

        <SettingsBackup />

        {feedbackEnabled() && (
          <fieldset class="dialog-form__group">
            <legend class="dialog-form__legend">{t('feedback.title')}</legend>
            <p class="dialog-form__hint">{t('feedback.hint')}</p>
            <div class="layout-dialog__add">
              <Button size="sm" variant="secondary" icon="feedback" onClick={openFeedback}>{t('feedback.open')}</Button>
            </div>
          </fieldset>
        )}

        <div>
          <Button variant="link" size="sm" onClick={() => resetLayout(basePreset(appearanceStore.get()))}>{t('layout.reset')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
