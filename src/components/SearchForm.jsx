import { useEffect, useRef, useState } from 'preact/hooks';
import { createStore, useStore } from '../lib/store.js';
import { TextInput } from './Form.jsx';
import { IconButton } from './Button.jsx';
import { navigate } from '../lib/router.js';
import { t } from '../lib/i18n.js';
import { recentSearches, loadRecentSearches, addRecentSearch, removeRecentSearch } from '../store/recentSearches.js';
import './SearchForm.css';

/** How many search boxes the side panels show right now (the search page adds its own if none). */
export const panelSearchForms = createStore(0);

/** Search operators Mastodon understands, offered under the box. */
export const SEARCH_OPTIONS = ['has', 'is', 'language', 'from', 'before', 'during', 'after', 'in'];

/** The query with an operator added at its end ("cats" + has → "cats has:"). */
export function withOption(query, option) {
  const q = query.replace(/\s+$/, '');
  return `${q}${q ? ' ' : ''}${option}:`;
}

/** Where a query leads: a pasted address opens that page, a bare hashtag its timeline. */
export function searchPath(query) {
  if (/^https?:\/\/\S+$/i.test(query)) return `/${query}`;
  if (/^#[\p{L}\p{N}_]+$/u.test(query)) return `/tags/${encodeURIComponent(query.slice(1))}`;
  return `/search?q=${encodeURIComponent(query)}`;
}

/**
 * Search box with Mastodon's menu under it while it has focus: recent searches (each can be
 * removed) and the search operators. Submitting opens the search page with the query.
 *   inPanel:   it is a side-panel block (counted in panelSearchForms)
 *   onQueryChange: called with the text as it is typed
 *   onClose:   shows a close button (the side panel's search mode); also called when focus
 *              leaves the form while the box is empty
 */
export function SearchForm({ initial = '', inPanel = false, autoFocus = false, onClose, onQueryChange }) {
  const [q, setQ] = useState(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const recent = useStore(recentSearches);
  const inputRef = useRef(null);
  useEffect(() => setQ(initial), [initial]);
  useEffect(() => { onQueryChange?.(q); }, [q]);
  // The autofocus attribute only works for the first such field on a page: focus it ourselves,
  // with the cursor after any text kept from before.
  useEffect(() => {
    if (!autoFocus) return;
    const el = inputRef.current?.querySelector('input');
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
  }, []);
  useEffect(() => {
    if (!inPanel) return undefined;
    panelSearchForms.set((n) => n + 1);
    return () => panelSearchForms.set((n) => n - 1);
  }, [inPanel]);
  useEffect(() => { loadRecentSearches(); }, []);

  const run = (query) => {
    const text = query.trim();
    if (!text) return;
    addRecentSearch(text);
    setQ(text);
    setOpen(false);
    navigate(searchPath(text));
  };
  const addOption = (option) => {
    setQ((cur) => withOption(cur, option));
    setActive(-1);
    requestAnimationFrame(() => {
      const el = inputRef.current?.querySelector('input');
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    });
  };
  // Everything in the menu, in order, for the arrow keys.
  const items = [
    ...recent.map((r) => ({ key: `r:${r}`, pick: () => run(r) })),
    ...SEARCH_OPTIONS.map((o) => ({ key: `o:${o}`, pick: () => addOption(o) })),
  ];
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      // -1 is the box itself: moving past either end comes back to it.
      setActive((i) => {
        const next = i + step;
        if (next >= items.length) return -1;
        if (next < -1) return items.length - 1;
        return next;
      });
    } else if (e.key === 'Enter' && open && active >= 0 && items[active]) {
      e.preventDefault();
      items[active].pick();
    } else if (e.key === 'Escape') {
      if (open) setOpen(false);
      else onClose?.();
    }
  };
  // Focus leaving the form (not moving inside it) closes the menu, and, like Mastodon's, the
  // side panel's search mode too while nothing is typed. Switching to another window or tab
  // is not leaving.
  const onFocusOut = (e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setOpen(false);
    setActive(-1);
    if (onClose && !q.trim() && document.hasFocus()) onClose();
  };
  // The close button also empties the box, so the text is not there next time.
  const closeAndClear = () => { setQ(''); onQueryChange?.(''); onClose(); };
  const keepFocus = (e) => e.preventDefault(); // clicking the menu must not blur the box first
  const isActive = (key) => active >= 0 && items[active]?.key === key;

  return (
    <form class={`search-form${open ? ' is-open' : ''}`} role="search" onSubmit={(e) => { e.preventDefault(); run(q); }} onFocusIn={() => setOpen(true)} onFocusOut={onFocusOut}>
      <span class="search-form__field" ref={inputRef}>
        <TextInput
          icon="search"
          type="search"
          value={q}
          onInput={(v) => { setQ(v); setActive(-1); setOpen(true); }}
          onKeyDown={onKeyDown}
          onClick={() => setOpen(true)} // already focused after a search: a click opens the menu again
          placeholder={t('search.placeholder')}
          aria-label={t('search.placeholder')}
          aria-expanded={open}
          aria-controls="search-form-menu"
          autoFocus={autoFocus}
          autoComplete="off"
        />
        {onClose && <IconButton icon="close" size="sm" label={t('search.close')} className="search-form__close" onClick={closeAndClear} />}
      </span>
      {open && (
        <div class="search-form__menu" id="search-form-menu" onMouseDown={keepFocus}>
          {recent.length > 0 && (
            <>
              <p class="search-form__heading">{t('search.recent')}</p>
              <ul class="search-form__list">
                {recent.map((r) => (
                  <li key={r} class={`search-form__item${isActive(`r:${r}`) ? ' is-active' : ''}`}>
                    <button type="button" class="search-form__pick" onClick={() => run(r)}>{r}</button>
                    <IconButton icon="close" size="sm" label={t('search.removeRecent', { query: r })} onClick={() => removeRecentSearch(r)} />
                  </li>
                ))}
              </ul>
            </>
          )}
          <p class="search-form__heading">{t('search.options')}</p>
          <ul class="search-form__list">
            {SEARCH_OPTIONS.map((o) => (
              <li key={o} class={`search-form__item${isActive(`o:${o}`) ? ' is-active' : ''}`}>
                <button type="button" class="search-form__pick" onClick={() => addOption(o)}>
                  <strong>{o}:</strong> {t(`search.option.${o}`)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
