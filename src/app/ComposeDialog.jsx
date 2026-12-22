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
  // Following a link inside the form (e.g. your own profile) leaves the dialog behind otherwise.
  useEffect(() => {
    window.addEventListener('hashchange', onClose);
    return () => window.removeEventListener('hashchange', onClose);
  }, [onClose]);
  // Closing keeps the draft; it is still there the next time the dialog opens.
  return (
    <Dialog title={t('compose.title')} size="wide" divider={false} contained onClose={onClose}>
      <div class="compose-dialog">
        {/* No "posting as" row: Mastodon 5's dialog does not show one. */}
        <ComposeForm autoFocus showAccount={false} onPosted={onClose} />
      </div>
    </Dialog>
  );
}

export function openComposeDialog() {
  openModal((close) => <ComposeDialog onClose={close} />);
}
