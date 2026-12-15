// Feedback (bug reports and wishes): sent to the developer through a small Cloudflare Worker
// (worker/), which checks a Turnstile token and emails the message. The Worker's address and
// the Turnstile site key are build settings; without them the feedback entry points are not
// shown (so a fork does not send its users' feedback to this project).
import { appearanceStore } from './appearance.js';
import { layoutStore } from './layout.js';
import { locale } from '../lib/i18n.js';

export const FEEDBACK_URL = import.meta.env.VITE_FEEDBACK_URL || '';
export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';
export const feedbackEnabled = () => Boolean(FEEDBACK_URL && TURNSTILE_SITE_KEY);

export const FEEDBACK_TYPES = ['bug', 'wish'];
/** Limits, the same as the Worker's. */
export const SUBJECT_MAX = 80;
export const MESSAGE_MAX = 5000;
export const CONTACT_MAX = 200;

/** The contact, when given, is an email address (the Worker checks the same). */
export const isEmail = (s) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s);

/* global __APP_VERSION__, __APP_BUILD__ */
const version = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
const build = typeof __APP_BUILD__ === 'string' ? __APP_BUILD__ : 'dev';

/**
 * What helps to reproduce a problem: the browser, the screen, language and the appearance and
 * layout options. Never the account, the server, or what is on screen.
 */
export function debugInfo() {
  const a = appearanceStore.get();
  const l = layoutStore.get();
  return {
    version: `${version} (${build})`,
    browser: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    window: typeof window !== 'undefined' ? `${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio}x` : '',
    language: `${a.language} → ${locale}`,
    appearance: Object.fromEntries(Object.entries(a).filter(([k]) => k !== 'v')),
    layout: {
      mode: l.mode,
      compose: l.compose,
      columns: l.columns.map((c) => c.type),
      panels: Object.fromEntries(Object.entries(l.panels).map(([k, v]) => [k, v.length])),
    },
  };
}

export class FeedbackError extends Error {}

/** Send one report. Throws FeedbackError('verify' | 'failed'). */
export async function sendFeedback({ type, subject, message, contact, debug, token }) {
  let res;
  try {
    res = await fetch(FEEDBACK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, subject, message, contact, debug, token }),
    });
  } catch {
    throw new FeedbackError('failed');
  }
  if (res.status === 403) throw new FeedbackError('verify');
  if (!res.ok) throw new FeedbackError('failed');
}
