import { Icon } from './Icon.jsx';
import { httpUrl } from '../lib/html.js';

import './PreviewCard.css';

/** Link preview card under a post. layout: compact (side thumbnail) | large (image on top). */
export function PreviewCard({ card, large = false }) {
  if (!card || !httpUrl(card.url)) return null;
  let host = '';
  try { host = new URL(card.url).hostname.replace(/^www\./, ''); } catch { /* ignore */ }
  const isLarge = large || ((card.type === 'link' || card.type === 'video') && card.image && card.width > card.height);
  return (
    <a class={`preview-card${isLarge ? ' preview-card--large' : ''}`} href={card.url} target="_blank" rel="noopener noreferrer nofollow">
      <span class="preview-card__thumb">
        {card.image ? <img class="preview-card__image" src={card.image} alt={card.image_description || ''} loading="lazy" /> : <Icon name="link" className="icon--lg" />}
      </span>
      <span class="preview-card__text">
        <span class="preview-card__host">{card.provider_name || host}</span>
        <strong class="preview-card__title" title={card.title}>{card.title || card.url}</strong>
        {card.description && <span class="preview-card__description line-clamp">{card.description}</span>}
      </span>
    </a>
  );
}
