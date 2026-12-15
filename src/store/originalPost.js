// A post's original address, for addresses of this app that get shared: visitors who are not
// signed in are sent to it, and the compose form puts it in place of this app's address.
import { createClient } from '../api/client.js';
import { serverOrigin, pathServerHost, originalUrl, postOfAppUrl } from '../lib/router.js';
import { httpUrl } from '../lib/html.js';
import { api, isGuest, readInstance } from './session.js';
import { statuses } from './entities.js';

const publicClient = (origin) => createClient({ origin });

function originOf(url) {
  try { return new URL(url).origin; } catch { return null; }
}

/**
 * Where to send a visitor who opens a post of this app (see postOfPath), or null to stay.
 * Only servers that answer as Mastodon servers are sent to, so this app cannot be used to
 * forward people to any address. makeClient(origin) is replaceable for tests.
 */
export async function visitorTarget(post, makeClient = publicClient) {
  if (!post) return null;
  const origin = post.url ? originOf(post.url) : serverOrigin(post.server);
  if (!origin) return null;
  const client = makeClient(origin);
  try { await readInstance(client); } catch { return null; }
  if (post.url) return httpUrl(post.url) || null;
  const status = await client.get(`/api/v1/statuses/${encodeURIComponent(post.statusId)}`).catch(() => null);
  return httpUrl(status?.url) || httpUrl(originalUrl(post)) || null;
}

/** The original address of a post of this app, for the compose form; null when unknown. */
export async function originalUrlOf(post) {
  if (post.url) return httpUrl(post.url) || null;
  const own = !isGuest() && post.server === pathServerHost();
  const cached = own ? statuses.get(post.statusId) : null;
  const status = cached || await (own ? api() : publicClient(serverOrigin(post.server)))
    .get(`/api/v1/statuses/${encodeURIComponent(post.statusId)}`)
    .catch(() => null);
  return httpUrl(status?.url) || null;
}

// Addresses in typed text; closing punctuation right after one is not part of it.
const URL_IN_TEXT = /https?:\/\/[^\s<>"]+/g;
const TRAILING = /[.,;:!?'")\]}」』）、。，！？]+$/;

/** This app's post addresses in a text, each once. */
export function appPostUrlsIn(text) {
  const found = (text || '').match(URL_IN_TEXT) || [];
  return [...new Set(found.map((u) => u.replace(TRAILING, '')).filter((u) => postOfAppUrl(u)))];
}

/**
 * Put each post's original address in place of this app's address for it. Addresses in keep
 * (the writer undid the change) and ones whose post cannot be read stay as they are.
 * Returns { text, replaced: [[appUrl, originalUrl]] }.
 */
export async function replaceAppPostUrls(text, { keep = [], lookup = originalUrlOf } = {}) {
  const urls = appPostUrlsIn(text).filter((u) => !keep.includes(u));
  const pairs = await Promise.all(urls.map(async (u) => [u, await lookup(postOfAppUrl(u)).catch(() => null)]));
  let out = text;
  const replaced = [];
  // Longest first, so an address that starts another one does not break it.
  pairs.sort((a, b) => b[0].length - a[0].length).forEach(([u, original]) => {
    if (!original || !out.includes(u)) return;
    out = out.split(u).join(original);
    replaced.push([u, original]);
  });
  return { text: out, replaced };
}
