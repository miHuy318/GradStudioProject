import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { VNPAY, gatewayReturn, resetDatabase, startApp, testPool, vnpHash } from './helpers.js';

const pool = testPool();
let t;
let linh, khoa, thao, mai, tuan, superadmin;
before(async () => {
  await resetDatabase(pool);
  t = await startApp({ pool, vnpay: VNPAY });
  [linh, khoa, thao, mai, tuan, superadmin] = await Promise.all(
    ['linh', 'customer2', 'thao', 'mai', 'tuan', 'superadmin'].map((n) => t.login(n)),
  );
});
after(async () => {
  await t.close();
  await pool.end();
});

const as = (token, fallback) => (token === null ? undefined : (token ?? fallback));
const req = (method, path, body, token) => t.request(method, path, { token: as(token, thao), body });
const pay = (bookingId, body, token) => req('POST', `/api/bookings/${bookingId}/payments`, body, token ?? linh);
const report = (query, token) => req('POST', '/api/payments/result', { query }, token ?? linh);
const shoot = (staffId, roomId, start, end) => ({ kind: 'shoot', staffId, roomId, start, end });
const makeup = (staffId, start, end) => ({ kind: 'makeup', staffId, roomId: null, start, end });
const txn = (paymentId) => paymentId.replace('-', '');
const state = async (bookingId) => (await req('GET', `/api/bookings/${bookingId}`)).json;
const paymentRow = async (id) => (await pool.query('select status from payments where id = $1', [id])).rows[0];

// The whole story up to a booking waiting for its deposit: a new conversation, a proposal, the
// customer's agreement, the booking.
async function newBooking(token, date, slots) {
  const c = await req('POST', '/api/conversations', { message: 'Mình muốn đặt lịch chụp.' }, token);
  assert.equal(c.status, 201, c.text);
  const p = await req('POST', `/api/conversations/${c.json.id}/proposals`, { date, slots });
  assert.equal(p.status, 201, p.text);
  const a = await req('POST', `/api/conversations/${c.json.id}/agreement`, { decision: 'agreed' }, token);
  assert.equal(a.status, 200, a.text);
  const b = await req('POST', '/api/bookings', {
    conversationId: c.json.id,
    packageId: 'pk-grad-premium',
    shootType: 'Tốt nghiệp cá nhân',
    date,
    slots,
  });
  assert.equal(b.status, 201, b.text);
  return b.json.id;
}

const STORY = [makeup('u-mai', '13:00', '14:00'), shoot('u-tuan', 'room-b', '14:00', '16:00')];
let A; // Linh's GS-1024
let p1; // its first payment

test("G7 starting a deposit makes a pending payment; its address is VNPay's page, signed, with the booking's amount", async () => {
  A = await newBooking(linh, '2026-10-24', STORY);
  assert.equal(A, 'GS-1024');
  const r = await pay(A, { kind: 'deposit' });
  assert.equal(r.status, 201);
  p1 = r.json;
  assert.deepEqual(Object.keys(p1).sort(), ['amount', 'bookingId', 'id', 'kind', 'redirectUrl', 'status']);
  assert.deepEqual(
    { ...p1, redirectUrl: null },
    { id: 'p-3001', bookingId: 'GS-1024', kind: 'deposit', amount: 540000, status: 'pending', redirectUrl: null },
  );

  assert.ok(p1.redirectUrl.startsWith(`${VNPAY.url}?`), p1.redirectUrl);
  const params = Object.fromEntries(new URL(p1.redirectUrl).searchParams);
  assert.equal(params.vnp_TmnCode, VNPAY.tmnCode);
  assert.equal(params.vnp_Amount, '54000000');
  assert.equal(params.vnp_TxnRef, 'p3001');
  assert.equal(params.vnp_Command, 'pay');
  assert.equal(params.vnp_CurrCode, 'VND');
  assert.equal(params.vnp_ReturnUrl, VNPAY.returnUrl);
  const { vnp_SecureHash: given, ...rest } = params;
  assert.equal(given, vnpHash(rest), 'the address is signed with the gateway secret');

  const got = await req('GET', '/api/payments/p-3001', undefined, linh);
  assert.equal(got.status, 200);
  assert.deepEqual(got.json, p1);
});

