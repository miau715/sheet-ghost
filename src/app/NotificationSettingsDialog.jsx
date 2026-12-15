// Notification settings, like Mastodon's: the server's filtering policy (who notifications are
// accepted from), then this browser's options: highlight unread, the quick filter tabs, and
// for each kind of notification desktop pop-ups, showing in the column, sound (and grouping
// for follows).
import { useEffect, useState } from 'preact/hooks';
import { Button } from '../components/Button.jsx';
import { Dialog } from '../components/Dialog.jsx';
import { Select, Toggle } from '../components/Form.jsx';
import { toast } from '../components/Toast.jsx';
import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import { canModerate } from '../lib/permissions.js';
import { api, sessionStore, serverAtLeast } from '../store/session.js';
import {
  notificationSettings, setNotificationSetting, setNotificationTypeSetting, NOTIFICATION_TYPES, ADMIN_TYPES,
} from '../store/notificationSettings.js';
import { desktopNotifications, desktopPermission, desktopTypeOn, setDesktopTypeOn } from '../store/desktopNotifications.js';
import './NotificationSettingsDialog.css';

/** Policy fields, in the order Mastodon lists them; only those the server sends are shown. */
const POLICY_FIELDS = ['for_not_following', 'for_not_followers', 'for_new_accounts', 'for_private_mentions', 'for_limited_accounts', 'for_bots'];
const POLICY_VALUES = ['accept', 'filter', 'drop'];

function PolicySection() {
  const [policy, setPolicy] = useState(null);
  useEffect(() => {
    api().get('/api/v2/notifications/policy').then(setPolicy).catch(() => {});
  }, []);
  if (!policy) return null;
  const change = (field, value) => {
    const before = policy;
    setPolicy({ ...policy, [field]: value });
    api().patch('/api/v2/notifications/policy', { [field]: value })
      .then(setPolicy)
      .catch((e) => { setPolicy(before); toast(e.message || t('error.generic'), 'error'); });
  };
  const fields = POLICY_FIELDS.filter((f) => typeof policy[f] === 'string');
  return (
    <section class="notification-settings__section">
      <h3 class="notification-settings__heading">{t('notificationSettings.policy')}</h3>
      {fields.map((f) => (
        <div key={f} class="notification-settings__policy">
          <div class="notification-settings__policy-text">
            <span class="notification-settings__policy-label">{t(`notificationSettings.${f}`)}</span>
            <span class="notification-settings__hint">{t(`notificationSettings.${f}.hint`)}</span>
          </div>
          <Select
            value={policy[f]}
            onChange={(v) => change(f, v)}
            aria-label={t(`notificationSettings.${f}`)}
            options={POLICY_VALUES.map((v) => ({ value: v, label: t(`notificationSettings.policy.${v}`) }))}
          />
        </div>
      ))}
    </section>
  );
}

function TypeSection({ type, settings, desktop, permission, onDesktop }) {
  return (
    <section class="notification-settings__section">
      <h3 class="notification-settings__heading">{t(`notificationSettings.type.${type}`)}</h3>
      <Toggle
        checked={desktopTypeOn(type, desktop)}
        disabled={permission === 'unsupported' || permission === 'denied'}
        onChange={(v) => onDesktop(type, v)}
        label={t('notificationSettings.desktop')}
      />
      <Toggle checked={settings.column[type]} onChange={(v) => setNotificationTypeSetting('column', type, v)} label={t('notificationSettings.column')} />
      <Toggle checked={settings.sound[type]} onChange={(v) => setNotificationTypeSetting('sound', type, v)} label={t('notificationSettings.sound')} />
      {type === 'follow' && (
        <Toggle checked={settings.groupFollows} onChange={(v) => setNotificationSetting('groupFollows', v)} label={t('notificationSettings.group')} />
      )}
    </section>
  );
}

export function NotificationSettingsDialog({ onClose }) {
  const settings = useStore(notificationSettings);
  const desktop = useStore(desktopNotifications);
  const me = useStore(sessionStore, (s) => s.me);
  const [permission, setPermission] = useState(desktopPermission);
  const onDesktop = async (type, on) => setPermission(await setDesktopTypeOn(type, on));
  const types = canModerate(me) ? [...NOTIFICATION_TYPES, ...ADMIN_TYPES] : NOTIFICATION_TYPES;
  return (
    <Dialog
      title={t('notificationSettings.title')}
      onClose={onClose}
      footer={<Button onClick={onClose}>{t('notificationSettings.done')}</Button>}
    >
      <div class="notification-settings">
        {/* The filtering policy came with Mastodon 4.3. */}
        {serverAtLeast('4.3') && <PolicySection />}
        <section class="notification-settings__section">
          <h3 class="notification-settings__heading">{t('notificationSettings.unread')}</h3>
          <Toggle checked={settings.highlightUnread} onChange={(v) => setNotificationSetting('highlightUnread', v)} label={t('notificationSettings.highlightUnread')} />
        </section>
        <section class="notification-settings__section">
          <h3 class="notification-settings__heading">{t('notificationSettings.quickFilter')}</h3>
          <Toggle checked={settings.allCategories} onChange={(v) => setNotificationSetting('allCategories', v)} label={t('notificationSettings.allCategories')} />
        </section>
        {permission === 'denied' && <p class="notification-settings__hint">{t('desktopNotifications.denied')}</p>}
        {permission === 'unsupported' && <p class="notification-settings__hint">{t('desktopNotifications.unsupported')}</p>}
        {types.map((type) => (
          <TypeSection key={type} type={type} settings={settings} desktop={desktop} permission={permission} onDesktop={onDesktop} />
        ))}
      </div>
    </Dialog>
  );
}
