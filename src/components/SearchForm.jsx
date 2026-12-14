import { useEffect, useState } from 'preact/hooks';
import { TextInput } from './Form.jsx';
import { navigate } from '../lib/router.js';
import { t } from '../lib/i18n.js';
import './SearchForm.css';

/** Search box: submitting opens the search column with the query. */
export function SearchForm({ initial = '' }) {
  const [q, setQ] = useState(initial);
  useEffect(() => setQ(initial), [initial]);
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
      <TextInput icon="search" type="search" value={q} onInput={setQ} placeholder={t('search.placeholder')} aria-label={t('search.placeholder')} />
    </form>
  );
}
