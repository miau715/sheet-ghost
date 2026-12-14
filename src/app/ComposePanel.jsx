// The always-visible compose form (compose mode "panel"), as a side panel block.
import { useEffect } from 'preact/hooks';
import { ComposeForm } from './ComposeForm.jsx';
import { composeVisible } from '../store/compose.js';

export function InlineCompose() {
  useEffect(() => {
    composeVisible.set((n) => n + 1);
    return () => composeVisible.set((n) => n - 1);
  }, []);
  return <ComposeForm showAccount={false} />;
}
