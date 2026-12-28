import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { resetDatabase, startApp, testPool } from './helpers.js';

const pool = testPool();
let t;
let superadmin, thao, linh, mai;
before(async () => {
  await resetDatabase(pool);
  t = await startApp({ pool });
  [superadmin, thao, linh, mai] = await Promise.all(['superadmin', 'thao', 'linh', 'mai'].map((n) => t.login(n)));
});
after(async () => {
  await t.close();
  await pool.end();
});

const req = (method, path, body, token) =>
  t.request(method, path, { token: token === null ? undefined : (token ?? superadmin), body });
const NOT_SUPER = { error: { code: 'forbidden', message: 'Chỉ superadmin mới quản lý tài khoản admin.' } };
const good = { name: 'Hạnh', email: 'hanh@gradstudio.test', password: 'hanh-demo-1' };

test('S4 only the superadmin lists or creates admins, and settings are theirs too', async () => {
  const calls = [
    ['GET', '/api/admins'],
    ['POST', '/api/admins', good],
    ['GET', '/api/settings'],
    ['PUT', '/api/settings', { openingHours: { open: '08:00', close: '18:00' }, reminderLeadHours: 24 }],
  ];
  for (const [method, path, body] of calls) {
    for (const token of [thao, linh, mai]) {
      const r = await req(method, path, body, token);
      assert.equal(r.status, 403, `${method} ${path}`);
      assert.equal(r.json.error.code, 'forbidden');
    }
    assert.equal((await req(method, path, body, null)).status, 401, `${method} ${path} without a token`);
  }
  assert.deepEqual((await req('GET', '/api/admins', undefined, thao)).json, NOT_SUPER);
  assert.equal(
    (await pool.query("select count(*)::int as n from users where email = 'hanh@gradstudio.test'")).rows[0].n,
    0,
    'a refused request creates nothing',
  );
});

test('G11 the list starts with the seeded admin', async () => {
  const r = await req('GET', '/api/admins');
  assert.equal(r.status, 200);
  assert.deepEqual(
    r.json.map(({ createdAt, ...x }) => x),
    [{ id: 'u-thao', name: 'Thảo', email: 'thao@gradstudio.test' }],
  );
  assert.match(r.json[0].createdAt, /\+07:00$/);
});

test('G11 a wrong body is refused with a message on each wrong field, and nothing is created', async () => {
  const empty = await req('POST', '/api/admins', { name: '', email: '', password: '' });
  assert.equal(empty.status, 400);
  assert.deepEqual(empty.json.error.fields, {
    name: 'Nhập họ tên.',
    email: 'Nhập e-mail.',
    password: 'Nhập mật khẩu từ 8 ký tự.',
  });
  const cases = [
    [{ ...good, name: 'x'.repeat(101) }, 'name'],
    [{ ...good, name: 5 }, 'name'],
    [{ ...good, email: 'not-an-email' }, 'email'],
    [{ ...good, email: `${'a'.repeat(250)}@x.vn` }, 'email'],
    [{ ...good, email: "x'; drop table users; --@a.vn" }, 'email'],
    [{ ...good, password: '1234567' }, 'password'],
    [{ ...good, password: 'p'.repeat(101) }, 'password'],
    [{ ...good, password: 12345678 }, 'password'],
    [{ ...good, role: 'superadmin' }, 'role'],
    [{ ...good, id: 'u-evil' }, 'id'],
  ];
  for (const [body, field] of cases) {
    const r = await req('POST', '/api/admins', body);
    assert.equal(r.status, 400, field);
    assert.ok(r.json.error.fields[field], field);
  }
  assert.equal((await pool.query('select count(*)::int as n from users')).rows[0].n, 11);
});

test('G11 a new admin can sign in at once, with the role the server gave, and the password is stored hashed', async () => {
  const r = await req('POST', '/api/admins', good);
  assert.equal(r.status, 201, r.text);
  assert.deepEqual(Object.keys(r.json).sort(), ['createdAt', 'email', 'id', 'name']);
  assert.deepEqual(
    { id: r.json.id, name: r.json.name, email: r.json.email },
    { id: 'u-hanh', name: 'Hạnh', email: 'hanh@gradstudio.test' },
  );
  assert.match(r.json.createdAt, /\+07:00$/);
  assert.ok(!r.text.includes('hanh-demo-1') && !/password|hash/i.test(r.text));

  const row = (await pool.query("select role, password_hash from users where id = 'u-hanh'")).rows[0];
  assert.equal(row.role, 'admin');
  assert.match(row.password_hash, /^\$2[aby]\$/);
  assert.ok(!row.password_hash.includes('hanh-demo-1'));

  const login = await t.request('POST', '/api/auth/login', {
    body: { email: 'hanh@gradstudio.test', password: 'hanh-demo-1' },
  });
  assert.equal(login.status, 200);
  assert.equal(login.json.user.role, 'admin');
  assert.equal(
    (await req('GET', '/api/bookings', undefined, login.json.token)).status,
    200,
    'an admin can use the admin pages',
  );
  assert.equal((await req('GET', '/api/admins', undefined, login.json.token)).status, 403, 'and cannot manage admins');
  assert.deepEqual(
    (await req('GET', '/api/admins')).json.map((a) => a.id),
    ['u-thao', 'u-hanh'],
  );
});