test("R3 the amount of a payment is the booking's; a body that names an amount or a status is refused", async () => {
  for (const extra of [{ amount: 1 }, { status: 'succeeded' }, { bookingId: 'GS-1023' }]) {
    const r = await pay(A, { kind: 'deposit', ...extra });
    assert.equal(r.status, 400, JSON.stringify(extra));
    assert.ok(Object.keys(extra).every((k) => r.json.error.fields[k]));
  }
  const before = (await pool.query('select count(*)::int as n from payments')).rows[0].n;
  assert.equal(before, 1);
});

test('S4 only the customer of the booking starts a payment or reads one', async () => {
  for (const token of [khoa, thao, mai, superadmin]) {
    const r = await pay(A, { kind: 'deposit' }, token);
    assert.equal(r.status, 403);
    assert.equal(r.json.error.code, 'forbidden');
    assert.equal((await req('GET', '/api/payments/p-3001', undefined, token)).status, 403);
  }
  assert.equal(
    (await pay('GS-1024', { kind: 'deposit' }, thao)).json.error.message,
    'Chỉ khách hàng của booking mới thanh toán được.',
  );
  assert.equal((await req('POST', '/api/bookings/GS-1024/payments', { kind: 'deposit' }, null)).status, 401);
  assert.equal((await req('GET', '/api/payments/p-3001', undefined, null)).status, 401);
  assert.equal((await pay('GS-9999', { kind: 'deposit' })).status, 404);
  for (const id of ['p-9999', encodeURIComponent("p-3001' OR '1'='1"), '%00', 'x'.repeat(500)]) {
    const r = await req('GET', `/api/payments/${id}`, undefined, linh);
    assert.equal(r.status, 404, id);
    assert.deepEqual(r.json, { error: { code: 'not_found', message: 'Không tìm thấy giao dịch.' } });
  }
  assert.equal((await pool.query('select count(*)::int as n from payments')).rows[0].n, 1);
});

