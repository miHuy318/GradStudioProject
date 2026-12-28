import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { resetDatabase, startApp, testPool } from './helpers.js';

const pool = testPool();
let t;
before(async () => {
  await resetDatabase(pool);
  t = await startApp({ pool });
});
after(async () => {
  await t.close();
  await pool.end();
});

// docs/api/README.md: timestamps are ISO 8601 with an offset (2026-10-20T17:20:00+07:00).
const STAMP = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+07:00$/;

test('format: createdAt of GET /api/admins carries the +07:00 offset', async () => {
  const r = await t.request('GET', '/api/admins', { token: await t.login('superadmin') });
  assert.equal(r.status, 200);
  assert.ok(r.json.length >= 1);
  for (const a of r.json) assert.match(a.createdAt, STAMP);
});

test('format: sentAt and updatedAt of the chat carry the +07:00 offset', async () => {
  const thao = await t.login('thao');
  const list = await t.request('GET', '/api/conversations', { token: thao });
  assert.equal(list.status, 200);
  for (const c of list.json) {
    assert.match(c.updatedAt, STAMP);
    assert.match(c.lastMessage.sentAt, STAMP);
  }
  const detail = await t.request('GET', '/api/conversations/c-1001', { token: thao });
  for (const m of detail.json.messages) assert.match(m.sentAt, STAMP);
  assert.equal(detail.json.messages[0].sentAt, '2026-10-20T17:20:00+07:00');
});
