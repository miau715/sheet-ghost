// Links at the bottom of the left panel: the server's own pages, then Mastodon's, with the
// server's version, then Sheet Ghost's source and feedback form, with its version. Server pages open on the server itself.
// layout: inline (Mastodon 4: "label: a · b · c") | stacked (Mastodon 5: label above the links)
import { Fragment } from 'preact';
import { useStore } from '../lib/store.js';
import { sessionStore } from '../store/session.js';
import { t } from '../lib/i18n.js';
import { feedbackEnabled } from '../store/feedback.js';
import { openFeedback } from './FeedbackDialog.jsx';
import { httpUrl } from '../lib/html.js';
import { APP_VERSION, SOURCE_URL } from '../lib/project.js';
import './LinkFooter.css';

const MASTODON_SOURCE = 'https://github.com/mastodon/mastodon';

/** links: [href, text] opens a page; [onClick, text] (a function) runs it. */
function Links({ label, links, version, stacked }) {
  const anchors = links.map(([target, text]) => (typeof target === 'function'
    ? <button key={text} type="button" class="link-footer__link link-footer__button" onClick={target}>{text}</button>
    : <a key={target} class="link-footer__link" href={target} target="_blank" rel="noopener noreferrer">{text}</a>));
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
          [httpUrl(instance?.source_url) || MASTODON_SOURCE, t('footer.source')],
        ]}
        version={instance?.version}
      />
      <Links
        stacked={stacked}
        label="Sheet Ghost"
        links={[
          [SOURCE_URL, t('footer.source')],
          feedbackEnabled() && [openFeedback, t('feedback.open')],
        ].filter(Boolean)}
        version={APP_VERSION}
      />
    </footer>
  );
}
