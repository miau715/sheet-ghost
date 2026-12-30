// The compose form in a dialog in the middle of the screen (Mastodon 4.4+ style).
import { useEffect } from 'preact/hooks';
import { Dialog, openModal } from '../components/Dialog.jsx';
import { ComposeForm } from './ComposeForm.jsx';
import { composeVisible, hasDraft, resetCompose } from '../store/compose.js';
import { confirmDiscardDraft } from './compose-prompts.js';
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
  // Minimising (the button, Esc, a click outside, following a link) keeps the draft, at the
  // corner of the screen (ComposeDock). The close button asks whether to delete it.
  const close = async () => {
    if (!hasDraft()) { onClose(); return; }
    const discard = await confirmDiscardDraft();
    if (discard === null) return;
    if (discard) resetCompose();
    onClose();
  };
  return (
    <Dialog title={t('compose.title')} size="wide" divider={false} contained onClose={close} onDismiss={onClose} onMinimize={onClose}>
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
