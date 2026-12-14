// Pages that exist as columns on small screens: compose and the main menu.
import { useEffect } from 'preact/hooks';
import { Column } from '../components/Column.jsx';
import { ComposeForm } from './ComposeForm.jsx';
import { NavigationPanel } from './NavigationPanel.jsx';
import { composeVisible } from '../store/compose.js';
import { useRoute } from '../lib/router.js';
import { t } from '../lib/i18n.js';
import './MobileColumns.css';

export function PublishColumn({ frame }) {
  useEffect(() => {
    composeVisible.set((n) => n + 1);
    return () => composeVisible.set((n) => n - 1);
  }, []);
  return (
    <Column {...frame} icon="compose" title={t('compose.title')}>
      <div class="publish-column">
        <ComposeForm autoFocus onPosted={() => frame.onBack?.()} />
      </div>
    </Column>
  );
}

export function StartColumn({ frame }) {
  const path = useRoute();
  return (
    <Column {...frame} icon="menu" title={t('nav.menu')}>
      <NavigationPanel path={path} />
    </Column>
  );
}
