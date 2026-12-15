import { t } from '../lib/i18n.js';
import { shortNumber } from '../lib/format.js';
import './HashtagRow.css';

function sparkline(history) {
  const values = [...(history || [])].reverse().map((h) => Number(h.uses) || 0);
  if (values.length < 2) return '';
  const max = Math.max(1, ...values);
  return values.map((v, i) => `${(i / (values.length - 1)) * 100},${30 - (v / max) * 28}`).join(' ');
}

/**
 * Hashtag with recent usage and a sparkline (trends, search results).
 * usage: text in place of the recent usage, for tags without history (a profile's featured tags).
 */
export function HashtagRow({ tag, usage }) {
  const recent = (tag.history || []).slice(0, 2);
  const people = recent.reduce((s, h) => s + (Number(h.accounts) || 0), 0);
  const points = sparkline(tag.history);
  return (
    <a class="row-link hashtag-row" href={`#/tags/${encodeURIComponent(tag.name)}`}>
      <span class="hashtag-row__text">
        <span class="hashtag-row__name">#{tag.name}</span>
        <span class="hashtag-row__usage">{usage ?? t('hashtag.people', { count: shortNumber(people) })}</span>
      </span>
      {points && (
        <svg class="hashtag-row__sparkline" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={points} fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" />
        </svg>
      )}
    </a>
  );
}
