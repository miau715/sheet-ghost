// Links at the bottom of the left panel: the server's own pages, then Mastodon's, with the
// server's version. Server pages open on the server itself.
// layout: inline (Mastodon 4: "label: a · b · c") | stacked (Mastodon 5: label above the links)
import { Fragment } from 'preact';
import { useStore } from '../lib/store.js';
import { sessionStore } from '../store/session.js';
import { t } from '../lib/i18n.js';
import './LinkFooter.css';

const MASTODON_SOURCE = 'https://github.com/mastodon/mastodon';

function Links({ label, links, version, stacked }) {
  const anchors = links.map(([href, text]) => (
    <a key={href} class="link-footer__link" href={href} target="_blank" rel="noopener noreferrer">{text}</a>
  ));
  if (stacked) {
    return (
      <div class="link-footer__group">
        <strong class="link-footer__label">{label}{version && ` v${version}`}</strong>
        <p class="link-footer__line link-footer__line--spaced">{anchors}</p>
      </div>
    );
  }
  return (
    <p class="link-footer__line">
      <strong class="link-footer__label">{label}:</strong>{' '}
      {anchors.map((a, i) => <Fragment key={i}>{i > 0 && ' · '}{a}</Fragment>)}
      {version && <> · <span>v{version}</span></>}
    </p>
  );
}

export function LinkFooter({ layout = 'inline' }) {
  const stacked = layout === 'stacked';
  const origin = useStore(sessionStore, (s) => s.client?.origin);
  const instance = useStore(sessionStore, (s) => s.instance);
  if (!origin) return null;
  const domain = instance?.domain || instance?.uri || new URL(origin).host;
  return (
    <footer class={`link-footer link-footer--${layout}`}>
      <Links
        stacked={stacked}
        label={domain}
        links={[
          [`${origin}/about`, t('footer.about')],
          [`${origin}/directory`, t('footer.directory')],
          [`${origin}/privacy-policy`, t('footer.privacy')],
        ]}
      />
      <Links
        stacked={stacked}
        label="Mastodon"
        links={[
          ['https://joinmastodon.org/', t('footer.about')],
          ['https://joinmastodon.org/apps', t('footer.getApps')],
          [instance?.source_url || MASTODON_SOURCE, t('footer.source')],
        ]}
        version={instance?.version}
      />
    </footer>
  );
}
