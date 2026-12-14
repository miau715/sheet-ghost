// Left side of the single-column desktop layout (and the drawer in advanced mode).
// Always has search; then either the full compose form (panel mode) or a "New post" button
// that opens the compose dialog (modal mode).
import { useEffect } from 'preact/hooks';
import { SearchForm } from '../components/SearchForm.jsx';
import { Button } from '../components/Button.jsx';
import { ComposeForm } from './ComposeForm.jsx';
import { composeVisible, openComposer } from '../store/compose.js';
import { layoutStore } from '../store/layout.js';
import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import './ComposePanel.css';

function InlineCompose() {
  useEffect(() => {
    composeVisible.set((n) => n + 1);
    return () => composeVisible.set((n) => n - 1);
  }, []);
  return <ComposeForm />;
}

export function ComposePanel({ children }) {
  const mode = useStore(layoutStore, (l) => l.compose);
  return (
    <div class="compose-panel">
      <SearchForm />
      {mode === 'panel' ? (
        <InlineCompose />
      ) : (
        <Button block icon="compose" onClick={openComposer}>{t('compose.newPost')}</Button>
      )}
      {children}
    </div>
  );
}
