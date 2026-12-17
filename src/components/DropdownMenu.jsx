import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { Icon } from './Icon.jsx';
import { Avatar } from './Avatar.jsx';
import { emojifyText } from '../lib/html.js';
import './DropdownMenu.css';

/**
 * Menu that opens from a trigger. Rendered in a portal so it is never clipped by a column.
 *   trigger: ({ open, toggle, ref }) => JSX    the element that opens the menu
 *   items:   [{ label, icon, description, onClick, href, danger, active, disabled } | null]   null = separator
 *            disabled: shown but cannot be chosen (its description can say why)
 *            { heading }          a small section title
 *            { account, href }    an account card (avatar, name, handle) that links somewhere
 *   content: ({ close }) => JSX   panel variant: free content (e.g. emoji picker) instead of items
 */
export function DropdownMenu({ trigger, items = [], content, align = 'end', label }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const close = () => setOpen(false);
  const toggle = (e) => {
    e?.stopPropagation();
    setOpen((v) => !v);
  };

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !menuRef.current) return;
    const r = triggerRef.current.getBoundingClientRect();
    const m = menuRef.current.getBoundingClientRect();
    let top = r.bottom + 4;
    if (top + m.height > window.innerHeight) top = Math.max(4, r.top - m.height - 4);
    let left = align === 'end' ? r.right - m.width : r.left;
    left = Math.min(Math.max(4, left), window.innerWidth - m.width - 4);
    setPos({ top, left });
    menuRef.current.querySelector('.dropdown-menu__item:not(:disabled), input')?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!menuRef.current?.contains(e.target) && !triggerRef.current?.contains(e.target)) close();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { close(); triggerRef.current?.querySelector('button, a')?.focus(); }
      if (!content && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        const els = [...menuRef.current.querySelectorAll('.dropdown-menu__item:not(:disabled)')];
        const i = els.indexOf(document.activeElement);
        const next = e.key === 'ArrowDown' ? (i + 1) % els.length : (i - 1 + els.length) % els.length;
        els[next]?.focus();
        e.preventDefault();
      }
    };
    const onScroll = (e) => { if (!menuRef.current?.contains(e.target)) close(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const choose = (item, e) => {
    close();
    item.onClick?.(e);
  };

  // The dialog element (if any) is the top layer; portal into it so the menu stays visible above modals.
  const host = typeof document !== 'undefined' ? (triggerRef.current?.closest('dialog') || document.body) : null;

  return (
    <span class="dropdown-menu__trigger" ref={triggerRef}>
      {trigger({ open, toggle })}
      {open && host && createPortal(
        <div
          ref={menuRef}
          class={`dropdown-menu${content ? ' dropdown-menu--panel' : ''}`}
          role={content ? 'dialog' : 'menu'}
          aria-label={label}
          style={pos ? { top: `${pos.top}px`, left: `${pos.left}px` } : { visibility: 'hidden' }}
        >
          {content && content({ close })}
          {!content && tidyItems(items).map((item, idx) =>
            item === null ? (
              <div key={`sep${idx}`} class="dropdown-menu__separator" role="separator" />
            ) : item.heading ? (
              <div key={`h${idx}`} class="dropdown-menu__heading" role="presentation">{item.heading}</div>
            ) : item.account ? (
              <a key={idx} class="dropdown-menu__item dropdown-menu__item--account" role="menuitem" href={item.href} onClick={close}>
                <Avatar account={item.account} size="md" />
                <span class="dropdown-menu__text">
                  <bdi class="dropdown-menu__label dropdown-menu__account-name" dangerouslySetInnerHTML={{ __html: emojifyText(item.account.display_name || item.account.username, item.account.emojis) }} />
                  <span class="dropdown-menu__description">@{item.account.acct}</span>
                </span>
              </a>
            ) : item.href ? (
              <a key={idx} class="dropdown-menu__item" role="menuitem" href={item.href} target={item.external ? '_blank' : undefined} rel={item.external ? 'noopener noreferrer' : undefined} onClick={close}>
                <MenuItemBody item={item} />
              </a>
            ) : (
              <button
                key={idx}
                type="button"
                role={item.active !== undefined ? 'menuitemradio' : 'menuitem'}
                aria-checked={item.active !== undefined ? String(!!item.active) : undefined}
                class={`dropdown-menu__item${item.danger ? ' dropdown-menu__item--danger' : ''}${item.active ? ' is-active' : ''}`}
                disabled={item.disabled}
                onClick={(e) => choose(item, e)}
              >
                <MenuItemBody item={item} />
              </button>
            ),
          )}
        </div>,
        host,
      )}
    </span>
  );
}

/**
 * Drop hidden entries (false / undefined / '') and collapse separators (null) so there is never
 * a separator at the start, at the end or twice in a row, e.g. when `cond && item` yields null.
 */
export function tidyItems(items) {
  const out = [];
  items.forEach((item) => {
    if (item === undefined || item === false || item === '') return;
    if (item === null && (out.length === 0 || out[out.length - 1] === null)) return;
    out.push(item);
  });
  if (out[out.length - 1] === null) out.pop();
  return out;
}

function MenuItemBody({ item }) {
  return (
    <>
      {item.icon && <Icon name={item.icon} className="dropdown-menu__icon" />}
      <span class="dropdown-menu__text">
        <span class="dropdown-menu__label">{item.label}</span>
        {item.description && <span class="dropdown-menu__description">{item.description}</span>}
      </span>
    </>
  );
}
