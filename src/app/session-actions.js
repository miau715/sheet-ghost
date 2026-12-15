import { loadSession, logout } from '../api/auth.js';
import { endSession } from '../store/session.js';

export async function signOut() {
  const session = loadSession();
  if (session) await logout(session);
  endSession();
  // Start again from a clean page: posts, notifications and other data of the account that
  // signed out are kept in memory by many stores, and must not show for the next one.
  history.replaceState(null, '', location.pathname + location.search);
  location.reload();
}
