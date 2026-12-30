// The questions asked about a compose draft, and the notice shown, registered with the compose
// store (which does not import components). Each confirm resolves true (the red button),
// false (the other one) or null (closed without choosing).
import { confirmDialog } from '../components/Dialog.jsx';
import { toast } from '../components/Toast.jsx';
import { setComposePrompts } from '../store/compose.js';
import { t } from '../lib/i18n.js';

/** Delete the draft? false: keep it (the dialog then minimises). */
export const confirmDiscardDraft = () => confirmDialog({
  title: t('compose.draft.discardTitle'),
  message: t('compose.draft.discardMessage'),
  confirmLabel: t('compose.draft.discard'),
  cancelLabel: t('compose.draft.keep'),
});

export function installComposePrompts() {
  setComposePrompts({
    replaceDraft: () => confirmDialog({
      title: t('compose.draft.replaceTitle'),
      message: t('compose.draft.replaceMessage'),
      confirmLabel: t('compose.draft.replace'),
    }),
    newPostWithDraft: async () => {
      const discard = await confirmDialog({
        title: t('compose.draft.newPostTitle'),
        message: t('compose.draft.newPostMessage'),
        confirmLabel: t('compose.draft.discard'),
        cancelLabel: t('compose.draft.continue'),
      });
      if (discard === null) return null;
      return discard ? 'discard' : 'keep';
    },
    notice: (kind) => { if (kind === 'oneQuote') toast(t('compose.oneQuote')); },
  });
}
