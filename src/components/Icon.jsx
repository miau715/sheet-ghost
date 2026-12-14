// Material Symbols (Apache-2.0) icons, inlined as SVG.
import { ICONS } from './icons.js';
import './Icon.css';

const inner = (svg) => (svg || '').replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

/** <Icon name="star" filled /> — decorative unless `label` is given. */
export function Icon({ name, filled = false, label, className = '' }) {
  const svg = (filled && ICONS[`${name}_fill`]) || ICONS[name];
  return (
    <svg
      class={`icon ${className}`}
      viewBox="0 -960 960 960"
      fill="currentColor"
      aria-hidden={label ? undefined : 'true'}
      aria-label={label}
      role={label ? 'img' : undefined}
      dangerouslySetInnerHTML={{ __html: inner(svg) }}
    />
  );
}
