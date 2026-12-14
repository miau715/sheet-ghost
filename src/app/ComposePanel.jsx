// Left side of the single-column desktop layout (and the drawer in advanced mode).
// Always has search and the signed-in account (links to its profile); then either the full
// compose form (panel mode) or a "New post" button that opens the compose dialog (modal mode);
// the server / Mastodon links sit at the bottom.
import { useEffect } from 'preact/hooks';
import { SearchForm } from '../components/SearchForm.jsx';
import { Button } from '../components/Button.jsx';
import { AccountRow } from '../components/AccountRow.jsx';
import { ComposeForm } from './ComposeForm.jsx';
import { LinkFooter } from './LinkFooter.jsx';
import { composeVisible, openComposer } from '../store/compose.js';
import { layoutStore } from '../store/layout.js';
import { sessionStore } from '../store/session.js';
import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import './ComposePanel.css';

/** The always-visible compose form (compose mode "panel"). */
export function InlineCompose() {
  useEffect(() => {
    composeVisible.set((n) => n + 1);
    return () => composeVisible.set((n) => n - 1);
  }, []);
  return <ComposeForm showAccount={false} />;
}

export function ComposePanel({ children }) {
  const mode = useStore(layoutStore, (l) => l.compose);
  const me = useStore(sessionStore, (x) => x.me);
  return (
    <div class="compose-panel">
      <SearchForm />
      <AccountRow account={me} size="sm" flush />
      {mode === 'panel' ? (
        <InlineCompose />
      ) : (
        <Button block icon="compose" onClick={openComposer}>{t('compose.newPost')}</Button>
      )}
      {children}
      <LinkFooter />
    </div>
  );
}
