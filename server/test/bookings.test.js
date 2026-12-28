import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { resetDatabase, startApp, testPool } from './helpers.js';

const pool = testPool();
let t;
let linh, khoa, thao, mai, superadmin;
before(async () => {
  await resetDatabase(pool);
  t = await startApp({ pool });
  [linh, khoa, thao, mai, superadmin] = await Promise.all(
    ['linh', 'customer2', 'thao', 'mai', 'superadmin'].map((n) => t.login(n)),
  );
});
after(async () => {
  await t.close();
  await pool.end();
});

// A token of null means "no Authorization header".
const as = (token, fallback) => (token === null ? undefined : (token ?? fallback));
const req = (method, path, body, token) => t.request(method, path, { token: as(token, thao), body });
const book = (body, token) => req('POST', '/api/bookings', body, token);
const getBooking = (id, token) => req('GET', `/api/bookings/${id}`, undefined, token);

const makeup = (staffId, start, end) => ({ kind: 'makeup', staffId, roomId: null, start, end });
const shoot = (staffId, roomId, start, end) => ({ kind: 'shoot', staffId, roomId, start, end });
const DAY = '2026-10-24';
const STORY = [makeup('u-mai', '13:00', '14:00'), shoot('u-tuan', 'room-b', '14:00', '16:00')];
const body = (conversationId, extra = {}) => ({
  conversationId,
  packageId: 'pk-grad-premium',
  shootType: 'Tốt nghiệp cá nhân',
  date: DAY,
  slots: STORY,
  ...extra,
});

// The chat part of the story: the admin proposes, the customer agrees.
async function agree(conversationId, customerToken, date, slots) {
  const p = await req('POST', `/api/conversations/${conversationId}/proposals`, { date, slots });
  assert.equal(p.status, 201, `proposal: ${p.text}`);
  const a = await req('POST', `/api/conversations/${conversationId}/agreement`, { decision: 'agreed' }, customerToken);
  assert.equal(a.status, 200, `agreement: ${a.text}`);
}
const count = async () => (await pool.query('select count(*)::int as n from bookings')).rows[0].n;

test('R2 a booking before the customer has agreed gets 409 not_agreed and creates nothing', async () => {
  // c-1002: nobody has proposed anything.
  const none = await book(body('c-1002'));
  assert.equal(none.status, 409);
  assert.deepEqual(none.json, {
    error: { code: 'not_agreed', message: 'Khách hàng chưa đồng ý lịch nên chưa tạo được booking.' },
  });

  // c-1001: a proposal is open but Linh has not answered.
  const p = await req('POST', '/api/conversations/c-1001/proposals', { date: DAY, slots: STORY });
  assert.equal(p.status, 201);
  const open = await book(body('c-1001'));
  assert.equal(open.status, 409);
  assert.equal(open.json.error.code, 'not_agreed');

  // ... and after Linh declines.
  const d = await req('POST', '/api/conversations/c-1001/agreement', { decision: 'declined' }, linh);
  assert.equal(d.status, 200);
  const declined = await book(body('c-1001'));
  assert.equal(declined.status, 409);
  assert.equal(declined.json.error.code, 'not_agreed');

  // c-1005 is finished.
  assert.equal((await book(body('c-1005'))).status, 409);
  assert.equal(await count(), 2);
});

test('R2 after the customer agrees, the booking is created linked to the conversation, waiting for the deposit', async () => {
  await agree('c-1001', linh, DAY, STORY);
  const r = await book(body('c-1001', { extraIds: [] }));
  assert.equal(r.status, 201);
  assert.deepEqual(r.json, {
    id: 'GS-1024',
    customer: { id: 'u-linh', name: 'Linh' },
    package: { id: 'pk-grad-premium', name: 'Gói Tốt nghiệp Premium' },
    shootType: 'Tốt nghiệp cá nhân',
    date: DAY,
    status: 'Chờ cọc 30%',
    paymentStatus: 'Chưa cọc',
    price: 1800000,
    conversationId: 'c-1001',
    slots: STORY,
    extras: [],
    deposit: { percent: 30, amount: 540000, status: 'Chưa thanh toán' },
    remaining: { percent: 70, amount: 1260000, status: 'Chưa thanh toán' },
    finalLink: null,
  });
  const conv = await req('GET', '/api/conversations/c-1001');
  assert.equal(conv.json.bookingId, 'GS-1024');
  assert.equal(conv.json.status, 'Đã chốt lịch');

  // One job for each slot, given to the person of the slot, not started.
  const jobs = (await req('GET', '/api/jobs')).json.filter((j) => j.bookingId === 'GS-1024');
  assert.deepEqual(
    jobs.map((j) => [j.id, j.kind, j.status, j.start, j.end]),
    [
      ['j-2004', 'makeup', 'Chưa bắt đầu', '13:00', '14:00'],
      ['j-2005', 'shoot', 'Chưa bắt đầu', '14:00', '16:00'],
    ],
  );

  // The conversation takes no second booking.
  const again = await book(body('c-1001'));
  assert.equal(again.status, 409);
  assert.deepEqual(again.json, { error: { code: 'already_exists', message: 'Cuộc trò chuyện này đã có booking.' } });
  assert.equal(await count(), 3);
});

