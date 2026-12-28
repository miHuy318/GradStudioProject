import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { VNPAY, gatewayReturn, resetDatabase, startApp, testPool } from './helpers.js';

const pool = testPool();
let t;
let linh, khoa, thao, mai, tuan, phuong, superadmin;
before(async () => {
  await resetDatabase(pool);
  t = await startApp({ pool, vnpay: VNPAY });
  [linh, khoa, thao, mai, tuan, phuong, superadmin] = await Promise.all(
    ['linh', 'customer2', 'thao', 'mai', 'tuan', 'staff3', 'superadmin'].map((n) => t.login(n)),
  );
});
after(async () => {
  await t.close();
  await pool.end();
});

const as = (token, fallback) => (token === null ? undefined : (token ?? fallback));
const req = (method, path, body, token) => t.request(method, path, { token: as(token, linh), body });
const select = (id, photoIds, token) => req('PUT', `/api/bookings/${id}/selection`, { photoIds }, token);
const bookingRow = async (id) =>
  (await pool.query('select status, selection, final_link, remaining_paid from bookings where id = $1', [id])).rows[0];

test('R5 the customer, a staff member of the booking and an admin see the previews; nobody else does', async () => {
  const r = await req('GET', '/api/bookings/GS-1023/photos');
  assert.equal(r.status, 200);
  assert.equal(r.json.bookingId, 'GS-1023');
  assert.equal(r.json.maxPhotos, 30);
  assert.deepEqual(
    r.json.photos.map((p) => p.id),
    ['ph-1', 'ph-2', 'ph-3', 'ph-4', 'ph-5', 'ph-6'],
  );
  assert.deepEqual(Object.keys(r.json.photos[0]).sort(), ['id', 'selected', 'title', 'url']);
  assert.ok(r.json.photos.every((p) => p.selected === false));
  for (const token of [thao, tuan, mai])
    assert.equal((await req('GET', '/api/bookings/GS-1023/photos', undefined, token)).status, 200);
  for (const token of [khoa, phuong, superadmin]) {
    const x = await req('GET', '/api/bookings/GS-1023/photos', undefined, token);
    assert.equal(x.status, 403);
    assert.equal(x.json.error.code, 'forbidden');
  }
  assert.equal((await req('GET', '/api/bookings/GS-1023/photos', undefined, null)).status, 401);
  assert.equal((await req('GET', '/api/bookings/GS-9999/photos')).status, 404);
  assert.equal((await req('GET', `/api/bookings/${encodeURIComponent("GS-1023' or '1'='1")}/photos`)).status, 404);
});

test("R5 only the booking's customer chooses photos", async () => {
  for (const token of [khoa, thao, tuan, phuong, superadmin]) {
    const r = await select('GS-1023', ['ph-1'], token);
    assert.equal(r.status, 403);
    assert.equal(r.json.error.message, 'Chỉ khách hàng của booking mới chọn ảnh.');
  }
  assert.equal((await select('GS-1023', ['ph-1'], null)).status, 401);
  assert.equal((await select('GS-9999', ['ph-1'])).status, 404);
  assert.deepEqual((await bookingRow('GS-1023')).selection, []);
});

test('R5 a choice replaces the one before, can be cleared, and shows in the gallery', async () => {
  const r = await select('GS-1023', ['ph-1', 'ph-2', 'ph-3']);
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.json).sort(), ['bookingId', 'maxPhotos', 'photos', 'selectedCount']);
  assert.equal(r.json.selectedCount, 3);
  assert.deepEqual(
    r.json.photos.filter((p) => p.selected).map((p) => p.id),
    ['ph-1', 'ph-2', 'ph-3'],
  );

  const again = await select('GS-1023', ['ph-6']);
  assert.equal(again.json.selectedCount, 1);
  assert.deepEqual(
    (await req('GET', '/api/bookings/GS-1023/photos')).json.photos.filter((p) => p.selected).map((p) => p.id),
    ['ph-6'],
  );

  const cleared = await select('GS-1023', []);
  assert.equal(cleared.status, 200);
  assert.equal(cleared.json.selectedCount, 0);
  assert.deepEqual((await bookingRow('GS-1023')).selection, []);
});

