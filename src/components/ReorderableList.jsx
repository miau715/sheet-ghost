// A list the user puts in order: each row has an icon, a label, buttons to move it and to
// remove it, and optionally more buttons of its own.
//   items:     [{ id, icon?, label, muted? }]       muted = drawn quieter (e.g. a separator)
//   direction: vertical (move up / down) | horizontal (move left / right, for things that sit side by side)
//   onMove(id, delta), onRemove(id), removeLabel
//   actions:   (item) => JSX   extra buttons, placed before "remove"
//   empty:     text shown when there are no items
import { IconButton } from './Button.jsx';
import { Icon } from './Icon.jsx';
import { t } from '../lib/i18n.js';
import './ReorderableList.css';

const MOVES = {
  vertical: [['collapse', 'list.moveUp'], ['expand', 'list.moveDown']],
  horizontal: [['left', 'column.moveLeft'], ['right', 'column.moveRight']],
};

export function ReorderableList({ items, direction = 'vertical', onMove, onRemove, removeLabel, actions, empty }) {
  if (items.length === 0) return empty ? <p class="reorderable-list__empty">{empty}</p> : null;
  const [[prevIcon, prevLabel], [nextIcon, nextLabel]] = MOVES[direction];
  return (
    <ol class="reorderable-list">
      {items.map((item, i) => (
        <li key={item.id} class={`reorderable-list__item${item.muted ? ' reorderable-list__item--muted' : ''}`}>
          <span class="reorderable-list__icon">{item.icon && <Icon name={item.icon} />}</span>
          <span class="reorderable-list__label">{item.label}</span>
          <IconButton icon={prevIcon} label={t(prevLabel)} disabled={i === 0} onClick={() => onMove(item.id, -1)} />
          <IconButton icon={nextIcon} label={t(nextLabel)} disabled={i === items.length - 1} onClick={() => onMove(item.id, 1)} />
          {actions?.(item)}
          <IconButton icon="close" label={removeLabel} onClick={() => onRemove(item.id)} />
        </li>
      ))}
    </ol>
  );
}
