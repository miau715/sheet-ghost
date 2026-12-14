import { useState } from 'preact/hooks';
import './Avatar.css';

/**
 * Account avatar. size: xs | xsm | sm | md | lg. Animated avatars only play on hover,
 * like Mastodon's default "auto-play animated GIFs: off".
 * `overlay` (another account) draws a small avatar in the corner, used for boosts.
 * `ring` draws a border in the column colour, for avatars overlapping a header image.
 */
export function Avatar({ account, size = 'md', overlay, ring = false, className = '' }) {
  const [hover, setHover] = useState(false);
  const mods = `${overlay ? ' avatar--with-overlay' : ''}${ring ? ' avatar--ring' : ''}`;
  if (!account) return <span class={`avatar avatar--${size}${mods} ${className}`} />;
  const src = hover ? account.avatar : account.avatar_static || account.avatar;
  return (
    <span
      class={`avatar avatar--${size}${mods} ${className}`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <img class="avatar__image" src={src} alt="" loading="lazy" />
      {overlay && <img class="avatar__overlay" src={overlay.avatar_static || overlay.avatar} alt="" loading="lazy" />}
    </span>
  );
}