test('R2 a booking waiting for its deposit does not hold the time yet', async () => {
  const r = await req('POST', '/api/schedule/check', { date: DAY, slots: STORY });
  assert.equal(r.json.clash, false);
});

test('R2 the checks run in the order of the contract: fields, conversation, agreed, clash', async () => {
  // Fields before anything else, even for a conversation that does not exist.
  const missing = await book({ conversationId: 'c-9999' });
  assert.equal(missing.status, 400);
  assert.deepEqual(missing.json.error.fields, {
    packageId: 'Chọn gói.',
    shootType: 'Chọn loại chụp.',
    date: 'Chọn ngày.',
    slots: 'Chọn ít nhất một khung giờ.',
  });
  assert.equal((await book({})).json.error.fields.conversationId.length > 0, true);
  // Then the conversation.
  const unknown = await book(body('c-9999'));
  assert.equal(unknown.status, 404);
  assert.equal(unknown.json.error.code, 'not_found');
  // Then the agreement, before the clash: c-1002 is not agreed and the slots below also clash.
  const notAgreed = await book(body('c-1002', { date: DAY, slots: [makeup('u-mai', '09:00', '10:00')] }));
  assert.equal(notAgreed.status, 409);
  assert.equal(notAgreed.json.error.code, 'not_agreed');
  // An agreed conversation with slots that clash: schedule_clash, and the message says who and when.
  await agree('c-1002', khoa, DAY, STORY);
  const clash = await book(
    body('c-1002', { slots: [makeup('u-mai', '09:00', '10:00'), shoot('u-tuan', 'room-b', '10:00', '12:00')] }),
  );
  assert.equal(clash.status, 409);
  assert.equal(clash.json.error.code, 'schedule_clash');
  assert.match(clash.json.error.message, /Mai/);
  assert.match(clash.json.error.message, /12:00/);
  assert.equal(await count(), 3);
});

test('R3 the price, the deposit and the remainder come from the package and the extras', async () => {
  const r = await book(body('c-1002', { extraIds: ['ex-makeup', 'ex-costume'] }));
  assert.equal(r.status, 201);
  assert.equal(r.json.id, 'GS-1025');
  assert.equal(r.json.price, 1800000 + 400000 + 150000);
  const catalogue = (await t.request('GET', '/api/extras')).json;
  assert.deepEqual(
    r.json.extras,
    ['ex-makeup', 'ex-costume']
      .map((id) => catalogue.find((e) => e.id === id))
      .map(({ id, name, price }) => ({ id, name, price })),
  );
  assert.equal(r.json.deposit.amount, 705000); // 30% of 2.350.000
  assert.equal(r.json.remaining.amount, 1645000);
  assert.equal(r.json.deposit.amount + r.json.remaining.amount, r.json.price);
  assert.equal(r.json.customer.id, 'u-khoa');
  const stored = (await pool.query('select price from bookings where id = $1', ['GS-1025'])).rows[0];
  assert.equal(stored.price, 2350000);
});

test('R3 an amount, a status or a customer sent by the client is refused and nothing is created', async () => {
  const before = await count();
  for (const extra of [
    { price: 1 },
    { deposit: { percent: 30, amount: 1, status: 'Đã thanh toán' } },
    { remaining: { amount: 1 } },
    { status: 'Đã đặt lịch' },
    { customerId: 'u-khoa' },
    { depositPaid: true },
  ]) {
    const r = await book(body('c-1003', extra));
    assert.equal(r.status, 400, JSON.stringify(extra));
    assert.equal(r.json.error.code, 'validation_failed');
    assert.ok(
      Object.keys(extra).every((k) => r.json.error.fields[k]),
      JSON.stringify(r.json.error.fields),
    );
  }
  assert.equal(await count(), before);
});

