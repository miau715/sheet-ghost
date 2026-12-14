// Report an account (optionally a specific post) to the server's moderators.
import { useState } from 'preact/hooks';
import { Dialog } from '../components/Dialog.jsx';
import { Button } from '../components/Button.jsx';
import { Check, Field, Textarea } from '../components/Form.jsx';
import { toast } from '../components/Toast.jsx';
import { api, sessionStore } from '../store/session.js';
import { t } from '../lib/i18n.js';
import './dialogs.css';

const CATEGORIES = ['spam', 'legal', 'violation', 'other'];

export function ReportDialog({ account, status, onClose }) {
  const rules = sessionStore.get().instance?.rules || [];
  const [category, setCategory] = useState('spam');
  const [ruleIds, setRuleIds] = useState([]);
  const [comment, setComment] = useState('');
  const [forward, setForward] = useState(false);
  const [busy, setBusy] = useState(false);
  const remote = account.acct.includes('@');

  const submit = async () => {
    setBusy(true);
    try {
      await api().post('/api/v1/reports', {
        account_id: account.id,
        status_ids: status ? [status.id] : [],
        comment,
        forward: remote && forward,
        category,
        rule_ids: category === 'violation' ? ruleIds : undefined,
      });
      toast(t('report.sent'));
      onClose();
    } catch (e) {
      toast(e.message, 'error');
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={t('report.title', { name: account.acct })}
      onClose={onClose}
      footer={
        <>
          <Button variant="link" onClick={onClose}>{t('dialog.cancel')}</Button>
          <Button variant="danger" onClick={submit} disabled={busy || (category === 'violation' && !ruleIds.length)}>{t('report.submit')}</Button>
        </>
      }
    >
      <div class="dialog-form">
        <fieldset class="dialog-form__group">
          <legend class="dialog-form__legend">{t('report.category')}</legend>
          {CATEGORIES.filter((c) => c !== 'violation' || rules.length).map((c) => (
            <Check key={c} type="radio" name="report-category" checked={category === c} onChange={() => setCategory(c)} label={t(`report.category.${c}`)} hint={t(`report.category.${c}.hint`)} />
          ))}
        </fieldset>
        {category === 'violation' && (
          <fieldset class="dialog-form__group">
            <legend class="dialog-form__legend">{t('report.rules')}</legend>
            {rules.map((r) => (
              <Check
                key={r.id}
                checked={ruleIds.includes(r.id)}
                onChange={(on) => setRuleIds((ids) => (on ? [...ids, r.id] : ids.filter((x) => x !== r.id)))}
                label={r.text}
              />
            ))}
          </fieldset>
        )}
        <Field label={t('report.comment')} id="report-comment">
          <Textarea id="report-comment" value={comment} onInput={setComment} maxLength={1000} />
        </Field>
        {remote && (
          <Check checked={forward} onChange={setForward} label={t('report.forward', { domain: account.acct.split('@')[1] })} />
        )}
      </div>
    </Dialog>
  );
}
