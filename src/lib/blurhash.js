// The average colour of a picture, from its BlurHash (the placeholder string servers send with
// media). Characters 2–5 hold the average as a base-83 sRGB number; no full decode is needed.
const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~';

/** '#rrggbb', or null for a missing or malformed hash. */
export function blurhashAverage(hash) {
  if (typeof hash !== 'string' || hash.length < 6) return null;
  let value = 0;
  for (const c of hash.slice(2, 6)) {
    const d = DIGITS.indexOf(c);
    if (d < 0) return null;
    value = value * 83 + d;
  }
  if (value > 0xffffff) return null;
  return `#${value.toString(16).padStart(6, '0')}`;
}
