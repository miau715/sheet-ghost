// Muting an account, like Mastodon: for how long, and whether its notifications are hidden too.
import { useState } from 'preact/hooks';
import { Button } from '../components/Button.jsx';
import { Dialog, openModal } from '../components/Dialog.jsx';
import { Field, Select, Toggle } from '../components/Form.jsx';
import { toast } from '../components/Toast.jsx';
import { t } from '../lib/i18n.js';
import { accountAction } from '../store/actions.js';
import './dialogs.css';

/** Seconds; 0 is until unmuted. */
const DURATIONS = [0, 300, 1800, 3600, 21600, 86400, 259200, 604800];

function durationLabel(sec) {
  if (!sec) return t('mute.forever');
  if (sec < 3600) return t('poll.minutes', { n: sec / 60 });
  if (sec < 86400) return t('poll.hours', { n: sec / 3600 });
  return t('poll.days', { n: sec / 86400 });
}

function MuteDialog({ account, onClose }) {
  const [duration, setDuration] = useState(0);
  const [notifications, setNotifications] = useState(true);
  const [busy, setBusy] = useState(false);
  const mute = async () => {
    setBusy(true);
    try {
      await accountAction(account.id, 'mute', { duration, notifications });
      toast(t('status.done'));
      onClose();
    } catch (e) {
      toast(e.message || t('error.generic'), 'error');
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={t('account.muteTitle', { name: account.acct })}
      onClose={onClose}
      footer={(
        <>
          <Button variant="link" onClick={onClose}>{t('dialog.cancel')}</Button>
          <Button variant="danger" onClick={mute} disabled={busy}>{t('account.muteTitle', { name: '' }).trim()}</Button>
        </>
      )}
    >
      <div class="dialog-form">
        <p class="dialog__message">{t('account.muteConfirm', { name: account.acct })}</p>
        <Field label={t('mute.duration')} id="mute-duration">
          <Select
            id="mute-duration"
            value={String(duration)}
            onChange={(v) => setDuration(Number(v))}
            options={DURATIONS.map((d) => ({ value: String(d), label: durationLabel(d) }))}
          />
        </Field>
        <Toggle checked={notifications} onChange={setNotifications} label={t('mute.hideNotifications')} />
      </div>
    </Dialog>
  );
}

export function openMuteDialog(account) {
  openModal((close) => <MuteDialog account={account} onClose={close} />);
}
