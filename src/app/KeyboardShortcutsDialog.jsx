// List of keyboard shortcuts (src/app/hotkeys.jsx), opened with "?".
import { Fragment } from 'preact';
import { Dialog } from '../components/Dialog.jsx';
import { t } from '../lib/i18n.js';
import './KeyboardShortcutsDialog.css';

const GENERAL = [
  [['?'], 'shortcuts.help'],
  [['n'], 'shortcuts.compose'],
  [['s', '/'], 'shortcuts.search'],
  [['Esc'], 'shortcuts.leaveField'],
  [['Ctrl', 'Enter'], 'shortcuts.send', '+'],
  [['Backspace'], 'shortcuts.back'],
];
const POSTS = [
  [['j', '↓'], 'shortcuts.next'],
  [['k', '↑'], 'shortcuts.previous'],
  [['Enter', 'o'], 'shortcuts.open'],
  [['r'], 'shortcuts.reply'],
  [['m'], 'shortcuts.mention'],
  [['p'], 'shortcuts.profile'],
  [['f'], 'shortcuts.favourite'],
  [['b'], 'shortcuts.boost'],
  [['q'], 'shortcuts.quote'],
  [['d'], 'shortcuts.bookmark'],
  [['x'], 'shortcuts.spoiler'],
  [['h'], 'shortcuts.media'],
  [['e'], 'shortcuts.openMedia'],
];
const GO = [
  ['h', 'column.home'], ['n', 'column.notifications'], ['e', 'column.explore'], ['l', 'column.local'],
  ['t', 'column.federated'], ['d', 'column.direct'], ['b', 'column.bookmarks'], ['f', 'column.favourites'],
  ['u', 'nav.profile'],
];

/** keys with what goes between them: "/" alternatives, "+" together, "→" one after the other. */
function Keys({ keys, sep = '/' }) {
  return (
    <span class="shortcuts__keys">
      {keys.map((k, i) => (
        <Fragment key={k}>
          {i > 0 && <span class="shortcuts__or">{sep}</span>}
          <kbd class="shortcuts__key">{k}</kbd>
        </Fragment>
      ))}
    </span>
  );
}

function Section({ title, rows }) {
  return (
    <section class="shortcuts__section">
      <h3 class="shortcuts__title">{title}</h3>
      <dl class="shortcuts__list">
        {rows.map(([keys, label, sep]) => (
          <div key={label} class="shortcuts__row">
            <dt><Keys keys={keys} sep={sep} /></dt>
            <dd>{t(label)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function KeyboardShortcutsDialog({ onClose }) {
  return (
    <Dialog title={t('shortcuts.title')} onClose={onClose} size="wide">
      <div class="shortcuts">
        <Section title={t('shortcuts.general')} rows={GENERAL} />
        <Section title={t('shortcuts.posts')} rows={POSTS} />
        <Section title={t('shortcuts.goTo')} rows={GO.map(([k, label]) => [['g', k], label, '→'])} />
        <p class="shortcuts__hint">{t('shortcuts.goToHint')}</p>
      </div>
    </Dialog>
  );
}
