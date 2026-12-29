// Profile page and account lists (followers, following, follow requests, blocks, mutes, followed tags).
import { useEffect, useState } from 'preact/hooks';
import { Column, ColumnEmpty } from '../components/Column.jsx';
import { Tabs } from '../components/Tabs.jsx';
import { Button } from '../components/Button.jsx';
import { DropdownMenu } from '../components/DropdownMenu.jsx';
import { Icon } from '../components/Icon.jsx';
import { Loading } from '../components/LoadMore.jsx';
import { HashtagRow } from '../components/HashtagRow.jsx';
import { StatusCard } from '../components/StatusCard.jsx';
import { AccountHeader } from '../app/AccountHeader.jsx';
import { AccountRowActions } from '../app/AccountRowActions.jsx';
import { StatusList, AccountList, ListFrame } from './Lists.jsx';
import { MediaWall } from '../components/MediaWall.jsx';
import { usePagedList } from './usePagedList.js';
import { putAccount, putStatus, accountIdByAcct, useAccount } from '../store/entities.js';
import { api, serverAtLeast } from '../store/session.js';
import { lookupAccount, loadRelationships, accountAction, authorizeFollowRequest } from '../store/actions.js';
import { t } from '../lib/i18n.js';
import { emojifyText } from '../lib/html.js';
import { shortNumber } from '../lib/format.js';
import './AccountColumns.css';
import { accountPath } from '../lib/router.js';

/** Resolve an @acct (local or remote) to an account id, cached. */
function useAccountByAcct(acct) {
  const [id, setId] = useState(() => accountIdByAcct(acct));
  const [error, setError] = useState(null);
  useEffect(() => {
    setError(null);
    const known = accountIdByAcct(acct);
    if (known) { setId(known); return; }
    setId(null);
    lookupAccount(acct)
      .catch(() => api().get('/api/v2/search', { q: `@${acct}`, type: 'accounts', resolve: true, limit: 1 })
        .then((r) => {
          if (!r.accounts?.length) throw new Error('not found');
          return putAccount(r.accounts[0]);
        }))
      .then((a) => setId(a.id))
      .catch((e) => setError(e));
  }, [acct]);
  return { id, error };
}

function AccountFrame({ acct, frame, children, title }) {
  const { id, error } = useAccountByAcct(acct);
  const account = useAccount(id);
  useEffect(() => {
    if (!id) return;
    loadRelationships([id]).catch(() => {});
    // Refresh counts / profile.
    api().get(`/api/v1/accounts/${id}`).then(putAccount).catch(() => {});
  }, [id]);
  const name = account ? (
    <bdi dangerouslySetInnerHTML={{ __html: emojifyText(account.display_name || account.username, account.emojis) }} />
  ) : acct;
  return (
    <Column {...frame} icon="person" title={title ? title(name) : name} label={`@${acct}`}>
      {error && <ColumnEmpty>{t('account.notFound')}</ColumnEmpty>}
      {!error && !account && <Loading />}
      {account && children(account)}
    </Column>
  );
}

function PinnedStatuses({ accountId }) {
  const [ids, setIds] = useState([]);
  useEffect(() => {
    api().get(`/api/v1/accounts/${accountId}/statuses`, { pinned: true })
      .then((list) => setIds(list.map((s) => putStatus({ ...s, pinned: true }))))
      .catch(() => {});
  }, [accountId]);
  return ids.map((id) => <StatusCard key={`pin-${id}`} id={id} context="account" />);
}

function AccountMedia({ account }) {
  const list = usePagedList({ path: `/api/v1/accounts/${account.id}/statuses`, params: { only_media: true } });
  return (
    <ListFrame list={list} empty={t('account.noMedia')}>
      <MediaWall ids={list.items} />
    </ListFrame>
  );
}

/**
 * "Activity" tab of a profile (Mastodon 5): posts, with boosts and replies each
 * shown or left out from a menu above the list. Pinned posts come first.
 */
function AccountActivity({ account, initialReplies }) {
  const [boosts, setBoosts] = useState(true);
  const [replies, setReplies] = useState(initialReplies);
  const params = { exclude_reblogs: boosts ? undefined : true, exclude_replies: replies ? undefined : true };
  const list = usePagedList({ path: `/api/v1/accounts/${account.id}/statuses`, params });
  const label = t(`account.activity.${boosts ? 'boosts' : 'posts'}${replies ? 'Replies' : ''}`);
  return (
    <>
      <div class="account-activity__bar">
        <DropdownMenu
          align="start"
          items={[
            { label: t('account.activity.showBoosts'), active: boosts, onClick: () => setBoosts((v) => !v) },
            { label: t('account.activity.showReplies'), active: replies, onClick: () => setReplies((v) => !v) },
          ]}
          trigger={({ toggle, open }) => (
            <button type="button" class="account-activity__filter" aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
              {label}
              <Icon name="expand" className="icon--sm" />
            </button>
          )}
        />
      </div>
      <PinnedStatuses accountId={account.id} />
      <StatusList list={list} context="account" empty={t('account.noPosts')} />
    </>
  );
}

