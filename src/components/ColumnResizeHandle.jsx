import { useRef } from 'preact/hooks';
import './ColumnResizeHandle.css';

const STEP = 20; // px per arrow key press (Shift: three steps)

/**
 * A vertical bar on a column's edge that changes the column's width.
 * Drag it, or focus it and use ← → (Home / End for the limits); double-click or Enter resets.
 *   value            current width in px, if known (for assistive technology)
 *   measure()        current width in px, read from the page
 *   onPreview(w)     while dragging (not saved yet)
 *   onCommit(w)      when the drag ends or a key is pressed
 *   onReset()        back to the default width
 * The page decides where the bar sits and how wide it is.
 */
export function ColumnResizeHandle({ value, measure, min, max, onPreview, onCommit, onReset, label }) {
  const drag = useRef(null);
  const clamp = (w) => Math.min(max, Math.max(min, Math.round(w)));

  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, w: measure(), last: null };
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    drag.current.last = clamp(drag.current.w + e.clientX - drag.current.x);
    onPreview(drag.current.last);
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.last != null) onCommit(d.last);
  };
  const onKeyDown = (e) => {
    const step = e.shiftKey ? STEP * 3 : STEP;
    const keys = { ArrowLeft: () => measure() - step, ArrowRight: () => measure() + step, Home: () => min, End: () => max };
    if (keys[e.key]) {
      e.preventDefault();
      onCommit(clamp(keys[e.key]()));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      onReset();
    }
  };

  return (
    <div
      class="column-resize-handle"
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDblClick={onReset}
      onKeyDown={onKeyDown}
    />
  );
}
