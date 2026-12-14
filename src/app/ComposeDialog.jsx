// The compose form in a dialog in the middle of the screen (Mastodon 4.4+ style).
import { useEffect } from 'preact/hooks';
import { Dialog, openModal } from '../components/Dialog.jsx';
import { ComposeForm } from './ComposeForm.jsx';
import { composeVisible } from '../store/compose.js';
import { t } from '../lib/i18n.js';
import './ComposeDialog.css';

function ComposeDialog({ onClose }) {
  useEffect(() => {
    composeVisible.set((n) => n + 1);
    return () => composeVisible.set((n) => n - 1);
  }, []);
  // Closing keeps the draft; it is still there the next time the dialog opens.
  return (
    <Dialog title={t('compose.title')} size="wide" onClose={onClose}>
      <div class="compose-dialog">
        <ComposeForm autoFocus onPosted={onClose} />
      </div>
    </Dialog>
  );
}

export function openComposeDialog() {
  openModal((close) => <ComposeDialog onClose={close} />);
}