test('G11 an e-mail that is used (in any case) gets 409, and two admins with one name get two ids', async () => {
  for (const email of [
    'hanh@gradstudio.test',
    'HANH@GradStudio.test',
    ' hanh@gradstudio.test ',
    'linh@gradstudio.test',
  ]) {
    const r = await req('POST', '/api/admins', { ...good, email });
    assert.equal(r.status, 409, email);
    assert.deepEqual(r.json, { error: { code: 'already_exists', message: 'E-mail này đã có tài khoản.' } });
  }
  const second = await req('POST', '/api/admins', { ...good, email: 'hanh2@gradstudio.test' });
  assert.equal(second.status, 201);
  assert.notEqual(second.json.id, 'u-hanh');
  assert.match(second.json.id, /^u-hanh-?\w*$/);
});

test('G11 the settings are shown and replaced, and a wrong body changes nothing', async () => {
  assert.deepEqual((await req('GET', '/api/settings')).json, {
    openingHours: { open: '08:00', close: '18:00' },
    reminderLeadHours: 24,
  });
  const wrong = [
    [{ openingHours: { open: '18:00', close: '08:00' }, reminderLeadHours: 24 }, 'openingHours.close'],
    [{ openingHours: { open: '08:00', close: '08:00' }, reminderLeadHours: 24 }, 'openingHours.close'],
    [{ openingHours: { open: '8h', close: '18:00' }, reminderLeadHours: 24 }, 'openingHours.open'],
    [{ openingHours: { open: '08:00', close: '25:00' }, reminderLeadHours: 24 }, 'openingHours.close'],
    [{ openingHours: { open: '08:00', close: '18:00' }, reminderLeadHours: 0 }, 'reminderLeadHours'],
    [{ openingHours: { open: '08:00', close: '18:00' }, reminderLeadHours: 169 }, 'reminderLeadHours'],
    [{ openingHours: { open: '08:00', close: '18:00' }, reminderLeadHours: 2.5 }, 'reminderLeadHours'],
    [{ openingHours: { open: '08:00', close: '18:00' }, reminderLeadHours: '24' }, 'reminderLeadHours'],
    [{ openingHours: { open: '08:00', close: '18:00' } }, 'reminderLeadHours'],
    [{ reminderLeadHours: 24 }, 'openingHours'],
    [{ openingHours: { open: '08:00', close: '18:00' }, reminderLeadHours: 24, secret: 1 }, 'secret'],
  ];
  for (const [body, field] of wrong) {
    const r = await req('PUT', '/api/settings', body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.ok(r.json.error.fields[field], field);
  }
  assert.deepEqual((await req('GET', '/api/settings')).json, {
    openingHours: { open: '08:00', close: '18:00' },
    reminderLeadHours: 24,
  });
});

test('G11 new settings count at once: the opening hours in the clash check, and the lead time is stored', async () => {
  const slot = { kind: 'shoot', staffId: 'u-tuan', roomId: 'room-b', start: '18:00', end: '19:00' };
  const closed = await req('POST', '/api/schedule/check', { date: '2026-11-30', slots: [slot] }, thao);
  assert.equal(closed.json.clash, true, 'closed at 18:00 before the change');

  const put = await req('PUT', '/api/settings', {
    openingHours: { open: '08:00', close: '19:00' },
    reminderLeadHours: 48,
  });
  assert.equal(put.status, 200);
  assert.deepEqual(put.json, { openingHours: { open: '08:00', close: '19:00' }, reminderLeadHours: 48 });
  assert.deepEqual((await req('GET', '/api/settings')).json, put.json);
  const open = await req('POST', '/api/schedule/check', { date: '2026-11-30', slots: [slot] }, thao);
  assert.equal(open.json.clash, false, 'open until 19:00 after the change');
  assert.equal((await pool.query("select value from settings where key = 'reminderLeadHours'")).rows[0].value, 48);
});
