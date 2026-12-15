// Small account card shown when the mouse rests on a link to a profile (author names and
// avatars, mentions, boosters), like Mastodon's. One host for the whole app listens for the
// pointer; nothing happens on touch screens, where a tap simply follows the link.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { Avatar } from './Avatar.jsx';
import { DisplayName } from './DisplayName.jsx';
import { Loading } from './LoadMore.jsx';
import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import { renderContent } from '../lib/html.js';
import { shortNumber } from '../lib/format.js';
import { accountIdByAcct, useAccount } from '../store/entities.js';
import { lookupAccount, loadRelationships, relationships } from '../store/actions.js';
import { sessionStore } from '../store/session.js';
import { FollowButton } from '../app/AccountHeader.jsx';
import { AccountFields } from './AccountFields.jsx';
import './HoverCard.css';
import { accountPath } from '../lib/router.js';

const SHOW_DELAY = 600; // ms the pointer rests on a link before the card opens
const HIDE_DELAY = 250; // ms after leaving the link and the card
const PROFILE_LINK = /^#\/@([^/?#]+)$/;

/** The profile a link points to, or null. Links in places that already show the account are skipped. */
function acctOf(el) {
  const a = el?.closest?.('a[href]');
  if (!a || a.closest('.hover-card, .side-panel, .dropdown-menu, .account-header')) return null;
  const m = PROFILE_LINK.exec(a.getAttribute('href'));
  return m ? { acct: decodeURIComponent(m[1]), anchor: a } : null;
}

function Card({ acct }) {
  const [id, setId] = useState(() => accountIdByAcct(acct));
  const [failed, setFailed] = useState(false);
  const account = useAccount(id);
  const me = useStore(sessionStore, (s) => s.me);
  const rel = useStore(relationships, (r) => r[id]);
  useEffect(() => {
    if (id) return;
    lookupAccount(acct).then((a) => setId(a.id), () => setFailed(true));
  }, [acct]);
  useEffect(() => { if (id && id !== me?.id) loadRelationships([id]).catch(() => {}); }, [id]);
  if (failed) return null;
  if (!account) return <Loading />;
  // The full handle, with the server, like Mastodon's card.
  const instance = sessionStore.get().instance;
  const handle = account.acct.includes('@') ? account.acct : `${account.acct}@${instance?.domain || instance?.uri || new URL(sessionStore.get().client.origin).host}`;
  // The count is bold inside the sentence; the raw number picks the singular or plural wording.
  const n = account.followers_count || 0;
  const followedBy = t('account.followedBy', { count: n }).split(String(n));
  return (
    <>
      <a class="hover-card__head" href={`#${accountPath(account)}`}>
        <Avatar account={account} size="md" />
        <span class="hover-card__names">
          <DisplayName account={account} part="name" />
          <span class="hover-card__handle">@{handle}</span>
        </span>
      </a>
      {account.note && <div class="hover-card__note rich-text rich-text--compact" dangerouslySetInnerHTML={{ __html: renderContent(account.note, { emojis: account.emojis }) }} />}
      <AccountFields account={account} variant="compact" />
      <div class="hover-card__counts">
        <span>{followedBy[0]}<strong>{shortNumber(n)}</strong>{followedBy.slice(1).join(String(n))}</span>
        {rel?.followed_by && <span>{rel.following ? t('account.mutual') : t('account.followsYou')}</span>}
      </div>
      {account.id !== me?.id && <FollowButton account={account} rel={rel} block />}
    </>
  );
}

export function HoverCardHost() {
  const [target, setTarget] = useState(null); // { acct, anchor }
  const [pos, setPos] = useState(null);
  const cardRef = useRef(null);
  const timers = useRef({});

  useEffect(() => {
    const clear = (k) => { clearTimeout(timers.current[k]); timers.current[k] = null; };
    const over = (e) => {
      if (e.pointerType !== 'mouse') return;
      if (cardRef.current?.contains(e.target)) { clear('hide'); return; }
      const hit = acctOf(e.target);
      if (!hit) return;
      clear('hide');
      clear('show');
      timers.current.show = setTimeout(() => setTarget(hit), SHOW_DELAY);
    };
    const out = (e) => {
      if (e.pointerType !== 'mouse') return;
      clear('show');
      if (e.relatedTarget && cardRef.current?.contains(e.relatedTarget)) return;
      clear('hide');
      timers.current.hide = setTimeout(() => setTarget(null), HIDE_DELAY);
    };
    const close = () => { clear('show'); setTarget(null); };
    document.addEventListener('pointerover', over);
    document.addEventListener('pointerout', out);
    window.addEventListener('scroll', close, true);
    window.addEventListener('hashchange', close);
    return () => {
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerout', out);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('hashchange', close);
      clear('show');
      clear('hide');
    };
  }, []);

  // Below the link, or above it when there is no room; kept inside the window.
  useLayoutEffect(() => {
    if (!target || !cardRef.current) { setPos(null); return; }
    const r = target.anchor.getBoundingClientRect();
    const c = cardRef.current.getBoundingClientRect();
    let top = r.bottom + 6;
    if (top + c.height > window.innerHeight) top = Math.max(4, r.top - c.height - 6);
    const left = Math.min(Math.max(4, r.left), window.innerWidth - c.width - 4);
    setPos({ top, left });
  }, [target]);

  if (!target) return null;
  // Inside a modal dialog the card goes in the dialog, which is the top layer.
  const host = target.anchor.closest('dialog') || document.body;
  return createPortal(
    <div
      ref={cardRef}
      class="hover-card"
      role="tooltip"
      style={pos ? { top: `${pos.top}px`, left: `${pos.left}px` } : { visibility: 'hidden' }}
    >
      <Card key={target.acct} acct={target.acct} />
    </div>,
    host,
  );
}
