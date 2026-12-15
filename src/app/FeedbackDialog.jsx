// Bug report / wish form. Sent through the feedback Worker (see src/store/feedback.js); a
// Turnstile check keeps bots out. Debug information is optional and shown before sending.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Dialog, openModal } from '../components/Dialog.jsx';
import { Button } from '../components/Button.jsx';
import { Check, Field, Textarea, TextInput } from '../components/Form.jsx';
import { toast } from '../components/Toast.jsx';
import { t, locale } from '../lib/i18n.js';
import { loadTurnstile } from '../lib/turnstile.js';
import { resolveTone, appearanceStore } from '../store/appearance.js';
import {
  CONTACT_MAX, SUBJECT_MAX, debugInfo, isEmail, FEEDBACK_TYPES, FeedbackError, MESSAGE_MAX, sendFeedback, TURNSTILE_SITE_KEY,
} from '../store/feedback.js';
import './FeedbackDialog.css';

/** Turnstile widget; calls onToken with a token, or null when it expires or fails. */
function Verification({ onToken, resetKey }) {
  const box = useRef(null);
  const [state, setState] = useState('loading'); // loading | ready | failed
  useEffect(() => {
    let widget = null;
    let live = true;
    onToken(null);
    loadTurnstile().then((ts) => {
      if (!live || !box.current) return;
      widget = ts.render(box.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: resolveTone(appearanceStore.get().scheme),
        language: locale,
        callback: (token) => { setState('ready'); onToken(token); },
        'expired-callback': () => onToken(null),
        'error-callback': () => { setState('failed'); onToken(null); },
      });
    }, () => live && setState('failed'));
    return () => { live = false; if (widget !== null) window.turnstile?.remove(widget); };
  }, [resetKey]);
  return (
    <div class="feedback-dialog__verify">
      <div ref={box} />
      {state === 'loading' && <p class="dialog-form__hint">{t('feedback.verifying')}</p>}
      {state === 'failed' && <p class="dialog-form__hint" role="alert">{t('feedback.verifyFailed')}</p>}
    </div>
  );
}

function FeedbackDialog({ onClose }) {
  const [type, setType] = useState('bug');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [contactLeft, setContactLeft] = useState(false); // judged only after leaving the field
  const [withDebug, setWithDebug] = useState(true);
  const [token, setToken] = useState(null);
  const [resetKey, setResetKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const debug = useRef(debugInfo()).current;

  const contactOk = !contact.trim() || isEmail(contact.trim());
  const canSend = subject.trim() && message.trim() && contactOk && token && !busy;
  const send = async () => {
    if (!canSend) return;
    setBusy(true);
    try {
      await sendFeedback({ type, subject: subject.trim(), message: message.trim(), contact: contact.trim(), debug: withDebug ? debug : null, token });
      toast(t('feedback.sent'));
      onClose();
    } catch (e) {
      toast(t(e instanceof FeedbackError && e.message === 'verify' ? 'feedback.verifyFailed' : 'feedback.failed'), 'error');
      setResetKey((k) => k + 1); // a token works once: get a new one
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={t('feedback.title')}
      onClose={onClose}
      footer={
        <>
          <Button variant="link" onClick={onClose}>{t('dialog.cancel')}</Button>
          <Button onClick={send} disabled={!canSend}>{busy ? t('feedback.sending') : t('feedback.send')}</Button>
        </>
      }
    >
      <div class="dialog-form">
        <fieldset class="dialog-form__group">
          <legend class="dialog-form__legend">{t('feedback.type')}</legend>
          <div class="feedback-dialog__types">
            {FEEDBACK_TYPES.map((v) => (
              <Check key={v} type="radio" name="feedback-type" checked={type === v} onChange={() => setType(v)} label={t(`feedback.type.${v}`)} />
            ))}
          </div>
        </fieldset>
        <Field id="feedback-subject" label={t('feedback.subject')}>
          <TextInput id="feedback-subject" value={subject} onInput={setSubject} maxLength={SUBJECT_MAX} required />
        </Field>
        <Field id="feedback-message" label={t('feedback.message')} hint={t(`feedback.messageHint.${type}`)}>
          <Textarea id="feedback-message" value={message} onInput={setMessage} maxLength={MESSAGE_MAX} rows={6} required />
        </Field>
        <Field
          id="feedback-contact"
          label={t('feedback.contact')}
          hint={t('feedback.contactHint')}
          error={contactLeft && !contactOk ? t('feedback.contactInvalid') : null}
        >
          <TextInput
            id="feedback-contact"
            type="email"
            value={contact}
            onInput={setContact}
            onBlur={() => setContactLeft(true)}
            maxLength={CONTACT_MAX}
            autocomplete="email"
            aria-invalid={contactLeft && !contactOk}
          />
        </Field>
        <div class="feedback-dialog__debug">
          <Check checked={withDebug} onChange={setWithDebug} label={t('feedback.debug')} hint={t('feedback.debugHint')} />
          {withDebug && (
            <details class="feedback-dialog__details">
              <summary>{t('feedback.debugShow')}</summary>
              <pre class="feedback-dialog__pre">{JSON.stringify(debug, null, 2)}</pre>
            </details>
          )}
        </div>
        <Verification onToken={setToken} resetKey={resetKey} />
        <p class="dialog-form__hint">{t('feedback.privacy')}</p>
      </div>
    </Dialog>
  );
}

export const openFeedback = () => openModal((close) => <FeedbackDialog onClose={close} />);
