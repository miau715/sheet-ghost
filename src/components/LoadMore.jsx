import { useEffect, useRef } from 'preact/hooks';
import { t } from '../lib/i18n.js';
import './LoadMore.css';

/** Spinner shown while loading. */
export function Loading({ label }) {
  return (
    <div class="loading" role="status">
      <span class="loading__spinner" aria-hidden="true" />
      <span class="visually-hidden">{label || t('common.loading')}</span>
    </div>
  );
}

/**
 * "Load more" row at the end (or start) of a list.
 * Loads automatically when scrolled into view if `auto` is set.
 * variant: more (bottom of list) | gap (between items) | pending ("N new posts" at the top)
 */
export function LoadMore({ onClick, loading, label, auto = false, variant = 'more' }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!auto || !ref.current || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !loading) onClick();
    }, { rootMargin: '400px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [auto, loading, onClick]);
  if (loading) return <Loading />;
  return (
    <button ref={ref} type="button" class={`load-more load-more--${variant}`} onClick={onClick}>
      {label || t('common.loadMore')}
    </button>
  );
}