/** "Featured" tab: the hashtags and accounts the person features on their profile. */
function AccountFeatured({ account }) {
  const [tags, setTags] = useState(null);
  // Other people's featured accounts can be read since Mastodon 4.4.
  const canReadEndorsed = serverAtLeast('4.4');
  const endorsed = usePagedList({ path: `/api/v1/accounts/${account.id}/endorsements`, normalize: putAccount, enabled: canReadEndorsed });
  useEffect(() => {
    api().get(`/api/v1/accounts/${account.id}/featured_tags`).then(setTags).catch(() => setTags([]));
  }, [account.id]);
  useEffect(() => {
    if (endorsed.items.length) loadRelationships(endorsed.items.map((a) => a.id)).catch(() => {});
  }, [endorsed.items.length]);
  if (tags === null) return <Loading />;
  const noAccounts = !canReadEndorsed || (endorsed.loaded && endorsed.items.length === 0);
  if (tags.length === 0 && noAccounts) return <ColumnEmpty>{t('account.featuredEmpty')}</ColumnEmpty>;
  return (
    <>
      {tags.length > 0 && (
        <section>
          <h3 class="account-featured__heading">{t('account.featuredTags')}</h3>
          {tags.map((tag) => <HashtagRow key={tag.id} tag={tag} usage={t('account.featuredTagPosts', { count: shortNumber(tag.statuses_count) })} />)}
        </section>
      )}
      {!noAccounts && (
        <section>
          <h3 class="account-featured__heading">{t('account.endorsements')}</h3>
          <AccountList list={endorsed} actionsFor={(a) => <AccountRowActions account={a} />} />
        </section>
      )}
    </>
  );
}

export function AccountColumn({ column, frame }) {
  const { acct, tab = 'posts' } = column.params;
  return (
    <AccountFrame acct={acct} frame={frame}>
      {(account) => {
        const base = `#${accountPath(account)}`;
        // Activity / Media / Featured, as in Mastodon 5. "With replies" links open Activity
        // with replies shown.
        const current = tab === 'media' || tab === 'featured' ? tab : 'activity';
        return (
          <>
            <AccountHeader account={account} />
            <Tabs
              label={t('account.tabs')}
              value={current}
              tabs={[
                { value: 'activity', label: t('account.tabActivity'), href: base },
                { value: 'media', label: t('account.tabMedia'), href: `${base}/media` },
                { value: 'featured', label: t('account.tabFeatured'), href: `${base}/featured` },
              ]}
            />
            {current === 'activity' && <AccountActivity key={`${account.id}-${tab}`} account={account} initialReplies={tab === 'with_replies'} />}
            {current === 'media' && <AccountMedia key={account.id} account={account} />}
            {current === 'featured' && <AccountFeatured key={account.id} account={account} />}
          </>
        );
      }}
    </AccountFrame>
  );
}

function FollowList({ account, kind }) {
  const list = usePagedList({ path: `/api/v1/accounts/${account.id}/${kind}`, normalize: putAccount });
  useEffect(() => {
    if (list.items.length) loadRelationships(list.items.map((a) => a.id)).catch(() => {});
  }, [list.items.length]);
  return <AccountList list={list} empty={t(kind === 'followers' ? 'account.noFollowers' : 'account.noFollowing')} actionsFor={(a) => <AccountRowActions account={a} />} />;
}

export function FollowersColumn({ column, frame }) {
  const { acct, kind } = column.params;
  return (
    <AccountFrame acct={acct} frame={frame} title={(name) => <>{name} · {t(`account.${kind}`)}</>}>
      {(account) => <FollowList key={`${account.id}-${kind}`} account={account} kind={kind} />}
    </AccountFrame>
  );
}

export function FollowRequestsColumn({ frame }) {
  const list = usePagedList({ path: '/api/v1/follow_requests', normalize: putAccount });
  const respond = async (account, accept) => {
    await authorizeFollowRequest(account.id, accept);
    list.setItems((items) => items.filter((a) => a.id !== account.id));
  };
  return (
    <Column {...frame} icon="requests" title={t('column.followRequests')}>
      <AccountList
        list={list}
        empty={t('followRequests.empty')}
        actionsFor={(a) => (
          <>
            <Button size="sm" onClick={() => respond(a, true)}>{t('followRequests.accept')}</Button>
            <Button size="sm" variant="secondary" onClick={() => respond(a, false)}>{t('followRequests.reject')}</Button>
          </>
        )}
      />
    </Column>
  );
}

function makeRelationList({ path, icon, titleKey, emptyKey, undo, undoKey }) {
  return function RelationColumn({ frame }) {
    const list = usePagedList({ path, normalize: putAccount });
    const remove = async (a) => {
      await accountAction(a.id, undo);
      list.setItems((items) => items.filter((x) => x.id !== a.id));
    };
    return (
      <Column {...frame} icon={icon} title={t(titleKey)}>
        <AccountList list={list} empty={t(emptyKey)} actionsFor={(a) => <Button size="sm" variant="secondary" onClick={() => remove(a)}>{t(undoKey)}</Button>} />
      </Column>
    );
  };
}

export const BlocksColumn = makeRelationList({ path: '/api/v1/blocks', icon: 'block', titleKey: 'column.blocks', emptyKey: 'blocks.empty', undo: 'unblock', undoKey: 'account.unblock' });
export const MutesColumn = makeRelationList({ path: '/api/v1/mutes', icon: 'mute', titleKey: 'column.mutes', emptyKey: 'mutes.empty', undo: 'unmute', undoKey: 'account.unmute' });

export function FollowedTagsColumn({ frame }) {
  const list = usePagedList({ path: '/api/v1/followed_tags', normalize: (tag) => ({ ...tag, id: tag.name }) });
  return (
    <Column {...frame} icon="hashtag" title={t('column.followedTags')}>
      {list.items.map((tag) => <HashtagRow key={tag.name} tag={tag} />)}
      {list.loading && <Loading />}
      {list.loaded && !list.items.length && <ColumnEmpty>{t('followedTags.empty')}</ColumnEmpty>}
    </Column>
  );
}