test('R5 a wrong choice is refused on photoIds and changes nothing', async () => {
  await select('GS-1023', ['ph-2']);
  const wrong = {
    'an id of no preview': ['ph-1', 'ph-99'],
    'an id twice': ['ph-1', 'ph-1'],
    'not a list': 'ph-1',
    'a number in the list': [1],
    missing: undefined,
    null: null,
    'a preview of another booking': ['ph-7'],
  };
  for (const [what, photoIds] of Object.entries(wrong)) {
    const r = await req('PUT', '/api/bookings/GS-1023/selection', photoIds === undefined ? {} : { photoIds });
    assert.equal(r.status, 400, what);
    assert.equal(r.json.error.code, 'validation_failed', what);
    assert.ok(r.json.error.fields.photoIds, what);
  }
  const extra = await req('PUT', '/api/bookings/GS-1023/selection', { photoIds: ['ph-1'], selectedCount: 9 });
  assert.equal(extra.status, 400);
  assert.ok(extra.json.error.fields.selectedCount);
  assert.deepEqual((await bookingRow('GS-1023')).selection, ['ph-2']);
});

test("R5 at most maxPhotos (the package's) can be chosen", async () => {
  const many = Array.from({ length: 35 }, (_, i) => ({
    id: `ph-${i + 1}`,
    title: `Xem trước ${i + 1}`,
    url: '/samples/preview-01.svg',
  }));
  const original = (await pool.query("select previews from bookings where id = 'GS-1023'")).rows[0].previews;
  await pool.query("update bookings set previews = $1 where id = 'GS-1023'", [JSON.stringify(many)]);
  try {
    const over = await select(
      'GS-1023',
      many.slice(0, 31).map((p) => p.id),
    );
    assert.equal(over.status, 400);
    assert.equal(over.json.error.fields.photoIds, 'Chọn tối đa 30 ảnh.');
    const ok = await select(
      'GS-1023',
      many.slice(0, 30).map((p) => p.id),
    );
    assert.equal(ok.status, 200);
    assert.equal(ok.json.selectedCount, 30);
  } finally {
    await pool.query("update bookings set previews = $1, selection = '[]' where id = 'GS-1023'", [
      JSON.stringify(original),
    ]);
  }
});

test('R5 a cancelled booking takes no choice', async () => {
  const c = await req('POST', '/api/conversations', { message: 'Mình muốn đặt lịch chụp.' });
  const slots = [{ kind: 'shoot', staffId: 'u-tuan', roomId: 'room-b', start: '09:00', end: '10:00' }];
  await req('POST', `/api/conversations/${c.json.id}/proposals`, { date: '2026-11-20', slots }, thao);
  await req('POST', `/api/conversations/${c.json.id}/agreement`, { decision: 'agreed' });
  const b = await req(
    'POST',
    '/api/bookings',
    {
      conversationId: c.json.id,
      packageId: 'pk-grad-premium',
      shootType: 'Tốt nghiệp cá nhân',
      date: '2026-11-20',
      slots,
    },
    thao,
  );
  assert.equal(b.status, 201, b.text);
  assert.deepEqual((await req('GET', `/api/bookings/${b.json.id}/photos`)).json, {
    bookingId: b.json.id,
    maxPhotos: 30,
    photos: [],
  });
  assert.equal((await select(b.json.id, [])).status, 200);
  await req('POST', `/api/bookings/${b.json.id}/cancel`, undefined, thao);
  const r = await select(b.json.id, []);
  assert.equal(r.status, 409);
  assert.equal(r.json.error.code, 'invalid_state');
});

