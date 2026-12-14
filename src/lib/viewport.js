// Viewport size class, from the breakpoint design tokens (tokens.css: --bp-*).
export function cssPx(name) {
  return parseInt(getComputedStyle(document.documentElement).getPropertyValue(name), 10);
}

/** 'desktop' | 'tablet' | 'mobile' */
export function viewportKind() {
  const w = window.innerWidth;
  if (w >= cssPx('--bp-desktop-min')) return 'desktop';
  if (w >= cssPx('--bp-tablet-min')) return 'tablet';
  return 'mobile';
}
