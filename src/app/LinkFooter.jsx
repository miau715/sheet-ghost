// Links at the bottom of the left panel, like Mastodon 4: the server's own pages, then
// Mastodon's, with the server's version. Server pages open on the server itself.
import { useStore } from '../lib/store.js';
import { sessionStore } from '../store/session.js';
import { t } from '../lib/i18n.js';
import './LinkFooter.css';

const MASTODON_SOURCE = 'https://github.com/mastodon/mastodon';

function Links({ label, links, extra }) {
  return (
    <p class="link-footer__line">
      <strong class="link-footer__label">{label}:</strong>{' '}
      {links.map(([href, text], i) => (
        <>
          {i > 0 && ' · '}
          <a class="link-footer__link" href={href} target="_blank" rel="noopener noreferrer">{text}</a>
        </>
      ))}
      {extra && <> · {extra}</>}
    </p>
  );
}

export function LinkFooter() {
  const origin = useStore(sessionStore, (s) => s.client?.origin);
  const instance = useStore(sessionStore, (s) => s.instance);
  if (!origin) return null;
  const domain = instance?.domain || instance?.uri || new URL(origin).host;
  return (
    <footer class="link-footer">
      <Links
        label={domain}
        links={[
          [`${origin}/about`, t('footer.about')],
          [`${origin}/directory`, t('footer.directory')],
          [`${origin}/privacy-policy`, t('footer.privacy')],
        ]}
      />
      <Links
        label="Mastodon"
        links={[
          ['https://joinmastodon.org/', t('footer.about')],
          ['https://joinmastodon.org/apps', t('footer.getApps')],
          [instance?.source_url || MASTODON_SOURCE, t('footer.source')],
        ]}
        extra={instance?.version && <span>v{instance.version}</span>}
      />
    </footer>
  );
}
