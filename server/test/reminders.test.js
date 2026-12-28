import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { VNPAY, gatewayReturn, resetDatabase, startApp, testPool } from './helpers.js';

const pool = testPool();
let t;
let linh, khoa, thao, mai, superadmin;
before(async () => {
  await resetDatabase(pool);
  t = await startApp({ pool, vnpay: VNPAY });
  [linh, khoa, thao, mai, superadmin] = await Promise.all(
    ['linh', 'customer2', 'thao', 'mai', 'superadmin'].map((n) => t.login(n)),
  );
});
after(async () => {
  await t.close();
  await pool.end();
});

const as = (token, fallback) => (token === null ? undefined : (token ?? fallback));
const req = (method, path, body, token) => t.request(method, path, { token: as(token, thao), body });
const slot = (start, end) => ({ kind: 'shoot', staffId: 'u-tuan', roomId: 'room-b', start, end });

// A booking whose deposit is paid through the real routes, so its reminders are made by the server.
async function paidBooking(token, date, slots) {
  const c = await req('POST', '/api/conversations', { message: 'Mình muốn đặt lịch chụp.' }, token);
  await req('POST', `/api/conversations/${c.json.id}/proposals`, { date, slots });
  await req('POST', `/api/conversations/${c.json.id}/agreement`, { decision: 'agreed' }, token);
  const b = await req('POST', '/api/bookings', {
    conversationId: c.json.id,
    packageId: 'pk-grad-premium',
    shootType: 'Tốt nghiệp cá nhân',
    date,
    slots,
  });
  const p = await req('POST', `/api/bookings/${b.json.id}/payments`, { kind: 'deposit' }, token);
  const done = await req(
    'POST',
    '/api/payments/result',
    { query: gatewayReturn({ txnRef: p.json.id.replace('-', ''), amount: 540000 }) },
    token,
  );
  assert.equal(done.status, 200, done.text);
  return b.json.id;
}

test('R9 the seeded customer sees only the seeded reminder before any payment', async () => {
  const r = await req('GET', '/api/reminders', undefined, linh);
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, [
    {
      id: 'r-1',
      bookingId: 'GS-1023',
      label: 'Nhắc thanh toán 70% còn lại của booking GS-1023.',
      sendAt: '2026-10-18T09:00:00+07:00',
      channels: ['email'],
      emailStatus: 'Đã gửi',
    },
  ]);
  assert.deepEqual((await req('GET', '/api/reminders', undefined, khoa)).json, []);
});

test('R9 a paid deposit adds a reminder 24 hours (reminderLeadHours) before each slot, waiting to be sent', async () => {
  const id = await paidBooking(linh, '2026-11-10', [
    slot('09:00', '10:00'),
    { ...slot('11:00', '12:00'), kind: 'shoot' },
  ]);
  const mine = (await req('GET', '/api/reminders', undefined, linh)).json.filter((x) => x.bookingId === id);
  assert.deepEqual(mine.map((x) => x.sendAt).sort(), ['2026-11-09T09:00:00+07:00', '2026-11-09T11:00:00+07:00']);
  for (const x of mine) {
    assert.deepEqual(x.channels, ['email', 'app']);
    assert.equal(x.emailStatus, 'Chờ gửi');
    assert.match(x.label, /^Nhắc lịch chụp: Tốt nghiệp cá nhân, \d\d:00 ngày 10\/11\/2026, Phòng B\.$/);
  }
});

test('R9 a payment that is not paid makes no reminder, and a second result makes none more', async () => {
  const before = (await req('GET', '/api/reminders', undefined, linh)).json.length;
  const c = await req('POST', '/api/conversations', { message: 'Mình muốn đặt lịch chụp.' }, linh);
  await req('POST', `/api/conversations/${c.json.id}/proposals`, {
    date: '2026-11-11',
    slots: [slot('09:00', '10:00')],
  });
  await req('POST', `/api/conversations/${c.json.id}/agreement`, { decision: 'agreed' }, linh);
  const b = await req('POST', '/api/bookings', {
    conversationId: c.json.id,
    packageId: 'pk-grad-premium',
    shootType: 'Tốt nghiệp cá nhân',
    date: '2026-11-11',
    slots: [slot('09:00', '10:00')],
  });
  const p = (await req('POST', `/api/bookings/${b.json.id}/payments`, { kind: 'deposit' }, linh)).json;
  const ref = p.id.replace('-', '');
  await req(
    'POST',
    '/api/payments/result',
    { query: gatewayReturn({ txnRef: ref, amount: 540000, code: '24', status: '02' }) },
    linh,
  );
  assert.equal((await req('GET', '/api/reminders', undefined, linh)).json.length, before);

  const p2 = (await req('POST', `/api/bookings/${b.json.id}/payments`, { kind: 'deposit' }, linh)).json;
  const ok = gatewayReturn({ txnRef: p2.id.replace('-', ''), amount: 540000 });
  await req('POST', '/api/payments/result', { query: ok }, linh);
  await req('POST', '/api/payments/result', { query: ok }, linh);
  assert.equal((await req('GET', '/api/reminders', undefined, linh)).json.length, before + 1);
});

test('S4 a customer lists only their own reminders, newest send time first', async () => {
  const kh = await paidBooking(khoa, '2026-11-12', [slot('09:00', '10:00')]);
  const hers = (await req('GET', '/api/reminders', undefined, khoa)).json;
  assert.deepEqual(
    hers.map((x) => x.bookingId),
    [kh],
  );
  const mine = (await req('GET', '/api/reminders', undefined, linh)).json;
  assert.ok(mine.every((x) => x.bookingId !== kh));
  const times = mine.map((x) => x.sendAt);
  assert.deepEqual([...times].sort().reverse(), times);
  assert.equal(mine.at(-1).id, 'r-1');
});

test('S4 staff, admin and superadmin cannot list reminders, and no token gets 401', async () => {
  for (const token of [thao, mai, superadmin]) {
    const r = await req('GET', '/api/reminders', undefined, token);
    assert.equal(r.status, 403);
    assert.deepEqual(r.json, { error: { code: 'forbidden', message: 'Chỉ khách hàng mới xem được nhắc lịch.' } });
  }
  assert.equal((await req('GET', '/api/reminders', undefined, null)).status, 401);
  assert.equal((await req('GET', '/api/reminders', undefined, 'not-a-token')).status, 401);
});
