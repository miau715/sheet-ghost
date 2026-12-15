// Page for someone reading a server without signing in: one column under a note that says so.
import { Button } from '../components/Button.jsx';
import { Icon } from '../components/Icon.jsx';
import { showSignIn } from '../store/session.js';
import { t } from '../lib/i18n.js';
import './GuestLayout.css';

export function GuestLayout({ server, children }) {
  return (
    <div class="guest-layout">
      <main class="guest-layout__main">
        <div class="guest-layout__banner" role="note">
          <Icon name="info" className="guest-layout__icon" />
          <p class="guest-layout__text">{t('guest.banner', { server })}</p>
          <Button size="sm" onClick={showSignIn}>{t('guest.signIn')}</Button>
        </div>
        {children}
      </main>
    </div>
  );
}