test('G7 a bad kind gets 400 on kind', async () => {
  for (const body of [{}, { kind: 'all' }, { kind: 5 }, { kind: null }, { kind: ['deposit'] }]) {
    const r = await pay('GS-1023', body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(r.json.error.fields.kind, 'Chọn cọc 30% hoặc thanh toán phần còn lại.');
  }
});

test('R8 a result that the gateway did not sign is refused, and nothing changes', async () => {
  const good = gatewayReturn({ txnRef: 'p3001', amount: 540000 });
  const cancelled = gatewayReturn({ txnRef: 'p3001', amount: 540000, code: '24', status: '02' });
  const forged = {
    'plain success in the query': 'status=success&vnp_TxnRef=p3001&vnp_ResponseCode=00',
    'no hash': good.replace(/&vnp_SecureHash=.*$/, ''),
    'a hash that is not one': `${good.replace(/vnp_SecureHash=.*$/, '')}vnp_SecureHash=deadbeef`,
    'signed with another secret': gatewayReturn({ txnRef: 'p3001', amount: 540000, secret: 'not-the-gateway-secret' }),
    'amount changed after signing': good.replace('vnp_Amount=54000000', 'vnp_Amount=100'),
    'code changed after signing': cancelled
      .replace('vnp_ResponseCode=24', 'vnp_ResponseCode=00')
      .replace('vnp_TransactionStatus=02', 'vnp_TransactionStatus=00'),
    'payment changed after signing': good.replace('vnp_TxnRef=p3001', 'vnp_TxnRef=p3002'),
    'a parameter given twice': `${cancelled}&vnp_ResponseCode=00`,
    'another terminal': gatewayReturn({ txnRef: 'p3001', amount: 540000, tmnCode: 'OTHERCODE' }),
  };
  for (const [what, query] of Object.entries(forged)) {
    const r = await report(query);
    assert.equal(r.status, 400, what);
    assert.equal(r.json.error.code, 'invalid_signature', what);
  }
  assert.equal((await paymentRow('p-3001')).status, 'pending');
  const b = await state(A);
  assert.equal(b.status, 'Chờ cọc 30%');
  assert.equal(b.paymentStatus, 'Chưa cọc');
  assert.equal((await req('GET', '/api/reminders', undefined, linh)).json.filter((x) => x.bookingId === A).length, 0);
});

test('R8 a body without a query string gets 400 on query', async () => {
  for (const body of [{}, { query: '' }, { query: 5 }, { query: null }, { query: ['a=b'] }]) {
    const r = await req('POST', '/api/payments/result', body, linh);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(r.json.error.code, 'validation_failed');
    assert.ok(r.json.error.fields.query);
  }
  const extra = await req('POST', '/api/payments/result', { query: 'a=b', outcome: 'success' }, linh);
  assert.equal(extra.status, 400);
  assert.ok(extra.json.error.fields.outcome);
});

test('R8 a signed result for another amount is refused as amount_mismatch', async () => {
  const r = await report(gatewayReturn({ txnRef: 'p3001', amount: 100 }));
  assert.equal(r.status, 400);
  assert.equal(r.json.error.code, 'amount_mismatch');
  assert.equal((await paymentRow('p-3001')).status, 'pending');
});

test('S4 a signed result is for the customer of that payment only; an unknown payment is 404', async () => {
  const good = gatewayReturn({ txnRef: 'p3001', amount: 540000 });
  for (const token of [khoa, thao, mai, superadmin]) {
    const r = await report(good, token);
    assert.equal(r.status, 403);
  }
  assert.equal((await req('POST', '/api/payments/result', { query: good }, null)).status, 401);
  const unknown = await report(gatewayReturn({ txnRef: 'p9999', amount: 540000 }));
  assert.equal(unknown.status, 404);
  assert.equal((await paymentRow('p-3001')).status, 'pending');
});

test('R4 and R8 a signed success of the deposit holds the time, keeps the staff on the jobs and sets the reminders', async () => {
  const r = await report(gatewayReturn({ txnRef: 'p3001', amount: 540000 }));
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, {
    payment: {
      id: 'p-3001',
      bookingId: 'GS-1024',
      kind: 'deposit',
      amount: 540000,
      status: 'succeeded',
      redirectUrl: null,
    },
    booking: { id: 'GS-1024', status: 'Đã đặt lịch', paymentStatus: 'Đã cọc 30%' },
  });
  const b = await state(A);
  assert.equal(b.status, 'Đã đặt lịch');
  assert.deepEqual(b.deposit, { percent: 30, amount: 540000, status: 'Đã thanh toán' });

  // The time is held now.
  const check = await req('POST', '/api/schedule/check', { date: '2026-10-24', slots: STORY });
  assert.equal(check.json.clash, true);
  // The staff are on the jobs.
  assert.deepEqual(
    (await req('GET', '/api/jobs', undefined, mai)).json.filter((j) => j.bookingId === A).map((j) => j.id),
    ['j-2004'],
  );
  assert.deepEqual(
    (await req('GET', '/api/jobs', undefined, tuan)).json.filter((j) => j.bookingId === A).map((j) => j.id),
    ['j-2005'],
  );

  // One reminder for each slot, 24 hours before it (the setting), listed in Linh's account.
  const list = await req('GET', '/api/reminders', undefined, linh);
  assert.equal(list.status, 200);
  const mine = list.json.filter((x) => x.bookingId === A);
  assert.deepEqual(
    mine.map(({ id, ...x }) => x),
    [
      {
        bookingId: A,
        label: 'Nhắc lịch chụp: Tốt nghiệp cá nhân, 14:00 ngày 24/10/2026, Phòng B.',
        sendAt: '2026-10-23T14:00:00+07:00',
        channels: ['email', 'app'],
        emailStatus: 'Chờ gửi',
      },
      {
        bookingId: A,
        label: 'Nhắc lịch makeup với Mai, 13:00 ngày 24/10/2026.',
        sendAt: '2026-10-23T13:00:00+07:00',
        channels: ['email', 'app'],
        emailStatus: 'Chờ gửi',
      },
    ],
  );
  assert.ok(mine.every((x) => /^r-\d+$/.test(x.id)));
  assert.equal(list.json.at(-1).id, 'r-1', 'the seeded reminder goes out earliest, so it is last');
});

