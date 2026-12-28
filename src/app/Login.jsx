// Sign in: the user types their server, then authorises this app there (OAuth + PKCE).
import { useState } from 'preact/hooks';
import { Button } from '../components/Button.jsx';
import { Field, TextInput } from '../components/Form.jsx';
import { beginLogin } from '../api/auth.js';
import { t } from '../lib/i18n.js';
import { SOURCE_URL } from '../lib/project.js';
import { analyticsEnabled } from '../lib/analytics.js';
import { AppearanceSelect } from './AppearanceSettings.jsx';
import './Login.css';

const FEATURES = ['layout', 'appearance', 'backup', 'languages'];

export function Login({ error }) {
  const [server, setServer] = useState(() => localStorage.getItem('sg.lastServer') || '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(error || '');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      localStorage.setItem('sg.lastServer', server.trim());
      await beginLogin(server);
    } catch (err) {
      setMessage(err.message === 'invalid-server' ? t('login.invalidServer') : t('login.failed', { error: err.message }));
      setBusy(false);
    }
  };

  return (
    <main class="login">
      <form class="login__card" onSubmit={submit}>
        <div class="login__header">
          <h1 class="login__title">
            {/* public/icon.svg; the relative path keeps working from any sub-path */}
            <img class="login__logo" src="./icon.svg" alt="" />
            Sheet Ghost
          </h1>
          {/* In case the language picked from the browser is not one the user reads */}
          <AppearanceSelect option="language" hideLabel />
        </div>
        <div class="login__about">
          <p class="login__tagline">{t('login.tagline')}</p>
          {analyticsEnabled() && <p class="login__tagline">{t('login.analytics')}</p>}
          <ul class="login__features">
            {FEATURES.map((f) => <li key={f}>{t(`login.feature.${f}`)}</li>)}
          </ul>
          <p class="login__source">
            {t('login.source')}
            <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">{t('login.sourceLink')}</a>
          </p>
        </div>
        <p class="login__lead">{t('login.lead')}</p>
        <Field label={t('login.server')} hint={t('login.serverHint')} id="login-server">
          <TextInput
            id="login-server"
            value={server}
            onInput={setServer}
            placeholder="mastodon.social"
            autocomplete="url"
            autocapitalize="off"
            spellcheck={false}
            required
          />
        </Field>
        {message && <p class="login__error" role="alert">{message}</p>}
        <Button type="submit" block disabled={busy || !server.trim()}>{busy ? t('login.redirecting') : t('login.submit')}</Button>
        <p class="login__note">{t('login.note')}</p>
      </form>
    </main>
  );
}