test('R6 receiving needs a customer, a booking of theirs and a booking waiting for its photos', async () => {
  for (const token of [khoa, thao, tuan, superadmin]) {
    const r = await req('POST', '/api/bookings/GS-1023/receive', undefined, token);
    assert.equal(r.status, 403);
    assert.equal(r.json.error.message, 'Chỉ khách hàng của booking mới nhận ảnh.');
  }
  assert.equal((await req('POST', '/api/bookings/GS-1023/receive', undefined, null)).status, 401);
  assert.equal((await req('POST', '/api/bookings/GS-9999/receive')).status, 404);
  // a booking still waiting for its deposit
  const c = await req('POST', '/api/conversations', { message: 'Mình muốn đặt lịch chụp.' });
  const slots = [{ kind: 'shoot', staffId: 'u-tuan', roomId: 'room-b', start: '09:00', end: '10:00' }];
  await req('POST', `/api/conversations/${c.json.id}/proposals`, { date: '2026-11-21', slots }, thao);
  await req('POST', `/api/conversations/${c.json.id}/agreement`, { decision: 'agreed' });
  const b = await req(
    'POST',
    '/api/bookings',
    {
      conversationId: c.json.id,
      packageId: 'pk-grad-premium',
      shootType: 'Tốt nghiệp cá nhân',
      date: '2026-11-21',
      slots,
    },
    thao,
  );
  const r = await req('POST', `/api/bookings/${b.json.id}/receive`);
  assert.equal(r.status, 409);
  assert.deepEqual(r.json, { error: { code: 'invalid_state', message: 'Booking này chưa thể nhận ảnh.' } });
  assert.equal((await bookingRow(b.json.id)).status, 'Chờ cọc 30%');
});

test('R6 the whole end: shoot done, photos chosen, remaining 70% paid, link added, then Nhận ảnh makes it Hoàn thành', async () => {
  // GS-1023: deposit paid. Nothing else is done yet, so receiving is refused and names all three things.
  let r = await req('POST', '/api/bookings/GS-1023/receive');
  assert.equal(r.status, 409);
  assert.equal(
    r.json.error.message,
    'Chưa thể nhận ảnh: còn thiếu thanh toán phần còn lại, chọn ít nhất một ảnh, studio gửi liên kết ảnh.',
  );

  assert.equal((await req('PATCH', '/api/jobs/j-2001', { status: 'Hoàn thành' }, tuan)).status, 200);
  assert.equal((await select('GS-1023', ['ph-1', 'ph-2'])).status, 200);

  // The customer does not see the link, and cannot receive, before paying.
  r = await req('POST', '/api/bookings/GS-1023/receive');
  assert.equal(r.json.error.message, 'Chưa thể nhận ảnh: còn thiếu thanh toán phần còn lại, studio gửi liên kết ảnh.');

  const started = await req('POST', '/api/bookings/GS-1023/payments', { kind: 'remaining' });
  assert.equal(started.status, 201, started.text);
  const paid = await req('POST', '/api/payments/result', {
    query: gatewayReturn({ txnRef: started.json.id.replace('-', ''), amount: started.json.amount }),
  });
  assert.equal(paid.status, 200, paid.text);
  assert.equal((await bookingRow('GS-1023')).status, 'Đã đặt lịch', 'paying does not complete the booking');

  r = await req('POST', '/api/bookings/GS-1023/receive');
  assert.equal(r.status, 409);
  assert.equal(r.json.error.message, 'Chưa thể nhận ảnh: còn thiếu studio gửi liên kết ảnh.');

  const link = 'https://photos.gradstudio.test/GS-1023';
  assert.equal((await req('PUT', '/api/bookings/GS-1023/final-link', { url: link }, thao)).status, 200);
  assert.equal(
    (await req('GET', '/api/bookings/GS-1023')).json.finalLink,
    link,
    'the customer sees the link once the remaining 70% is paid',
  );

  r = await req('POST', '/api/bookings/GS-1023/receive');
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, { status: 'Hoàn thành', finalLink: link });
  assert.equal((await bookingRow('GS-1023')).status, 'Hoàn thành');

  // Done is done: no second receive, no new choice, no new payment, no change of time.
  assert.equal((await req('POST', '/api/bookings/GS-1023/receive')).status, 409);
  assert.equal((await select('GS-1023', ['ph-3'])).status, 409);
  assert.equal((await req('POST', '/api/bookings/GS-1023/payments', { kind: 'remaining' })).status, 409);
  assert.equal((await req('POST', '/api/bookings/GS-1023/cancel', undefined, thao)).status, 409);
});

test('R6 a booking cannot be pushed to another status through a body', async () => {
  for (const body of [{ status: 'Hoàn thành' }, { date: '2026-11-25', slots: [], status: 'Hoàn thành' }]) {
    const r = await req('PATCH', '/api/bookings/GS-1021', body, thao);
    assert.equal(r.status, 400);
    assert.ok(r.json.error.fields.status);
  }
  assert.equal((await bookingRow('GS-1021')).status, 'Đã đặt lịch');
});
