import { useEffect, useRef } from 'preact/hooks';
import { createStore, useStore } from '../lib/store.js';
import './Toast.css';

const toasts = createStore([]);
let seq = 0;

/** Show a short message at the bottom of the screen. kind: info | error */
export function toast(message, kind = 'info') {
  const id = ++seq;
  toasts.set((l) => [...l, { id, message, kind }]);
  setTimeout(() => toasts.set((l) => l.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3000);
}

/**
 * The messages sit in the top layer as a manual popover: a modal <dialog> is in the top layer
 * too, so anything else, whatever its z-index, would be under the dialog's dimmed backdrop.
 * Shown again for each new message, so it goes above a dialog opened after it.
 */
export function ToastHost() {
  const list = useStore(toasts);
  const ref = useRef(null);
  const shown = useRef(0);
  useEffect(() => {
    const el = ref.current;
    if (!el?.showPopover) return; // no popover support: stays an ordinary fixed element
    const count = list.length;
    if (count > shown.current) {
      if (el.matches(':popover-open')) el.hidePopover();
      el.showPopover();
    } else if (count === 0 && el.matches(':popover-open')) el.hidePopover();
    shown.current = count;
  }, [list]);
  return (
    <div ref={ref} popover="manual" class="toast-host" role="status" aria-live="polite">
      {list.map((x) => <div key={x.id} class={`toast toast--${x.kind}`}>{x.message}</div>)}
    </div>
  );
}
