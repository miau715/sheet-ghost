// Server announcements shown at the top of the home column: one at a time with arrows to page
// through them, the dates they cover, and emoji reactions. Seeing one marks it read.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { IconButton } from './Button.jsx';
import { DropdownMenu } from './DropdownMenu.jsx';
import { EmojiPicker } from './EmojiPicker.jsx';
import { toast } from './Toast.jsx';
import { useStore } from '../lib/store.js';
import { t, locale } from '../lib/i18n.js';
import { renderContent, httpUrl } from '../lib/html.js';
import { sessionStore } from '../store/session.js';
import { announcements, markAnnouncementRead, toggleReaction } from '../store/announcements.js';
import './Announcements.css';

/** "Dec 15 – Dec 20", or with times when it is not all day. */
function dateRange(a) {
  if (!a.starts_at && !a.ends_at) return null;
  const opts = a.all_day ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
  const f = (iso) => new Date(iso).toLocaleString(locale, opts);
  return [a.starts_at && f(a.starts_at), a.ends_at && f(a.ends_at)].filter(Boolean).join(' – ');
}

function Reactions({ announcement }) {
  const customEmojis = useStore(sessionStore, (s) => s.customEmojis);
  const react = (name, extra) => toggleReaction(announcement.id, name, extra).catch((e) => toast(e.message || t('error.generic'), 'error'));
  return (
    <div class="announcements__reactions">
      {announcement.reactions.map((r) => {
        const src = httpUrl(r.url ? r.static_url || r.url : null);
        return (
          <button
            key={r.name}
            type="button"
            class={`announcements__reaction${r.me ? ' is-active' : ''}`}
            aria-pressed={!!r.me}
            title={src ? `:${r.name}:` : r.name}
            onClick={() => react(r.name)}
          >
            {src ? <img class="custom-emoji" src={src} alt={`:${r.name}:`} /> : <span>{r.name}</span>}
            <span class="announcements__reaction-count">{r.count}</span>
          </button>
        );
      })}
      <DropdownMenu
        align="start"
        label={t('announcements.react')}
        content={({ close }) => (
          <EmojiPicker
            emojis={customEmojis}
            onPick={({ text, pad }) => {
              close();
              const name = pad ? text.slice(1, -1) : text; // custom emoji come as :shortcode:
              const custom = pad && customEmojis.find((e) => e.shortcode === name);
              react(name, custom ? { url: custom.url, static_url: custom.static_url } : {});
            }}
          />
        )}
        trigger={({ toggle, open }) => (
          <IconButton icon="emoji" label={t('announcements.react')} active={open} aria-haspopup="dialog" aria-expanded={open} onClick={toggle} />
        )}
      />
    </div>
  );
}

export function Announcements() {
  const list = useStore(announcements);
  const [index, setIndex] = useState(0);
  const i = Math.min(index, Math.max(0, list.length - 1));
  const current = list[i];
  const html = useMemo(() => current && renderContent(current.content, current), [current?.content, current?.emojis]);
  useEffect(() => { if (current) markAnnouncementRead(current.id); }, [current?.id]);
  if (!current) return null;
  const range = dateRange(current);
  return (
    <section class="announcements" aria-label={t('announcements.title')}>
      <div class="announcements__body">
        {range && <div class="announcements__dates">{range}</div>}
        <div class="announcements__content rich-text" dangerouslySetInnerHTML={{ __html: html }} />
        <Reactions announcement={current} />
      </div>
      {list.length > 1 && (
        <div class="announcements__pager">
          <IconButton icon="left" label={t('announcements.previous')} disabled={i === 0} onClick={() => setIndex(i - 1)} />
          <span>{t('announcements.position', { n: i + 1, total: list.length })}</span>
          <IconButton icon="right" label={t('announcements.next')} disabled={i === list.length - 1} onClick={() => setIndex(i + 1)} />
        </div>
      )}
    </section>
  );
}

/** How many announcements have not been seen yet (for the home column's megaphone). */
export const useUnreadAnnouncements = () => useStore(announcements, (list) => list.filter((a) => !a.read).length);
export const useHasAnnouncements = () => useStore(announcements, (list) => list.length > 0);
