// Whether the signed-in person may quote a post, from the post's quote_approval as the server
// works it out for them (Mastodon 4.5). "unknown" (a policy Mastodon does not support) counts as
// "denied", as Mastodon's own interface does.

/**
 * { can, manual } when quoting is allowed (manual: the author reviews it first), otherwise
 * { can: false, reason }: 'direct' (private mentions are never quoted), 'followers' (only
 * followers may) or 'denied'.
 */
export function quoteAbility(status) {
  if (!status || status.visibility === 'direct') return { can: false, reason: 'direct' };
  const approval = status.quote_approval;
  if (approval?.current_user === 'automatic') return { can: true, manual: false };
  if (approval?.current_user === 'manual') return { can: true, manual: true };
  const policies = [...(approval?.automatic || []), ...(approval?.manual || [])];
  return { can: false, reason: policies.includes('followers') ? 'followers' : 'denied' };
}

/**
 * Visibilities a post quoting this one may have: quoting a followers-only post (only its author
 * can) keeps the quote followers-only too; anything else leaves the choice open.
 */
export const quoteVisibilities = (quoted) => (quoted?.visibility === 'private' ? ['private'] : null);
