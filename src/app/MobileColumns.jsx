// Pages that exist as columns on small screens: compose and the main menu (always the
// Mastodon 4 list of links, whatever the side panels hold, so every page stays reachable).
import { useEffect } from 'preact/hooks';
import { Column } from '../components/Column.jsx';
import { ComposeForm } from './ComposeForm.jsx';
import { SidePanel } from './SidePanel.jsx';
import { MOBILE_MENU } from '../store/layout.js';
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
      <SidePanel blocks={MOBILE_MENU} path={path} />
    </Column>
  );
}
