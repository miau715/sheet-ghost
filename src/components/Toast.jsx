import { useEffect, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { useOpenModalCount } from './Dialog.jsx';
import { createStore, useStore } from '../lib/store.js';
import './Toast.css';

const toasts = createStore([]);
let seq = 0;

const dismiss = (id) => toasts.set((l) => l.filter((x) => x.id !== id));

/**
 * Show a short message at the bottom of the screen. kind: info | error.
 * action: { label, onClick } adds a button (and the message stays longer, to leave time for it).
 */
export function toast(message, kind = 'info', { action } = {}) {
  const id = ++seq;
  toasts.set((l) => [...l, { id, message, kind, action }]);
  setTimeout(() => dismiss(id), kind === 'error' || action ? 6000 : 3000);
}

/**
 * The messages sit in the top layer as a manual popover: a modal <dialog> is in the top layer
 * too, so anything else, whatever its z-index, would be under the dialog's dimmed backdrop.
 * Shown again for each new message, so it goes above a dialog opened after it.
 * While a modal dialog is open, everything outside it is inert, so the messages are drawn inside
 * the topmost one: their buttons (undo) must stay clickable.
 */
export function ToastHost() {
  const list = useStore(toasts);
  const ref = useRef(null);
  const shown = useRef(0);
  const modalCount = useOpenModalCount();
  const [host, setHost] = useState(null);
  useEffect(() => {
    const open = [...document.querySelectorAll('dialog[open]')].filter((d) => d.matches(':modal'));
    const next = open.at(-1) || null;
    if (next === host) return;
    setHost(next);
    shown.current = 0; // a new place: show again
  }, [modalCount, list]);
  useEffect(() => {
    const el = ref.current;
    // No popover support: stays an ordinary fixed element. Not connected: its dialog just
    // closed, and the messages are about to move.
    if (!el?.showPopover || !el.isConnected) return;
    const count = list.length;
    if (count > shown.current) {
      if (el.matches(':popover-open')) el.hidePopover();
      el.showPopover();
    } else if (count === 0 && el.matches(':popover-open')) el.hidePopover();
    shown.current = count;
  }, [list, host]);
  const messages = (
    <div ref={ref} popover="manual" class="toast-host" role="status" aria-live="polite">
      {list.map((x) => (
        <div key={x.id} class={`toast toast--${x.kind}`}>
          <span>{x.message}</span>
          {x.action && (
            <button type="button" class="toast__action" onClick={() => { dismiss(x.id); x.action.onClick(); }}>{x.action.label}</button>
          )}
        </div>
      ))}
    </div>
  );
  return host ? createPortal(messages, host) : messages;
}
