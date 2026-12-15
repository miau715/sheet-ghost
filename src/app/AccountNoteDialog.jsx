// A private note about an account: only the signed-in user sees it.
import { useState } from 'preact/hooks';
import { Button } from '../components/Button.jsx';
import { Dialog } from '../components/Dialog.jsx';
import { Field, Textarea } from '../components/Form.jsx';
import { toast } from '../components/Toast.jsx';
import { t } from '../lib/i18n.js';
import { accountAction } from '../store/actions.js';

export function AccountNoteDialog({ account, note = '', onClose }) {
  const [text, setText] = useState(note);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await accountAction(account.id, 'note', { comment: text });
      onClose();
    } catch (e) {
      toast(e.message || t('error.generic'), 'error');
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={t('account.noteTitle', { name: account.acct })}
      onClose={onClose}
      footer={<Button onClick={save} disabled={busy}>{t('common.save')}</Button>}
    >
      <Field label={t('account.note')} hint={t('account.noteHint')} id="account-note">
        <Textarea id="account-note" value={text} onInput={setText} rows={4} maxLength={2000} autoFocus />
      </Field>
    </Dialog>
  );
}
