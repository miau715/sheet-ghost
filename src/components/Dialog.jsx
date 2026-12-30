import { useLayoutEffect, useRef } from 'preact/hooks';
import { IconButton, Button } from './Button.jsx';
import { createStore, useStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import './Dialog.css';

/**
 * Modal dialog built on the native <dialog> element (focus trap and Esc for free).
 * size: md | wide | media (full-screen dark backdrop for the media viewer).
 * contained: the body does not scroll; its content fills it and scrolls a part of itself
 *   (the compose dialog keeps its buttons in view while the text scrolls).
 * confirm: { label, onClick, disabled } puts Cancel and this button in the title bar, in place of
 *          the close button (an editor whose changes apply only when confirmed, as Mastodon's).
 * onClose: the close button. onDismiss: Esc and a click outside (default: onClose), for a
 *   dialog where those should not do what the close button does (the compose dialog minimises).
 * onMinimize: adds a minimise button before the close button.
 */
export function Dialog({ title, onClose, onDismiss = onClose, onMinimize, size = 'md', divider = true, contained = false, confirm, footer, children }) {
  const ref = useRef(null);
  // Layout effect: open before children's effects run, so a child can move focus inside
  // (showModal() would otherwise steal focus to the first button afterwards).
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
    return () => el?.open && el.close();
  }, []);
  const onCancel = (e) => {
    e.preventDefault();
    onDismiss?.();
  };
  // A click on the backdrop closes, but only one that also started there: dragging to select
  // text inside and letting go outside ends with a click on the dialog itself too.
  const downOnBackdrop = useRef(false);
  const onPointerDown = (e) => { downOnBackdrop.current = e.target === ref.current; };
  const onClick = (e) => {
    if (e.target === ref.current && downOnBackdrop.current) onDismiss?.();
    downOnBackdrop.current = false;
  };
  return (
    <dialog ref={ref} class={`dialog dialog--${size}${divider ? '' : ' dialog--no-divider'}${confirm ? ' dialog--confirm' : ''}${contained ? ' dialog--contained' : ''}`} onCancel={onCancel} onPointerDown={onPointerDown} onClick={onClick} aria-label={title}>
      <div class="dialog__panel">
        {(title || size !== 'media') && (
          <header class="dialog__header">
            {confirm && <Button variant="tonal" onClick={onClose}>{t('dialog.cancel')}</Button>}
            <h2 class="dialog__title">{title}</h2>
            {confirm
              ? <Button onClick={confirm.onClick} disabled={confirm.disabled}>{confirm.label}</Button>
              : (
                <div class="dialog__header-actions">
                  {onMinimize && <IconButton icon="minimize" label={t('dialog.minimize')} onClick={onMinimize} size="lg" />}
                  <IconButton icon="close" label={t('dialog.close')} onClick={onClose} size="lg" />
                </div>
              )}
          </header>
        )}
        <div class="dialog__body">{children}</div>
        {footer && <footer class="dialog__footer">{footer}</footer>}
      </div>
    </dialog>
  );
}

// ---- Global modal host: any component can open a dialog without owning its state ----

const modals = createStore([]);
let modalSeq = 0;

/** openModal((close) => <Dialog …/>) — returns a function that closes it. */
export function openModal(render) {
  const id = ++modalSeq;
  const close = () => modals.set((list) => list.filter((m) => m.id !== id));
  modals.set((list) => [...list, { id, render, close }]);
  return close;
}

export function ModalHost() {
  const list = useStore(modals);
  return <>{list.map((m) => <div key={m.id}>{m.render(m.close)}</div>)}</>;
}

/**
 * Promise-based confirmation dialog: true for the confirm button, false for the other one,
 * null when closed without choosing (Esc, a click outside, the close button). cancelLabel
 * names the other button when it does more than cancel.
 */
export function confirmDialog({ title, message, confirmLabel, cancelLabel = t('dialog.cancel'), danger = true }) {
  return new Promise((resolve) => {
    openModal((close) => {
      const done = (v) => { close(); resolve(v); };
      return (
        <Dialog
          title={title}
          onClose={() => done(null)}
          footer={
            <>
              <Button variant="link" onClick={() => done(false)}>{cancelLabel}</Button>
              <Button variant={danger ? 'danger' : 'primary'} onClick={() => done(true)}>{confirmLabel}</Button>
            </>
          }
        >
          <p class="dialog__message">{message}</p>
        </Dialog>
      );
    });
  });
}
