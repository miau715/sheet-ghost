import { useState } from 'preact/hooks';
import { Check } from './Form.jsx';
import { Button } from './Button.jsx';
import { Icon } from './Icon.jsx';
import { emojifyText } from '../lib/html.js';
import { relativeTime } from '../lib/format.js';
import { t } from '../lib/i18n.js';
import { votePoll, refreshPoll } from '../store/actions.js';
import { requireSignIn } from '../store/session.js';
import './Poll.css';

/** Poll inside a post: voting form, or result bars once voted / expired / own poll. */
export function Poll({ poll, statusId, isOwn }) {
  const [choices, setChoices] = useState([]);
  const [busy, setBusy] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const showResults = poll.voted || poll.expired || isOwn || revealed;
  const total = poll.multiple ? poll.voters_count || poll.votes_count : poll.votes_count;

  const toggle = (i, checked) => {
    if (poll.multiple) setChoices((c) => (checked ? [...c, i] : c.filter((x) => x !== i)));
    else setChoices([i]);
  };

  const vote = async () => {
    if (!requireSignIn()) return;
    setBusy(true);
    try { await votePoll(statusId, poll.id, choices); } finally { setBusy(false); }
  };

  const max = Math.max(0, ...poll.options.map((o) => o.votes_count || 0));

  return (
    <div class="poll">
      <ul class="poll__options">
        {poll.options.map((o, i) => {
          const pct = total ? Math.round(((o.votes_count || 0) / total) * 100) : 0;
          const own = poll.own_votes?.includes(i);
          const title = <span class="poll__title" dangerouslySetInnerHTML={{ __html: emojifyText(o.title, poll.emojis) }} />;
          return (
            <li key={i} class="poll__option">
              {showResults ? (
                <div class={`poll__result${(o.votes_count || 0) === max && max > 0 ? ' is-leading' : ''}`}>
                  <div class="poll__result-line">
                    <span class="poll__percent">{pct}%</span>
                    {title}
                    {own && <Icon name="check" className="poll__own icon--sm" label={t('poll.yourChoice')} />}
                  </div>
                  <span class="poll__bar"><span class="poll__bar-fill" style={{ width: `${pct}%` }} /></span>
                </div>
              ) : (
                <Check
                  type={poll.multiple ? 'checkbox' : 'radio'}
                  name={`poll-${poll.id}`}
                  checked={choices.includes(i)}
                  onChange={(checked) => toggle(i, checked)}
                  label={title}
                />
              )}
            </li>
          );
        })}
      </ul>
      <div class="poll__footer">
        {!showResults && (
          <Button size="sm" variant="secondary" disabled={!choices.length || busy} onClick={vote}>{t('poll.vote')}</Button>
        )}
        <span class="poll__meta">
          {t('poll.voters', { count: total || 0 })}
          {' · '}
          {poll.expired ? t('poll.closed') : poll.expires_at ? relativeTime(poll.expires_at) : ''}
        </span>
        {!showResults && <button type="button" class="poll__link" onClick={() => setRevealed(true)}>{t('poll.seeResults')}</button>}
        {showResults && !poll.expired && <button type="button" class="poll__link" onClick={() => refreshPoll(statusId, poll.id)}>{t('poll.refresh')}</button>}
        {revealed && !poll.voted && <button type="button" class="poll__link" onClick={() => setRevealed(false)}>{t('poll.hideResults')}</button>}
      </div>
    </div>
  );
}
