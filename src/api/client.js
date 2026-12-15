// Thin wrapper around fetch for the Mastodon REST API.

import { t, locale } from '../lib/i18n.js';

export class ApiError extends Error {
  constructor(message, status, body) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

/** Parse an RFC 8288 Link header into { next, prev } URLs. */
export function parseLinkHeader(header) {
  const links = {};
  if (!header) return links;
  for (const part of header.split(',')) {
    const m = part.match(/<([^>]+)>\s*;\s*rel="?([^";]+)"?/);
    if (m) links[m[2]] = m[1];
  }
  return links;
}

export function buildQuery(params) {
  if (!params) return '';
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) value.forEach((v) => qs.append(`${key}[]`, v));
    else qs.append(key, String(value));
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

const RATE_LIMIT_FALLBACK = 60 * 1000; // when the server does not say when the limit resets
const RATE_LIMIT_MAX = 30 * 60 * 1000;

function rateLimitError(until) {
  const time = new Date(until).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  const err = new ApiError(t('error.rateLimited', { time }), 429, null);
  err.retryAt = until;
  return err;
}

export function createClient({ origin, token }) {
  // After the server answers "too many requests", nothing more is sent until its limit resets,
  // so that automatic loading (scrolling, reconnecting) does not keep the limit hit.
  let blockedUntil = 0;

  async function request(method, path, { params, body, form, signal, headers: extraHeaders } = {}) {
    const url = path.startsWith('http') ? path : `${origin}${path}${buildQuery(params)}`;
    // Absolute URLs come from the server's Link headers (pagination): the token goes only to
    // the server it belongs to.
    if (path.startsWith('http') && new URL(path).origin !== origin) throw new ApiError('Cross-origin URL', 0, null);
    if (Date.now() < blockedUntil) throw rateLimitError(blockedUntil);
    const headers = { ...extraHeaders };
    if (token) headers.Authorization = `Bearer ${token}`;
    let payload;
    if (form) {
      payload = form; // FormData: let the browser set the content type
    } else if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const res = await fetch(url, { method, headers, body: payload, signal });
    const text = await res.text();
    let data = null;
    if (text) {
      try { data = JSON.parse(text); } catch { data = text; }
    }
    if (res.status === 429) {
      const reset = Date.parse(res.headers.get('X-RateLimit-Reset'));
      const wait = Number.isNaN(reset) ? RATE_LIMIT_FALLBACK : reset - Date.now();
      blockedUntil = Date.now() + Math.min(Math.max(wait, 0), RATE_LIMIT_MAX);
      throw rateLimitError(blockedUntil);
    }
    if (!res.ok) {
      const msg = (data && data.error) || `${res.status} ${res.statusText}`;
      throw new ApiError(msg, res.status, data);
    }
    return { data, links: parseLinkHeader(res.headers.get('Link')), status: res.status };
  }

  const get = async (path, params, opts) => (await request('GET', path, { params, ...opts })).data;
  const post = async (path, body, opts) => (await request('POST', path, { body, ...opts })).data;
  const put = async (path, body, opts) => (await request('PUT', path, { body, ...opts })).data;
  const patch = async (path, body, opts) => (await request('PATCH', path, { body, ...opts })).data;
  const del = async (path, params, opts) => (await request('DELETE', path, { params, ...opts })).data;
  /** GET that also returns pagination links. */
  const page = (path, params, opts) => request('GET', path, { params, ...opts });

  return { origin, token, request, get, post, put, patch, del, page };
}