test('R3 a package, a shoot type, an extra or a slot that is not in the catalogue gets 400 on that field', async () => {
  const cases = [
    [{ packageId: 'pk-unknown' }, 'packageId'],
    [{ packageId: ["pk-grad-premium' OR '1'='1"] }, 'packageId'],
    [{ shootType: 'Kỷ yếu lớp' }, 'shootType'], // a yearbook shoot type on a graduation package
    [{ shootType: 'Chụp ảnh cưới' }, 'shootType'],
    [{ date: '24/10/2026' }, 'date'],
    [{ date: '2026-02-30' }, 'date'],
    [{ extraIds: ['ex-unknown'] }, 'extraIds'],
    [{ extraIds: 'ex-makeup' }, 'extraIds'],
    [{ slots: [] }, 'slots'],
    [{ conversationId: 5 }, 'conversationId'],
  ];
  for (const [change, field] of cases) {
    const r = await book({ ...body('c-1003'), ...change });
    assert.equal(r.status, 400, field);
    assert.ok(r.json.error.fields[field], `${field} in ${JSON.stringify(r.json.error.fields)}`);
  }
  const r = await book({ ...body('c-1003'), slots: [{ ...makeup('u-mai', '13:00', '14:00'), price: 1 }] });
  assert.equal(r.status, 400);
  assert.ok(Object.keys(r.json.error.fields).some((k) => k.startsWith('slots')));
});

test('S4 only an admin creates a booking', async () => {
  const before = await count();
  assert.equal((await book(body('c-1003'), null)).status, 401);
  for (const token of [linh, mai, superadmin]) {
    const r = await book(body('c-1003'), token);
    assert.equal(r.status, 403);
    assert.equal(r.json.error.code, 'forbidden');
  }
  assert.equal(await count(), before);
});

test('S4 the admin lists every booking, highest id first; a customer lists only their own', async () => {
  const all = await req('GET', '/api/bookings');
  assert.equal(all.status, 200);
  assert.deepEqual(
    all.json.map((b) => b.id),
    ['GS-1025', 'GS-1024', 'GS-1023', 'GS-1021'],
  );
  assert.deepEqual(Object.keys(all.json[0]).sort(), [
    'customer',
    'date',
    'id',
    'package',
    'paymentStatus',
    'price',
    'shootType',
    'status',
  ]);
  const seeded = Object.fromEntries(all.json.map((b) => [b.id, b]));
  assert.deepEqual(seeded['GS-1023'], {
    id: 'GS-1023',
    customer: { id: 'u-linh', name: 'Linh' },
    package: { id: 'pk-grad-premium', name: 'Gói Tốt nghiệp Premium' },
    shootType: 'Tốt nghiệp cá nhân',
    date: '2026-10-17',
    status: 'Đã đặt lịch',
    paymentStatus: 'Đã cọc 30%',
    price: 1800000,
  });
  assert.equal(seeded['GS-1024'].paymentStatus, 'Chưa cọc');

  const mine = await req('GET', '/api/bookings', undefined, linh);
  assert.deepEqual(
    mine.json.map((b) => b.id),
    ['GS-1024', 'GS-1023'],
  );
  const hers = await req('GET', '/api/bookings', undefined, khoa);
  assert.deepEqual(
    hers.json.map((b) => b.id),
    ['GS-1025'],
  );

  assert.equal((await req('GET', '/api/bookings', undefined, null)).status, 401);
  for (const token of [mai, superadmin])
    assert.equal((await req('GET', '/api/bookings', undefined, token)).status, 403);
});

test('S4 a booking is for its customer and the admin only', async () => {
  const own = await getBooking('GS-1024', linh);
  assert.equal(own.status, 200);
  assert.equal(own.json.id, 'GS-1024');
  assert.equal(own.json.conversationId, 'c-1001');
  assert.equal((await getBooking('GS-1024', thao)).status, 200);

  const seeded = await getBooking('GS-1021', thao);
  assert.equal(seeded.json.conversationId, null);
  assert.deepEqual(seeded.json.slots, [shoot('u-tuan', 'room-a', '09:00', '10:00')]);
  assert.deepEqual(seeded.json.deposit, { percent: 30, amount: 207000, status: 'Đã thanh toán' });
  assert.deepEqual(seeded.json.remaining, { percent: 70, amount: 483000, status: 'Chưa thanh toán' });

  const other = await getBooking('GS-1024', khoa);
  assert.equal(other.status, 403);
  assert.equal(other.json.error.code, 'forbidden');
  for (const token of [mai, superadmin]) assert.equal((await getBooking('GS-1024', token)).status, 403);
  assert.equal((await getBooking('GS-1024', null)).status, 401);
});

test('S1 a booking id that matches nothing is 404, whatever it looks like', async () => {
  for (const id of [
    'GS-9999',
    encodeURIComponent("GS-1024' OR '1'='1"),
    encodeURIComponent('GS-1024; DROP TABLE bookings; --'),
    '%00',
    'x'.repeat(500),
  ]) {
    for (const token of [thao, linh]) {
      const r = await getBooking(id, token);
      assert.equal(r.status, 404, id);
      assert.deepEqual(r.json, { error: { code: 'not_found', message: 'Không tìm thấy booking.' } });
    }
  }
  assert.equal((await getBooking('GS-1024', thao)).status, 200);
});
