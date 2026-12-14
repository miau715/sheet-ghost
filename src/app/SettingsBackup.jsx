// "Import and export" section of the layout dialog: save this browser's settings to a file,
// or load them from one.
import { useRef } from 'preact/hooks';
import { Button } from '../components/Button.jsx';
import { confirmDialog } from '../components/Dialog.jsx';
import { toast } from '../components/Toast.jsx';
import { t } from '../lib/i18n.js';
import { applySettings, backupFileName, BackupError, collectSettings, parseSettings } from '../store/settingsBackup.js';

function exportSettings() {
  const blob = new Blob([JSON.stringify(collectSettings(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = backupFileName();
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

async function importFile(file) {
  let parts;
  try {
    parts = parseSettings(await file.text());
  } catch (e) {
    toast(t(`backup.error.${e instanceof BackupError ? e.message : 'notJson'}`), 'error');
    return;
  }
  const ok = await confirmDialog({ title: t('backup.import'), message: t('backup.importConfirm'), confirmLabel: t('backup.importAction'), danger: false });
  if (!ok) return;
  applySettings(parts);
  toast(t('backup.imported'));
}

export function SettingsBackup() {
  const input = useRef(null);
  const onChange = (e) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = ''; // the same file can be chosen again
    if (file) importFile(file);
  };
  return (
    <fieldset class="dialog-form__group">
      <legend class="dialog-form__legend">{t('backup.title')}</legend>
      <p class="dialog-form__hint">{t('backup.hint')}</p>
      <div class="layout-dialog__add">
        <Button size="sm" variant="secondary" icon="download" onClick={exportSettings}>{t('backup.export')}</Button>
        <Button size="sm" variant="secondary" icon="upload" onClick={() => input.current?.click()}>{t('backup.import')}</Button>
        <input ref={input} type="file" accept="application/json,.json" class="visually-hidden" tabIndex={-1} aria-hidden="true" onChange={onChange} />
      </div>
    </fieldset>
  );
}