test('R8 the same result sent twice is applied once; another result for a decided payment is refused', async () => {
  const good = gatewayReturn({ txnRef: 'p3001', amount: 540000 });
  const again = await report(good);
  assert.ok(again.status === 200 || again.status === 409, `answered ${again.status}`);
  if (again.status === 200) assert.equal(again.json.payment.status, 'succeeded');
  const count = (await req('GET', '/api/reminders', undefined, linh)).json.filter((x) => x.bookingId === A).length;
  assert.equal(count, 2, 'no new reminders');
  assert.equal((await pool.query("select count(*)::int as n from payments where status = 'succeeded'")).rows[0].n, 1);

  const other = await report(gatewayReturn({ txnRef: 'p3001', amount: 540000, code: '24', status: '02' }));
  assert.equal(other.status, 409);
  assert.equal(other.json.error.code, 'invalid_state');
  assert.equal((await state(A)).status, 'Đã đặt lịch');
  assert.equal((await paymentRow('p-3001')).status, 'succeeded');

  // The deposit is paid, so a new deposit is refused.
  const second = await pay(A, { kind: 'deposit' });
  assert.equal(second.status, 409);
  assert.deepEqual(second.json, { error: { code: 'invalid_state', message: 'Booking này đã thanh toán cọc.' } });
});

test('R8 a payment that failed or was cancelled changes nothing, and the customer can try again', async () => {
  const F = await newBooking(linh, '2026-11-02', [shoot('u-tuan', 'room-b', '10:00', '12:00')]);
  const first = (await pay(F, { kind: 'deposit' })).json;
  const failed = await report(gatewayReturn({ txnRef: txn(first.id), amount: 540000, code: '24', status: '02' }));
  assert.equal(failed.status, 200);
  assert.deepEqual(failed.json, {
    payment: { ...first, status: 'failed', redirectUrl: null },
    booking: { id: F, status: 'Chờ cọc 30%', paymentStatus: 'Chưa cọc' },
  });
  assert.equal(
    (
      await req('POST', '/api/schedule/check', {
        date: '2026-11-02',
        slots: [shoot('u-tuan', 'room-b', '10:00', '12:00')],
      })
    ).json.clash,
    false,
  );
  assert.equal((await req('GET', '/api/reminders', undefined, linh)).json.filter((x) => x.bookingId === F).length, 0);

  // A success for a payment that already failed is refused.
  const late = await report(gatewayReturn({ txnRef: txn(first.id), amount: 540000 }));
  assert.equal(late.status, 409);
  assert.equal((await state(F)).status, 'Chờ cọc 30%');

  // A new try works.
  const retry = await pay(F, { kind: 'deposit' });
  assert.equal(retry.status, 201);
  assert.notEqual(retry.json.id, first.id);
  const ok = await report(gatewayReturn({ txnRef: txn(retry.json.id), amount: 540000 }));
  assert.equal(ok.status, 200);
  assert.equal(ok.json.booking.status, 'Đã đặt lịch');
});

test('R4 when the time was taken meanwhile, a successful payment is refused and the booking stays unpaid', async () => {
  const slot = [shoot('u-tuan', 'room-b', '09:00', '11:00')];
  const X = await newBooking(linh, '2026-11-03', slot);
  const Y = await newBooking(khoa, '2026-11-03', slot); // both wait for their deposit: neither holds the time
  const px = (await pay(X, { kind: 'deposit' })).json;
  const py = (await pay(Y, { kind: 'deposit' }, khoa)).json;
  assert.equal((await report(gatewayReturn({ txnRef: txn(px.id), amount: 540000 }))).status, 200);

  const r = await report(gatewayReturn({ txnRef: txn(py.id), amount: 540000 }), khoa);
  assert.equal(r.status, 409);
  assert.equal(r.json.error.code, 'schedule_clash');
  assert.match(r.json.error.message, /Tuấn/);
  assert.match(r.json.error.message, /09:00/);
  const b = (await req('GET', `/api/bookings/${Y}`, undefined, khoa)).json;
  assert.equal(b.status, 'Chờ cọc 30%');
  assert.equal(b.paymentStatus, 'Chưa cọc');
  assert.equal((await req('GET', `/api/payments/${py.id}`, undefined, khoa)).json.status, 'failed');
  assert.equal((await req('GET', '/api/reminders', undefined, khoa)).json.filter((x) => x.bookingId === Y).length, 0);
});

