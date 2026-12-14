// Icons, inlined as SVG, from the icon set chosen in the appearance options
// (Material Symbols, Apache-2.0, or Phosphor, MIT). Each set lives in ./icons/ under the
// same names; only the set in use is downloaded.
import './Icon.css';

const LOADERS = {
  material: () => import('./icons/material.js'),
  phosphor: () => import('./icons/phosphor.js'),
};

let current = { viewBox: '0 0 24 24', icons: {} };
let currentName = null;

/** Loads an icon set and makes it the one <Icon> draws from. Resolves once it is ready. */
export async function loadIconSet(name) {
  if (name === currentName) return;
  const mod = await (LOADERS[name] || LOADERS.material)();
  current = mod.default;
  currentName = name;
}

export const iconSetReady = (name) => name === currentName;

const inner = (svg) => (svg || '').replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

/**
 * <Icon name="star" filled /> — decorative unless `label` is given.
 * The app re-renders from the top when the icon set changes, so this reads the set directly.
 */
export function Icon({ name, filled = false, label, className = '' }) {
  const { icons, viewBox } = current;
  const svg = (filled && icons[`${name}_fill`]) || icons[name];
  return (
    <svg
      class={`icon ${className}`}
      viewBox={viewBox}
      fill="currentColor"
      aria-hidden={label ? undefined : 'true'}
      aria-label={label}
      role={label ? 'img' : undefined}
      dangerouslySetInnerHTML={{ __html: inner(svg) }}
    />
  );
}
