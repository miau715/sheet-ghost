// Form controls. Each control owns its own look; callers only place them.
import { useLayoutEffect, useRef } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import './Form.css';

/** Label + hint wrapper around a control. */
export function Field({ label, hint, error, children, id }) {
  return (
    <div class="field">
      {label && <label class="field__label" for={id}>{label}</label>}
      {children}
      {error
        ? <div class="field__hint field__hint--error" role="alert">{error}</div>
        : hint && <div class="field__hint">{hint}</div>}
    </div>
  );
}

/** Single-line input. variant: default | bare (no frame, used inside composite controls). */
export function TextInput({ value, onInput, variant = 'default', icon, className = '', ...rest }) {
  return (
    <span class={`text-input text-input--${variant}${icon ? ' text-input--with-icon' : ''} ${className}`}>
      {icon && <Icon name={icon} className="text-input__icon" />}
      <input class="text-input__control" value={value} onInput={(e) => onInput?.(e.currentTarget.value, e)} {...rest} />
    </span>
  );
}

/** Multi-line input. variant: default | bare. */
export function Textarea({ value, onInput, variant = 'default', autoGrow = false, textareaRef, className = '', ...rest }) {
  const own = useRef(null);
  const setRef = (el) => {
    own.current = el;
    if (typeof textareaRef === 'function') textareaRef(el);
    else if (textareaRef) textareaRef.current = el;
  };
  // autoGrow: as tall as its text (never less than its rows), so the text never scrolls inside.
  useLayoutEffect(() => {
    const el = own.current;
    if (!autoGrow || !el) return undefined;
    const fit = () => {
      el.style.height = 'auto';
      const edges = el.offsetHeight - el.clientHeight;
      el.style.height = `${el.scrollHeight + edges}px`;
      // Shrunk to measure, the textarea can stop a scrolling ancestor from overflowing: its
      // scrollbar goes, the textarea widens and the text wraps onto fewer lines. Back at full
      // height the scrollbar returns, so measure again at that width and grow if needed.
      if (el.scrollHeight > el.clientHeight) el.style.height = `${el.scrollHeight + edges}px`;
    };
    fit();
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== width) { width = el.clientWidth; fit(); }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [autoGrow, value]);
  return (
    <textarea
      ref={setRef}
      class={`textarea textarea--${variant}${autoGrow ? ' textarea--auto-grow' : ''} ${className}`}
      value={value}
      onInput={(e) => onInput?.(e.currentTarget.value, e)}
      {...rest}
    />
  );
}

/** Native select. options: [{ value, label }] */
export function Select({ value, onChange, options, className = '', ...rest }) {
  return (
    <span class={`select ${className}`}>
      <select class="select__control" value={value} onChange={(e) => onChange?.(e.currentTarget.value, e)} {...rest}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <Icon name="expand" className="select__arrow" />
    </span>
  );
}

/** Checkbox or radio with label. type: checkbox | radio. */
export function Check({ type = 'checkbox', checked, onChange, label, hint, name, value, disabled }) {
  return (
    <label class={`check check--${type}${disabled ? ' is-disabled' : ''}`}>
      <input
        class="check__control"
        type={type}
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange?.(e.currentTarget.checked, e)}
      />
      <span class="check__box" aria-hidden="true">{type === 'checkbox' && <Icon name="check" className="check__mark" />}</span>
      <span class="check__text">
        <span class="check__label">{label}</span>
        {hint && <span class="check__hint">{hint}</span>}
      </span>
    </label>
  );
}

/** On/off switch with label (column settings). */
export function Toggle({ checked, onChange, label, disabled = false }) {
  return (
    <label class={`toggle${disabled ? ' is-disabled' : ''}`}>
      <input class="toggle__control" type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange?.(e.currentTarget.checked)} />
      <span class="toggle__track" aria-hidden="true"><span class="toggle__thumb" /></span>
      <span class="toggle__label">{label}</span>
    </label>
  );
}
