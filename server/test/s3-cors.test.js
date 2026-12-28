import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startApp } from './helpers.js';

const ATTACKER = 'http://attacker.example';
const ALLOWED = 'http://localhost:5173';
const srcDir = fileURLToPath(new URL('../src', import.meta.url));

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? sourceFiles(p) : p.endsWith('.js') ? [p] : [];
  });
}

test('S3 another origin gets no CORS permission; only the origin in CORS_ORIGIN is allowed', async () => {
  // With no CORS_ORIGIN, nobody is allowed (the Vite proxy needs no CORS).
  const closed = await startApp({});
  after(() => closed.close());
  for (const [method, headers] of [
    ['GET', { Origin: ATTACKER }],
    ['OPTIONS', { Origin: ATTACKER, 'Access-Control-Request-Method': 'POST' }],
  ]) {
    const r = await closed.request(method, '/api/auth/me', { headers });
    assert.equal(r.headers.get('access-control-allow-origin'), null, `${method} with no CORS_ORIGIN`);
  }

  // With CORS_ORIGIN set, exactly that origin is answered; it is never * and never an echo.
  const open = await startApp({ corsOrigin: ALLOWED });
  after(() => open.close());
  const okay = await open.request('GET', '/api/auth/me', { headers: { Origin: ALLOWED } });
  assert.equal(okay.headers.get('access-control-allow-origin'), ALLOWED);
  const bad = await open.request('GET', '/api/auth/me', { headers: { Origin: ATTACKER } });
  assert.equal(bad.headers.get('access-control-allow-origin'), null);
  const pre = await open.request('OPTIONS', '/api/auth/me', {
    headers: { Origin: ATTACKER, 'Access-Control-Request-Method': 'GET' },
  });
  assert.equal(pre.headers.get('access-control-allow-origin'), null);
});

test('S3 the code has no cors() with no options and no wildcard origin', () => {
  for (const f of sourceFiles(srcDir)) {
    const text = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(text, /\bcors\(\s*\)/, `${f} calls cors() with no options`);
    assert.doesNotMatch(text, /allow-origin['"`]?\s*,\s*['"`]\*/i, `${f} allows every origin`);
    assert.doesNotMatch(text, /origin\s*:\s*(true|['"`]\*['"`])/, `${f} allows every origin`);
  }
});
