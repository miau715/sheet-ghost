// "Desktop notifications" part of the notifications column's settings: turn browser pop-ups
// on or off (asking the browser for permission), and choose which kinds pop up.
import { useState } from 'preact/hooks';
import { Toggle } from '../components/Form.jsx';
import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import { desktopNotifications, desktopPermission, setDesktopEnabled, setDesktopType, DESKTOP_TYPES } from '../store/desktopNotifications.js';
import './DesktopNotificationSettings.css';

export function DesktopNotificationSettings() {
  const settings = useStore(desktopNotifications);
  const [permission, setPermission] = useState(desktopPermission);
  const toggle = async (on) => setPermission(await setDesktopEnabled(on));
  const on = settings.enabled && permission === 'granted';
  return (
    <div class="desktop-notification-settings">
      <h3 class="desktop-notification-settings__title">{t('desktopNotifications.title')}</h3>
      {permission === 'unsupported' ? (
        <p class="desktop-notification-settings__note">{t('desktopNotifications.unsupported')}</p>
      ) : (
        <>
          <Toggle checked={on} onChange={toggle} label={t('desktopNotifications.enable')} />
          {permission === 'denied' && <p class="desktop-notification-settings__note">{t('desktopNotifications.denied')}</p>}
          {on && (
            <div class="desktop-notification-settings__types">
              {DESKTOP_TYPES.map((type) => (
                <Toggle key={type} checked={settings.types[type]} onChange={(v) => setDesktopType(type, v)} label={t(`desktopNotifications.type.${type}`)} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
