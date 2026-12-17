// The buttons beside a person in a list of people (followers, who boosted or favourited a
// post), as in Mastodon: a "more" menu for someone you follow, and the follow button.
import { IconButton } from '../components/Button.jsx';
import { DropdownMenu } from '../components/DropdownMenu.jsx';
import { t } from '../lib/i18n.js';
import { useStore } from '../lib/store.js';
import { relationships } from '../store/actions.js';
import { sessionStore } from '../store/session.js';
import { FollowButton, addToListItem, endorseItem } from './AccountHeader.jsx';

export function AccountRowActions({ account }) {
  const me = useStore(sessionStore, (s) => s.me);
  const rel = useStore(relationships, (r) => r[account.id]);
  if (me?.id === account.id) return null;
  // Custom feeds and featuring only take people you follow.
  const menu = rel?.following ? [addToListItem(account), endorseItem(account, rel)] : [];
  return (
    <>
      {menu.some(Boolean) && (
        <DropdownMenu
          align="end"
          items={menu}
          label={t('status.more')}
          trigger={({ toggle, open }) => (
            <IconButton tonal size="lg" icon="more" label={t('status.more')} active={open} aria-haspopup="menu" aria-expanded={open} onClick={toggle} />
          )}
        />
      )}
      <FollowButton account={account} rel={rel} />
    </>
  );
}
