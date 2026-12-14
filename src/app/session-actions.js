import { loadSession, logout } from '../api/auth.js';
import { endSession } from '../store/session.js';
import { navigate } from '../lib/router.js';

export async function signOut() {
  const session = loadSession();
  if (session) await logout(session);
  endSession();
  navigate('/home', { replace: true });
}