test('R4 a successful payment for a booking that was cancelled meanwhile is refused', async () => {
  const Z = await newBooking(linh, '2026-11-04', [shoot('u-tuan', 'room-b', '09:00', '11:00')]);
  const pz = (await pay(Z, { kind: 'deposit' })).json;
  assert.equal((await req('POST', `/api/bookings/${Z}/cancel`)).status, 200);
  const r = await report(gatewayReturn({ txnRef: txn(pz.id), amount: 540000 }));
  assert.equal(r.status, 409);
  assert.equal(r.json.error.code, 'invalid_state');
  assert.equal((await state(Z)).status, 'Đã hủy');
  assert.equal((await paymentRow(pz.id)).status, 'failed');
});

test('R6 the remaining 70% needs the shoot done and the photos chosen, then it is paid in full', async () => {
  // GS-1023: deposit paid; its shoot job j-2001 is still in progress and no photo is chosen.
  assert.deepEqual((await pay('GS-1023', { kind: 'remaining' })).json.error, {
    code: 'invalid_state',
    message: 'Buổi chụp chưa hoàn thành nên chưa thanh toán phần còn lại được.',
  });
  assert.equal((await req('PATCH', '/api/jobs/j-2001', { status: 'Hoàn thành' }, tuan)).status, 200);
  assert.deepEqual((await pay('GS-1023', { kind: 'remaining' })).json.error, {
    code: 'invalid_state',
    message: 'Bạn chưa chọn ảnh nên chưa thanh toán phần còn lại được.',
  });
  // (the chosen photos come from PUT /api/bookings/:id/selection, a later slice: here the row is set directly)
  await pool.query('update bookings set selection = \'["ph-1", "ph-2"]\' where id = \'GS-1023\'');

  const started = await pay('GS-1023', { kind: 'remaining' });
  assert.equal(started.status, 201);
  assert.equal(started.json.amount, 1260000);
  assert.equal(started.json.kind, 'remaining');
  const done = await report(gatewayReturn({ txnRef: txn(started.json.id), amount: 1260000 }));
  assert.equal(done.status, 200);
  assert.deepEqual(done.json.booking, { id: 'GS-1023', status: 'Đã đặt lịch', paymentStatus: 'Đã thanh toán đủ' });
  assert.deepEqual((await state('GS-1023')).remaining, { percent: 70, amount: 1260000, status: 'Đã thanh toán' });
  const again = await pay('GS-1023', { kind: 'remaining' });
  assert.deepEqual(again.json.error, { code: 'invalid_state', message: 'Booking này đã thanh toán đủ.' });
});

test('G9 the remaining 70% of a booking whose deposit is not paid is refused', async () => {
  const W = await newBooking(linh, '2026-11-05', [shoot('u-tuan', 'room-b', '09:00', '11:00')]);
  const r = await pay(W, { kind: 'remaining' });
  assert.equal(r.status, 409);
  assert.deepEqual(r.json.error, { code: 'invalid_state', message: 'Booking này chưa thanh toán cọc.' });
});

test('G7 a server with no gateway settings answers 503 payments_unavailable', async () => {
  const bare = await startApp({ pool, vnpay: null });
  try {
    const token = await bare.login('linh');
    const start = await bare.request('POST', '/api/bookings/GS-1023/payments', { token, body: { kind: 'remaining' } });
    assert.equal(start.status, 503);
    assert.equal(start.json.error.code, 'payments_unavailable');
    const result = await bare.request('POST', '/api/payments/result', { token, body: { query: 'a=b' } });
    assert.equal(result.status, 503);
  } finally {
    await bare.close();
  }
});
