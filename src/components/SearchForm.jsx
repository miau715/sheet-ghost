import { useEffect, useState } from 'preact/hooks';
import { createStore } from '../lib/store.js';
import { TextInput } from './Form.jsx';
import { navigate } from '../lib/router.js';
import { t } from '../lib/i18n.js';
import './SearchForm.css';

/** How many search boxes the side panels show right now (the search page adds its own if none). */
export const panelSearchForms = createStore(0);

/**
 * Search box: submitting opens the search column with the query.
 * inPanel: it is a side-panel block (counted in panelSearchForms).
 */
export function SearchForm({ initial = '', inPanel = false, autoFocus = false }) {
  const [q, setQ] = useState(initial);
  useEffect(() => setQ(initial), [initial]);
  useEffect(() => {
    if (!inPanel) return undefined;
    panelSearchForms.set((n) => n + 1);
    return () => panelSearchForms.set((n) => n - 1);
  }, [inPanel]);
  const submit = (e) => {
    e.preventDefault();
    const query = q.trim();
    if (!query) return;
    // A bare hashtag goes straight to the hashtag timeline, like Mastodon.
    if (/^#[\p{L}\p{N}_]+$/u.test(query)) navigate(`/tags/${encodeURIComponent(query.slice(1))}`);
    else navigate(`/search?q=${encodeURIComponent(query)}`);
  };
  return (
    <form class="search-form" role="search" onSubmit={submit}>
      <TextInput icon="search" type="search" value={q} onInput={setQ} placeholder={t('search.placeholder')} aria-label={t('search.placeholder')} autoFocus={autoFocus} />
    </form>
  );
}
