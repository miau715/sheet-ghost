// Visit counting with Cloudflare Web Analytics: no cookies, nothing kept in the browser. Only
// loaded when the build sets VITE_CF_ANALYTICS_TOKEN (so a fork counts nothing for this
// project). Pages are told apart after the "#", which the beacon does not report, so it sees
// only that the app was opened, not which server, account or post is on screen.

const BEACON = 'https://static.cloudflareinsights.com/beacon.min.js';
const TOKEN = import.meta.env.VITE_CF_ANALYTICS_TOKEN || '';

/** Whether this build counts visits (the sign-in page then says so). */
export const analyticsEnabled = () => Boolean(TOKEN);

/**
 * Whether this page load should be counted. Not the return from signing in: its address
 * carries the one-time sign-in code (or the server's error) until the app removes it, and the
 * beacon reports the address with its query.
 */
export function shouldCount(token, search) {
  if (!token) return false;
  const query = new URLSearchParams(search);
  return !query.has('code') && !query.has('error');
}

export function startAnalytics(token = TOKEN) {
  if (!shouldCount(token, location.search)) return;
  const script = document.createElement('script');
  script.defer = true;
  script.src = BEACON;
  // spa: false — count page loads only; moving between pages changes only the "#".
  script.dataset.cfBeacon = JSON.stringify({ token, spa: false });
  document.head.append(script);
}
