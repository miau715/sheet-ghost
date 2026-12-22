import { Icon } from './Icon.jsx';
import './Button.css';

/**
 * Text button. variant: primary | secondary | tonal (filled, quiet) | danger | link ; size: md | sm ; block: full width.
 * Renders <a> when href is given.
 */
export function Button({ variant = 'primary', size = 'md', block = false, icon, trailingIcon, href, children, className = '', ...rest }) {
  const cls = `button button--${variant} button--${size}${block ? ' button--block' : ''} ${className}`;
  const content = (
    <>
      {icon && <Icon name={icon} className="icon--sm" />}
      {children && <span class="button__label">{children}</span>}
      {trailingIcon && <Icon name={trailingIcon} className="icon--sm" />}
    </>
  );
  if (href) return <a class={cls} href={href} {...rest}>{content}</a>;
  return <button type="button" class={cls} {...rest}>{content}</button>;
}

/**
 * Icon-only button (action bars, column headers).
 * active + tone ('boost' | 'favourite' | 'bookmark' | 'accent') colour the active state; tone 'danger' is always red.
 * overlay: light icon on a dark translucent chip, for use on top of images.
 * tonal: a round button with a filled background, like the tonal Button (compose tools).
 */
export function IconButton({ icon, label, active = false, tone = 'accent', counter, size = 'md', overlay = false, onMedia = false, tonal = false, filledWhenActive = true, className = '', ...rest }) {
  return (
    <button
      type="button"
      class={`icon-button icon-button--${size} icon-button--${tone}${overlay ? ' icon-button--overlay' : ''}${onMedia ? ' icon-button--on-media' : ''}${tonal ? ' icon-button--tonal' : ''}${active ? ' is-active' : ''} ${className}`}
      aria-label={label}
      title={label}
      aria-pressed={rest['aria-pressed']}
      {...rest}
    >
      <Icon name={icon} filled={active && filledWhenActive} className={size === 'lg' ? 'icon--lg' : ''} />
      {counter !== undefined && counter !== '' && <span class="icon-button__counter">{counter}</span>}
    </button>
  );
}
