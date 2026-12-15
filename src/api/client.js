// Thin wrapper around fetch for the Mastodon REST API.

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

export function createClient({ origin, token }) {
  async function request(method, path, { params, body, form, signal, headers: extraHeaders } = {}) {
    const url = path.startsWith('http') ? path : `${origin}${path}${buildQuery(params)}`;
    // Absolute URLs come from the server's Link headers (pagination): the token goes only to
    // the server it belongs to.
    if (path.startsWith('http') && new URL(path).origin !== origin) throw new ApiError('Cross-origin URL', 0, null);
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
