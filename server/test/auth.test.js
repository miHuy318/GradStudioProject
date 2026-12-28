import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { ACCOUNTS, SECRET, b64, resetDatabase, sign, startApp, testPool } from './helpers.js';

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

const login = (body) => t.request('POST', '/api/auth/login', { body });

test('auth: every demo account signs in and gets its role', async () => {
  for (const [name, a] of Object.entries(ACCOUNTS)) {
    const r = await login({ email: a.email, password: a.password });
    assert.equal(r.status, 200, name);
    assert.equal(r.json.user.id, a.id, name);
    assert.equal(r.json.user.role, a.role, name);
    assert.equal(typeof r.json.user.name, 'string');
  }
});

test('auth: the token is a JWT signed with JWT_SECRET that expires within 24 hours', async () => {
  const r = await login({ email: ACCOUNTS.linh.email, password: ACCOUNTS.linh.password });
  assert.equal(r.status, 200);
  const payload = jwt.verify(r.json.token, SECRET, { algorithms: ['HS256'] });
  const now = Math.floor(Date.now() / 1000);
  assert.ok(payload.exp > now, 'exp is in the future');
  assert.ok(payload.exp - now <= 24 * 3600, 'exp is no more than 24 hours ahead');
  assert.equal(payload.role, 'customer');
  assert.equal(payload.sub, 'u-linh');
});

test('auth: a wrong password and an unknown e-mail get the same answer', async () => {
  const wrong = await login({ email: ACCOUNTS.linh.email, password: 'not-the-password' });
  const unknown = await login({ email: 'nobody@gradstudio.test', password: 'not-the-password' });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(wrong.json.error.code, 'invalid_credentials');
  assert.deepEqual(unknown.json, wrong.json);
});

test('auth: a bad body gets 400 with a message for each wrong field', async () => {
  let r = await login({ email: '', password: '' });
  assert.equal(r.status, 400);
  assert.equal(r.json.error.code, 'validation_failed');
  assert.ok(r.json.error.fields.email && r.json.error.fields.password);

  r = await login({});
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.email && r.json.error.fields.password);

  r = await login({ email: 123, password: ['x'] });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.email && r.json.error.fields.password);

  r = await login({ email: 'not-an-email', password: 'x' });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.email);
  assert.equal(r.json.error.fields.password, undefined);

  r = await login({ email: ACCOUNTS.linh.email, password: 'x'.repeat(101) });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.password);
});

test('auth: a field that is not in the contract is refused, so a role in the body is ignored', async () => {
  const r = await login({ email: ACCOUNTS.linh.email, password: ACCOUNTS.linh.password, role: 'superadmin' });
  assert.equal(r.status, 400);
  assert.equal(r.json.error.code, 'validation_failed');
  assert.ok(r.json.error.fields.role);
  assert.equal(r.json.token, undefined);
});

test('auth: broken JSON gets 400 on the field body, not 500', async () => {
  const r = await t.request('POST', '/api/auth/login', { raw: '{"email": "linh@' });
  assert.equal(r.status, 400);
  assert.equal(r.json.error.code, 'validation_failed');
  assert.ok(r.json.error.fields.body);
  const arr = await t.request('POST', '/api/auth/login', { raw: '[1, 2]' });
  assert.equal(arr.status, 400);
  assert.ok(arr.json.error.fields.body);
});

test('S1 sign-in fields with SQL and operator strings fail the sign-in and never answer 500', async () => {
  const bad = ["' OR '1'='1", "'; DROP TABLE users; --", `${ACCOUNTS.linh.email}' --`, "x' OR role='admin' --"];
  for (const s of bad) {
    for (const body of [
      { email: s, password: s },
      { email: s, password: ACCOUNTS.linh.password },
      { email: ACCOUNTS.linh.email, password: s },
    ]) {
      const r = await login(body);
      assert.ok(r.status === 400 || r.status === 401, `${JSON.stringify(body)} answered ${r.status}`);
      assert.equal(r.json.token, undefined);
    }
  }
  for (const body of [
    { email: { $ne: null }, password: { $ne: null } },
    { email: ACCOUNTS.linh.email, password: { $gt: '' } },
  ]) {
    const r = await login(body);
    assert.equal(r.status, 400);
    assert.equal(r.json.token, undefined);
  }
  // The table is still there and the real account still signs in.
  const ok = await login({ email: ACCOUNTS.linh.email, password: ACCOUNTS.linh.password });
  assert.equal(ok.status, 200);
});

test('auth: me returns the signed-in user for a valid token', async () => {
  const token = await t.login('thao');
  const r = await t.request('GET', '/api/auth/me', { token });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, { user: { id: 'u-thao', name: 'Thảo', role: 'admin' } });
});

test('auth: me answers 401 for a token the server must refuse', async () => {
  const good = await t.login('linh');
  const [h, p, s] = good.split('.');
  const claims = JSON.parse(Buffer.from(p, 'base64url').toString());
  const refused = {
    'no token': undefined,
    'not a token': 'not-a-token',
    'signed with another secret': sign({ sub: 'u-linh', role: 'customer' }, 'wrong-secret', { expiresIn: '1h' }),
    'alg none': `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: 'u-thao', role: 'admin' })}.`,
    expired: sign({ sub: 'u-linh', role: 'customer', exp: Math.floor(Date.now() / 1000) - 60 }),
    'edited payload': `${h}.${b64({ ...claims, sub: 'u-superadmin', role: 'superadmin' })}.${s}`,
  };
  for (const [what, token] of Object.entries(refused)) {
    const r = await t.request('GET', '/api/auth/me', { token });
    assert.equal(r.status, 401, what);
    assert.equal(r.json.error.code, 'unauthenticated', what);
  }
});

test('auth: a role calling an endpoint of another role gets 403, no token gets 401', async () => {
  const none = await t.request('GET', '/api/admins');
  assert.equal(none.status, 401);
  for (const who of ['linh', 'customer2', 'thao', 'mai', 'tuan', 'staff3']) {
    const r = await t.request('GET', '/api/admins', { token: await t.login(who) });
    assert.equal(r.status, 403, who);
    assert.equal(r.json.error.code, 'forbidden', who);
  }
  const ok = await t.request('GET', '/api/admins', { token: await t.login('superadmin') });
  assert.equal(ok.status, 200);
  assert.ok(Array.isArray(ok.json));
  const thao = ok.json.find((a) => a.id === 'u-thao');
  assert.ok(thao, 'Thảo is in the list');
  assert.deepEqual(Object.keys(thao).sort(), ['createdAt', 'email', 'id', 'name']);
});

test('auth: passwords are stored hashed, never as text', async () => {
  const rows = (await pool.query('select * from users')).rows;
  const everything = JSON.stringify(rows);
  for (const a of Object.values(ACCOUNTS)) {
    assert.ok(!everything.includes(a.password), `the password of ${a.id} is not stored as text`);
    const row = rows.find((r) => r.id === a.id);
    assert.match(row.password_hash, /^\$2[aby]\$/);
    assert.ok(await bcrypt.compare(a.password, row.password_hash), `${a.id} hash matches its password`);
  }
});
