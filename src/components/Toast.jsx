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

export function ToastHost() {
  const list = useStore(toasts);
  return (
    <div class="toast-host" role="status" aria-live="polite">
      {list.map((x) => <div key={x.id} class={`toast toast--${x.kind}`}>{x.message}</div>)}
    </div>
  );
}
