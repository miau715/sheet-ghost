// A list the user puts in order by dragging. Each row has a drag handle, an icon, a label,
// optional buttons of its own and a remove button. The handle also works from the keyboard:
// focus it and press the up / down arrow keys.
//   items:   [{ id, icon?, thumb?, label, muted?, divider? }]
//            thumb   = a picture (JSX) shown in place of the icon, e.g. an attachment preview
//            hideLabel = the picture says it all: the label only names the drag handle
//            muted   = drawn quieter (e.g. a separator)
//            divider = a fixed row that splits the list into parts (no handle, cannot be
//                      removed); items move across it by being dragged past it
//            emptyText (on a divider) = shown in a faint row while the part after it is empty,
//                      so there is room to drop something there
//   onMove(id, to)   put the item at index `to` (counted with the item taken out of the list)
//   onRemove(id), removeLabel   (no remove buttons without onRemove)
//   actions: (item) => JSX   extra buttons, placed before "remove"
//   empty:   text shown when there are no items
import { useEffect, useRef, useState } from 'preact/hooks';
import { IconButton } from './Button.jsx';
import { Icon } from './Icon.jsx';
import { t } from '../lib/i18n.js';
import './ReorderableList.css';

const EDGE = 48; // px from a scrolling container's edge where dragging starts to scroll it
const SCROLL_STEP = 10;

function scrollParent(el) {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p;
  }
  return document.scrollingElement;
}

export function ReorderableList({ items, onMove, onRemove, removeLabel, actions, empty }) {
  const listRef = useRef(null);
  const [drag, setDrag] = useState(null); // { id, from, to } while dragging
  const pointerY = useRef(0);
  const refocus = useRef(null); // id whose handle gets focus back after a keyboard move

  // Where the dragged row would go: the number of other rows whose middle is above the pointer.
  const targetIndex = (id) => {
    // The "empty part" row is no item, so it does not count.
    const rows = [...listRef.current.children].filter((li) => li.dataset.id && li.dataset.id !== id);
    return rows.filter((li) => {
      const r = li.getBoundingClientRect();
      return r.top + r.height / 2 < pointerY.current;
    }).length;
  };

  // While dragging, scroll the container when the pointer is near its top or bottom edge.
  useEffect(() => {
    if (!drag) return undefined;
    const scroller = scrollParent(listRef.current);
    let frame;
    const tick = () => {
      const r = scroller === document.scrollingElement ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect();
      const y = pointerY.current;
      const step = y < r.top + EDGE ? -SCROLL_STEP : y > r.bottom - EDGE ? SCROLL_STEP : 0;
      if (step) {
        scroller.scrollTop += step;
        const to = targetIndex(drag.id);
        setDrag((d) => (d && d.to !== to ? { ...d, to } : d));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [drag?.id]);

  useEffect(() => {
    if (!refocus.current) return;
    listRef.current?.querySelector(`[data-id="${refocus.current}"] .reorderable-list__handle`)?.focus();
    refocus.current = null;
  });

  if (items.length === 0) return empty ? <p class="reorderable-list__empty">{empty}</p> : null;

  // While dragging, show the rows in the order they would end up in.
  let rows = items;
  if (drag) {
    const rest = items.filter((x) => x.id !== drag.id);
    rows = [...rest.slice(0, drag.to), items[drag.from], ...rest.slice(drag.to)];
  }

  const start = (e, item, index) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerY.current = e.clientY;
    setDrag({ id: item.id, from: index, to: index });
  };
  const move = (e) => {
    if (!drag) return;
    pointerY.current = e.clientY;
    const to = targetIndex(drag.id);
    if (to !== drag.to) setDrag({ ...drag, to });
  };
  const end = (commit) => {
    if (!drag) return;
    if (commit && drag.to !== drag.from) onMove(drag.id, drag.to);
    setDrag(null);
  };
  const onKey = (e, item, index) => {
    const to = e.key === 'ArrowUp' ? index - 1 : e.key === 'ArrowDown' ? index + 1 : null;
    if (to === null) return;
    e.preventDefault();
    if (to < 0 || to >= items.length) return;
    refocus.current = item.id;
    onMove(item.id, to);
  };

  return (
    <ol class={`reorderable-list${drag ? ' is-dragging' : ''}`} ref={listRef}>
      {rows.map((item, row) => {
        const index = items.indexOf(item);
        if (item.divider) {
          const next = rows[row + 1];
          return (
            <>
              <li key={item.id} data-id={item.id} class="reorderable-list__divider">
                {item.icon && <Icon name={item.icon} />}
                <span class="reorderable-list__label">{item.label}</span>
              </li>
              {item.emptyText && (!next || next.divider) && (
                <li key={`${item.id}-empty`} class="reorderable-list__placeholder">{item.emptyText}</li>
              )}
            </>
          );
        }
        return (
          <li
            key={item.id}
            data-id={item.id}
            class={`reorderable-list__item${item.muted ? ' reorderable-list__item--muted' : ''}${drag?.id === item.id ? ' is-dragged' : ''}`}
          >
            <button
              type="button"
              class="reorderable-list__handle"
              aria-label={t('list.dragHandle', { name: item.label })}
              title={t('list.dragHint')}
              onPointerDown={(e) => start(e, item, index)}
              onPointerMove={move}
              onPointerUp={() => end(true)}
              onPointerCancel={() => end(false)}
              onKeyDown={(e) => onKey(e, item, index)}
            >
              <Icon name="drag" />
            </button>
            {item.thumb
              ? <span class="reorderable-list__thumb">{item.thumb}</span>
              : <span class="reorderable-list__icon">{item.icon && <Icon name={item.icon} />}</span>}
            {!item.hideLabel && <span class="reorderable-list__label">{item.label}</span>}
            {actions?.(item)}
            {onRemove && <IconButton icon="close" label={removeLabel} onClick={() => onRemove(item.id)} />}
          </li>
        );
      })}
    </ol>
  );
}
