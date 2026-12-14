// Hashtags the user follows, shared by the sidebar, the hashtag column and the followed-tags list.
import { createStore } from '../lib/store.js';
import { api } from './session.js';

export const followedTags = createStore(null); // null = not loaded yet

export async function loadFollowedTags() {
  const all = [];
  let page = await api().page('/api/v1/followed_tags', { limit: 200 });
  all.push(...page.data);
  // Follow pagination a few pages at most; the sidebar only needs the names.
  for (let i = 0; i < 4 && page.links.next; i++) {
    page = await api().page(page.links.next);
    all.push(...page.data);
  }
  followedTags.set(all);
}

/** Called after following / unfollowing a tag so every view stays in sync. */
export function setTagFollowed(tag, following) {
  followedTags.set((list) => {
    if (!list) return list;
    const rest = list.filter((x) => x.name.toLowerCase() !== tag.name.toLowerCase());
    return following ? [...rest, tag].sort((a, b) => a.name.localeCompare(b.name)) : rest;
  });
}
