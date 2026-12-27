// Feedback Worker shared by several sites (Sheet Ghost first): receives a report from a site,
// checks the Turnstile token, and emails it through Cloudflare Email Routing. The site is
// told apart by the browser's Origin, which must be listed in PROJECTS. It keeps nothing: no
// storage, no logs of the content, and the sender's IP address is only passed to Turnstile
// for its check.
//
// Settings (wrangler.toml / Cloudflare dashboard):
//   PROJECTS          origin → { name, to? } of each site, e.g.
//                     { "https://sheet-ghost.sksp.diy": { "name": "Sheet Ghost" } }
//   MAIL_FROM         sender address on the domain with Email Routing, e.g. feedback@sksp.diy
//   MAIL_TO           the default recipient: a verified destination address of Email Routing
//   TURNSTILE_SECRET  (secret) Turnstile secret key
//   MAIL              send_email binding
import { EmailMessage } from 'cloudflare:email';
import { parseReport, projectFor, rawEmail, reportText, turnstilePassed } from './feedback.js';

const TURNSTILE_VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

const BODY_MAX = 20000; // bytes

/** The request body as text, or null once it passes BODY_MAX (whatever Content-Length says). */
async function readBody(request) {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > BODY_MAX) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { all.set(c, at); at += c.byteLength; }
  return new TextDecoder().decode(all);
}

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

async function verifyTurnstile(token, ip, secret, origin) {
  const form = new FormData();
  form.append('secret', secret);
  form.append('response', token);
  if (ip) form.append('remoteip', ip);
  const res = await fetch(TURNSTILE_VERIFY, { method: 'POST', body: form });
  const data = await res.json().catch(() => ({}));
  return turnstilePassed(data, origin);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const project = projectFor(env.PROJECTS, origin);
    if (!project) return respond(403, null, { error: 'origin' });
    if (request.method === 'OPTIONS') return respond(204, origin);
    if (request.method !== 'POST') return respond(405, origin, { error: 'method' });

    if (Number(request.headers.get('Content-Length') || 0) > BODY_MAX) return respond(413, origin, { error: 'size' });
    const text = await readBody(request);
    if (text === null) return respond(413, origin, { error: 'size' });
    let json = null;
    try { json = JSON.parse(text); } catch { /* not JSON: invalid below */ }
    const report = parseReport(json);
    if (!report) return respond(400, origin, { error: 'invalid' });

    if (!(await verifyTurnstile(report.token, request.headers.get('CF-Connecting-IP'), env.TURNSTILE_SECRET, origin))) {
      return respond(403, origin, { error: 'verify' });
    }

    const to = project.to || env.MAIL_TO;
    const { subject, body } = reportText(report, project.name);
    const raw = rawEmail({ from: env.MAIL_FROM, fromName: project.name, to, subject, body, replyTo: report.contact });
    try {
      await env.MAIL.send(new EmailMessage(env.MAIL_FROM, to, raw));
    } catch (e) {
      // Only the reason, never the report itself (wrangler tail / Workers logs).
      console.error('mail failed:', e?.message);
      return respond(502, origin, { error: 'mail' });
    }
    return respond(200, origin, { ok: true });
  },
};
