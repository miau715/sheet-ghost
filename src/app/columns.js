// Registry of column blocks. Each block can be shown from a route and (if pinnable) saved in the layout.
import { HomeColumn, PublicColumn, HashtagColumn, ListColumn, BookmarksColumn, FavouritesColumn, DirectColumn } from '../columns/TimelineColumns.jsx';
import { NotificationsColumn } from '../columns/NotificationsColumn.jsx';
import { StatusColumn, StatusAccountsColumn, StatusQuotesColumn } from '../columns/StatusColumn.jsx';
import { NotificationRequestsColumn, NotificationRequestColumn } from '../columns/NotificationRequests.jsx';
import { AccountColumn, FollowersColumn, FollowRequestsColumn, BlocksColumn, MutesColumn, FollowedTagsColumn } from '../columns/AccountColumns.jsx';
import { ExploreColumn, TrendingColumn, SearchColumn, ListsColumn, ListMembersColumn } from '../columns/ExploreColumns.jsx';
import { PublishColumn, StartColumn } from './MobileColumns.jsx';
import { LocalColumn, FederatedColumn } from './publicColumns.js';
import { RemoteColumn } from '../columns/RemoteColumn.jsx';
import { t } from '../lib/i18n.js';

export const COLUMN_TYPES = {
  home: { component: HomeColumn, pinnable: true, icon: 'home', title: () => t('column.home'), path: () => '/home' },
  notifications: { component: NotificationsColumn, pinnable: true, icon: 'notifications', title: () => t('column.notifications'), path: () => '/notifications' },
  local: { component: LocalColumn, pinnable: true, icon: 'local', title: () => t('column.local'), path: () => '/public/local' },
  federated: { component: FederatedColumn, pinnable: true, icon: 'federated', title: () => t('column.federated'), path: () => '/public' },
  direct: { component: DirectColumn, pinnable: true, icon: 'mail', title: () => t('column.direct'), path: () => '/conversations' },
  bookmarks: { component: BookmarksColumn, pinnable: true, icon: 'bookmark', title: () => t('column.bookmarks'), path: () => '/bookmarks' },
  favourites: { component: FavouritesColumn, pinnable: true, icon: 'star', title: () => t('column.favourites'), path: () => '/favourites' },
  explore: { component: ExploreColumn, pinnable: true, icon: 'explore', title: () => t('column.explore'), path: () => '/explore' },
  trending: { component: TrendingColumn, pinnable: true, icon: 'trending', title: () => t('column.trending'), path: () => '/trending' },
  hashtag: { component: HashtagColumn, pinnable: true, icon: 'hashtag', title: (p) => `#${p.tag}`, path: (p) => `/tags/${encodeURIComponent(p.tag)}` },
  list: { component: ListColumn, pinnable: true, icon: 'list', title: (p) => p.title || t('column.list'), path: (p) => `/lists/${p.listId}` },
  lists: { component: ListsColumn, pinnable: false, back: true },
  list_members: { component: ListMembersColumn, pinnable: false, back: true },
  search: { component: SearchColumn, pinnable: false },
  account: { component: AccountColumn, pinnable: false, back: true },
  followers: { component: FollowersColumn, pinnable: false, back: true },
  status: { component: StatusColumn, pinnable: false, back: true },
  status_accounts: { component: StatusAccountsColumn, pinnable: false, back: true },
  status_quotes: { component: StatusQuotesColumn, pinnable: false, back: true },
  remote: { component: RemoteColumn, pinnable: false, back: true },
  notification_requests: { component: NotificationRequestsColumn, pinnable: false, back: true },
  notification_request: { component: NotificationRequestColumn, pinnable: false, back: true },
  follow_requests: { component: FollowRequestsColumn, pinnable: false, back: true },
  blocks: { component: BlocksColumn, pinnable: false, back: true },
  mutes: { component: MutesColumn, pinnable: false, back: true },
  followed_tags: { component: FollowedTagsColumn, pinnable: false, back: true },
  publish: { component: PublishColumn, pinnable: false, back: true },
  start: { component: StartColumn, pinnable: false },
};

/** Route table: path pattern -> column type + params. Order matters (specific first). */
export const ROUTES = [
  { path: '/home', type: 'home' },
  { path: '/notifications', type: 'notifications' },
  { path: '/notifications/requests', type: 'notification_requests' },
  { path: '/notifications/requests/:requestId', type: 'notification_request' },
  { path: '/public/local', type: 'local' },
  { path: '/public', type: 'federated' },
  { path: '/conversations', type: 'direct' },
  { path: '/bookmarks', type: 'bookmarks' },
  { path: '/favourites', type: 'favourites' },
  { path: '/trending', type: 'trending' },
  { path: '/explore', type: 'explore', params: { tab: 'posts' } },
  { path: '/explore/tags', type: 'explore', params: { tab: 'tags' } },
  { path: '/explore/suggestions', type: 'explore', params: { tab: 'people' } },
  { path: '/explore/links', type: 'explore', params: { tab: 'links' } },
  { path: '/search', type: 'search' },
  { path: '/tags/:tag', type: 'hashtag' },
  { path: '/lists', type: 'lists' },
  { path: '/lists/:listId', type: 'list' },
  { path: '/lists/:listId/members', type: 'list_members' },
  { path: '/follow_requests', type: 'follow_requests' },
  { path: '/blocks', type: 'blocks' },
  { path: '/mutes', type: 'mutes' },
  { path: '/followed_tags', type: 'followed_tags' },
  { path: '/publish', type: 'publish' },
  { path: '/start', type: 'start' },
  { path: '/@:acct', type: 'account', params: { tab: 'posts' } },
  { path: '/@:acct/with_replies', type: 'account', params: { tab: 'with_replies' } },
  { path: '/@:acct/media', type: 'account', params: { tab: 'media' } },
  { path: '/@:acct/featured', type: 'account', params: { tab: 'featured' } },
  { path: '/@:acct/followers', type: 'followers', params: { kind: 'followers' } },
  { path: '/@:acct/following', type: 'followers', params: { kind: 'following' } },
  { path: '/@:acct/:statusId/reblogs', type: 'status_accounts', params: { kind: 'reblogs' } },
  { path: '/@:acct/:statusId/favourites', type: 'status_accounts', params: { kind: 'favourites' } },
  { path: '/@:acct/:statusId/quotes', type: 'status_quotes' },
  { path: '/@:acct/:statusId', type: 'status' },
];
// The same profile and post pages with the server in front ("#/mastodon.social/@bob/123"):
// handles and ids belong to that server.
ROUTES.push(...ROUTES.filter((r) => r.path.startsWith('/@')).map((r) => ({ ...r, path: `/:server${r.path}` })));
