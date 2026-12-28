import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.js';

test('errors: a path that is not in the contract gets 404 in the one error shape', async () => {
  const t = await startApp({});
  after(() => t.close());
  for (const [method, path] of [
    ['GET', '/api/nope'],
    ['POST', '/api/auth/nope'],
    ['GET', '/api/bookings/GS-1/extra/deep'],
  ]) {
    const r = await t.request(method, path);
    assert.equal(r.status, 404, `${method} ${path}`);
    assert.equal(r.json.error.code, 'not_found');
    assert.equal(typeof r.json.error.message, 'string');
    assert.equal(r.json.error.fields, undefined);
  }
});

test('errors: a failure inside the server answers 500 server_error and shows no stack or internals', async () => {
  const broken = {
    query: async () => {
      throw new Error('boom: connection to postgres://secret@db failed at /srv/app/src/db/pool.js:12');
    },
  };
  const t = await startApp({ pool: broken });
  after(() => t.close());
  const r = await t.request('POST', '/api/auth/login', {
    body: { email: 'linh@gradstudio.test', password: 'linh-demo' },
  });
  assert.equal(r.status, 500);
  assert.equal(r.json.error.code, 'server_error');
  assert.equal(typeof r.json.error.message, 'string');
  assert.doesNotMatch(r.text, /boom|postgres:|\.js|stack|at \//i);
});
