import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { testPool, resetDatabase, snapshotDatabase, ACCOUNTS } from './helpers.js';

const pool = testPool();
after(() => pool.end());

test('seed: the schema is a file in the repository', () => {
  const file = fileURLToPath(new URL('../src/db/schema.sql', import.meta.url));
  assert.ok(fs.existsSync(file), 'server/src/db/schema.sql must exist');
  assert.match(fs.readFileSync(file, 'utf8'), /create table/i);
});

test('seed: an empty database gets the tables and the starting data', async () => {
  await pool.query('drop schema public cascade');
  await pool.query('create schema public');
  await resetDatabase(pool);
  const users = (await pool.query('select id, role from users')).rows;
  for (const a of Object.values(ACCOUNTS)) {
    const u = users.find((x) => x.id === a.id);
    assert.ok(u, `${a.id} is in users`);
    assert.equal(u.role, a.role);
  }
});

test('seed: running it again on a seeded database gives the same state', async () => {
  await resetDatabase(pool);
  const first = await snapshotDatabase(pool);
  assert.ok(Object.keys(first).length >= 8, 'the schema has the tables of the whole contract');
  await resetDatabase(pool);
  const second = await snapshotDatabase(pool);
  assert.deepEqual(second, first);
});
