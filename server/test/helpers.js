import { createApp } from '../src/app.js';

// Starts the app on a free port and returns a small client for real HTTP requests.
//   const t = await startApp();  const r = await t.request('POST', '/api/auth/login', { body });
//   await t.close();
export async function startApp(deps = {}) {
  const app = createApp(deps);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://localhost:${server.address().port}`;

  async function request(method, path, { token, body, raw, headers = {} } = {}) {
    const h = { ...headers };
    if (token) h.Authorization = `Bearer ${token}`;
    let payload;
    if (raw !== undefined) {
      payload = raw;
      h['Content-Type'] = h['Content-Type'] || 'application/json';
    } else if (body !== undefined) {
      payload = JSON.stringify(body);
      h['Content-Type'] = 'application/json';
    }
    const res = await fetch(base + path, { method, headers: h, body: payload });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* not JSON */
    }
    return { status: res.status, headers: res.headers, text, json };
  }

  return { base, request, close: () => new Promise((resolve) => server.close(resolve)) };
}