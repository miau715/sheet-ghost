// Sheet Ghost feedback Worker: receives a report from the app, checks the Turnstile token,
// and emails it through Cloudflare Email Routing. It keeps nothing: no storage, no logs of
// the content, and the sender's IP address is only passed to Turnstile for its check.
//
// Settings (wrangler.toml / Cloudflare dashboard):
//   ALLOWED_ORIGINS   comma-separated origins of the app, e.g. https://sheet-ghost.sksp.diy
//   MAIL_FROM         sender address on the domain with Email Routing, e.g. feedback@sksp.diy
//   MAIL_TO           a verified destination address of Email Routing
//   TURNSTILE_SECRET  (secret) Turnstile secret key
//   MAIL              send_email binding
import { EmailMessage } from 'cloudflare:email';
import { allowedOrigins, parseReport, rawEmail, reportText } from './feedback.js';

const TURNSTILE_VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

function respond(status, origin, body = null) {
  const headers = { 'Content-Type': 'application/json', Vary: 'Origin' };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    headers['Access-Control-Max-Age'] = '86400';
  }
  return new Response(body && JSON.stringify(body), { status, headers });
}

async function verifyTurnstile(token, ip, secret) {
  const form = new FormData();
  form.append('secret', secret);
  form.append('response', token);
  if (ip) form.append('remoteip', ip);
  const res = await fetch(TURNSTILE_VERIFY, { method: 'POST', body: form });
  const data = await res.json().catch(() => ({}));
  return data.success === true;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const allowed = origin && allowedOrigins(env.ALLOWED_ORIGINS).includes(origin) ? origin : null;
    if (!allowed) return respond(403, null, { error: 'origin' });
    if (request.method === 'OPTIONS') return respond(204, allowed);
    if (request.method !== 'POST') return respond(405, allowed, { error: 'method' });

    if (Number(request.headers.get('Content-Length') || 0) > 20000) return respond(413, allowed, { error: 'size' });
    const report = parseReport(await request.json().catch(() => null));
    if (!report) return respond(400, allowed, { error: 'invalid' });

    if (!(await verifyTurnstile(report.token, request.headers.get('CF-Connecting-IP'), env.TURNSTILE_SECRET))) {
      return respond(403, allowed, { error: 'verify' });
    }

    const { subject, body } = reportText(report);
    const raw = rawEmail({ from: env.MAIL_FROM, to: env.MAIL_TO, subject, body, replyTo: report.contact });
    try {
      await env.MAIL.send(new EmailMessage(env.MAIL_FROM, env.MAIL_TO, raw));
    } catch (e) {
      // Only the reason, never the report itself (wrangler tail / Workers logs).
      console.error('mail failed:', e?.message);
      return respond(502, allowed, { error: 'mail' });
    }
    return respond(200, allowed, { ok: true });
  },
};
