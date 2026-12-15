// Recent searches, kept in this browser for each signed-in account, newest first.
import { createStore } from '../lib/store.js';
import { sessionStore } from './session.js';

const KEY = 'sg.recentSearches';
export const RECENT_MAX = 5;

function readAll() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

/** Whose searches: the signed-in account on its server; none for guests. */
function owner() {
  const { client, me } = sessionStore.get();
  return me && client ? `${client.origin}|${me.id}` : null;
}

export const recentSearches = createStore([]);

/** Read the signed-in account's searches into the store. */
export function loadRecentSearches() {
  const who = owner();
  recentSearches.set(who ? (readAll()[who] || []).slice(0, RECENT_MAX) : []);
}

function save(list) {
  const who = owner();
  if (!who) return;
  const all = readAll();
  all[who] = list;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* full or blocked: kept for this visit */ }
  recentSearches.set(list);
}

export function addRecentSearch(query) {
  const q = query.trim();
  if (!q) return;
  save([q, ...recentSearches.get().filter((x) => x !== q)].slice(0, RECENT_MAX));
}

export function removeRecentSearch(query) {
  save(recentSearches.get().filter((x) => x !== query));
}
