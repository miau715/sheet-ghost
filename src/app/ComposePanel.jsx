// Left side of the single-column desktop layout (and first column in advanced mode): search + compose.
import { useEffect } from 'preact/hooks';
import { SearchForm } from '../components/SearchForm.jsx';
import { ComposeForm } from './ComposeForm.jsx';
import { composeVisible } from '../store/compose.js';
import './ComposePanel.css';

export function ComposePanel({ children }) {
  useEffect(() => {
    composeVisible.set((n) => n + 1);
    return () => composeVisible.set((n) => n - 1);
  }, []);
  return (
    <div class="compose-panel">
      <SearchForm />
      <ComposeForm />
      {children}
    </div>
  );
}
