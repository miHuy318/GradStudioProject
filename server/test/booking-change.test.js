import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { resetDatabase, startApp, testPool } from './helpers.js';

const pool = testPool();
let t;
let linh, thao, mai, tuan, superadmin;
before(async () => {
  await resetDatabase(pool);
  t = await startApp({ pool });
  [linh, thao, mai, tuan, superadmin] = await Promise.all(
    ['linh', 'thao', 'mai', 'tuan', 'superadmin'].map((n) => t.login(n)),
  );
});
after(async () => {
  await t.close();
  await pool.end();
});

const as = (token, fallback) => (token === null ? undefined : (token ?? fallback));
const req = (method, path, body, token) => t.request(method, path, { token: as(token, thao), body });
const patch = (id, body, token) => req('PATCH', `/api/bookings/${id}`, body, token);
const cancel = (id, token) => req('POST', `/api/bookings/${id}/cancel`, undefined, token);
const setLink = (id, body, token) => req('PUT', `/api/bookings/${id}/final-link`, body, token);
const get = (id, token) => req('GET', `/api/bookings/${id}`, undefined, token);
const clashes = async (date, slots) => (await req('POST', '/api/schedule/check', { date, slots })).json.clash;
const jobsOf = async (bookingId, token) =>
  (await req('GET', '/api/jobs', undefined, token)).json.filter((j) => j.bookingId === bookingId);

const shoot = (staffId, roomId, start, end) => ({ kind: 'shoot', staffId, roomId, start, end });
const makeup = (staffId, start, end) => ({ kind: 'makeup', staffId, roomId: null, start, end });

// GS-1021: 2026-10-28, Tuấn in Phòng A 09:00-10:00, deposit paid, job j-2003.
// GS-1023: 2026-10-17, Mai 09:00-10:00 then Tuấn in Phòng B 10:00-12:00, deposit paid.

test('R7 an admin who moves a booking to a time that is not free gets 409 and the booking stays as it was', async () => {
  // Phòng A is busy 14:00-16:00 on 2026-10-24.
  const room = await patch('GS-1021', { date: '2026-10-24', slots: [shoot('u-tuan', 'room-a', '14:00', '15:00')] });
  assert.equal(room.status, 409);
  assert.equal(room.json.error.code, 'schedule_clash');
  assert.match(room.json.error.message, /Phòng A/);

  // Tuấn is already with Linh on 2026-10-17 10:00-12:00 (GS-1023, deposit paid).
  const person = await patch('GS-1021', { date: '2026-10-17', slots: [shoot('u-tuan', 'room-a', '11:00', '12:00')] });
  assert.equal(person.status, 409);
  assert.match(person.json.error.message, /Tuấn/);

  const same = (await get('GS-1021')).json;
  assert.equal(same.date, '2026-10-28');
  assert.deepEqual(same.slots, [shoot('u-tuan', 'room-a', '09:00', '10:00')]);
  const [job] = await jobsOf('GS-1021');
  assert.equal(job.date, '2026-10-28');
});

test("R7 the booking's own old time does not clash with its new time", async () => {
  const r = await patch('GS-1021', { date: '2026-10-28', slots: [shoot('u-tuan', 'room-a', '09:30', '10:30')] });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json.slots, [shoot('u-tuan', 'room-a', '09:30', '10:30')]);
  assert.equal(r.json.status, 'Đã đặt lịch');
});

test('R7 a changed booking keeps its status and money, its jobs move with it, and the old time is free again', async () => {
  const r = await patch('GS-1021', { date: '2026-10-29', slots: [shoot('u-tuan', 'room-a', '10:00', '11:00')] });
  assert.equal(r.status, 200);
  assert.equal(r.json.id, 'GS-1021');
  assert.equal(r.json.date, '2026-10-29');
  assert.equal(r.json.status, 'Đã đặt lịch');
  assert.equal(r.json.price, 690000);
  assert.deepEqual(r.json.deposit, { percent: 30, amount: 207000, status: 'Đã thanh toán' });
  assert.deepEqual(await get('GS-1021').then((x) => x.json), r.json);

  const jobs = await jobsOf('GS-1021');
  assert.equal(jobs.length, 1);
  assert.deepEqual(
    [jobs[0].id, jobs[0].date, jobs[0].start, jobs[0].end, jobs[0].room.id, jobs[0].status],
    ['j-2003', '2026-10-29', '10:00', '11:00', 'room-a', 'Chưa bắt đầu'],
  );

  assert.equal(
    await clashes('2026-10-28', [shoot('u-tuan', 'room-a', '09:00', '10:00')]),
    false,
    'the old time is free',
  );
  assert.equal(
    await clashes('2026-10-29', [shoot('u-tuan', 'room-b', '10:00', '11:00')]),
    true,
    'the new time is held',
  );
});

test('R7 the jobs follow the slots in order: fewer slots remove jobs, more slots add them', async () => {
  const two = await patch('GS-1021', {
    date: '2026-10-29',
    slots: [makeup('u-mai', '09:00', '10:00'), shoot('u-tuan', 'room-a', '10:00', '11:00')],
  });
  assert.equal(two.status, 200);
  let jobs = await jobsOf('GS-1021');
  assert.deepEqual(
    jobs.map((j) => [j.kind, j.start, j.status]),
    [
      ['makeup', '09:00', 'Chưa bắt đầu'],
      ['shoot', '10:00', 'Chưa bắt đầu'],
    ],
  );
  assert.equal(jobs.find((j) => j.kind === 'makeup').id, 'j-2003', 'the first job keeps its id');
  assert.equal((await jobsOf('GS-1021', mai)).length, 1, 'Mai now has the make-up job');

  const one = await patch('GS-1021', { date: '2026-10-29', slots: [shoot('u-tuan', 'room-a', '10:00', '11:00')] });
  assert.equal(one.status, 200);
  jobs = await jobsOf('GS-1021');
  assert.equal(jobs.length, 1);
  assert.equal((await jobsOf('GS-1021', mai)).length, 0);
});

test('R7 a bad change gets 400, a customer or staff gets 403, an unknown booking 404', async () => {
  const ok = [shoot('u-tuan', 'room-a', '10:00', '11:00')];
  let r = await patch('GS-1021', {});
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.date && r.json.error.fields.slots);
  r = await patch('GS-1021', { date: 'soon', slots: ok });
  assert.ok(r.json.error.fields.date);
  r = await patch('GS-1021', { date: '2026-10-29', slots: [] });
  assert.equal(r.json.error.fields.slots, 'Chọn ít nhất một khung giờ.');
  r = await patch('GS-1021', { date: '2026-10-29', slots: ok, status: 'Hoàn thành' });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.status);
  r = await patch('GS-1021', { date: '2026-10-29', slots: ok, price: 1 });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.price);

  assert.equal((await patch('GS-1021', { date: '2026-10-29', slots: ok }, null)).status, 401);
  for (const token of [linh, mai, superadmin])
    assert.equal((await patch('GS-1021', { date: '2026-10-29', slots: ok }, token)).status, 403);
  assert.equal((await patch('GS-9999', { date: '2026-10-29', slots: ok })).status, 404);
  assert.equal((await patch(encodeURIComponent("GS-1021' OR '1'='1"), { date: '2026-10-29', slots: ok })).status, 404);
});

test('R7 a booking that is finished or cancelled cannot be changed, cancelled again, or given a link', async () => {
  await pool.query(
    "insert into bookings (id, customer_id, package_id, shoot_type, date, slots, status, price) values ('GS-9001', 'u-linh', 'pk-grad-premium', 'Tốt nghiệp cá nhân', '2026-11-10', $1, 'Hoàn thành', 1800000), ('GS-9002', 'u-linh', 'pk-grad-premium', 'Tốt nghiệp cá nhân', '2026-11-11', $1, 'Đã hủy', 1800000)",
    [JSON.stringify([shoot('u-tuan', 'room-b', '10:00', '12:00')])],
  );
  const body = { date: '2026-11-12', slots: [shoot('u-tuan', 'room-b', '10:00', '12:00')] };
  for (const id of ['GS-9001', 'GS-9002']) {
    const p = await patch(id, body);
    assert.equal(p.status, 409, id);
    assert.equal(p.json.error.code, 'invalid_state');
    const c = await cancel(id);
    assert.equal(c.status, 409, id);
    assert.equal(c.json.error.code, 'invalid_state');
  }
  const link = await setLink('GS-9002', { url: 'https://photos.gradstudio.test/GS-9002' });
  assert.equal(link.status, 409);
  assert.equal(link.json.error.code, 'invalid_state');
  assert.equal((await get('GS-9001')).json.status, 'Hoàn thành');
  await pool.query("delete from bookings where id in ('GS-9001', 'GS-9002')");
});

test('R7 a cancelled booking frees its people and room and loses its jobs', async () => {
  assert.equal(await clashes('2026-10-29', [shoot('u-tuan', 'room-a', '10:00', '11:00')]), true);
  assert.equal((await jobsOf('GS-1021', tuan)).length, 1);

  const r = await cancel('GS-1021');
  assert.equal(r.status, 200);
  assert.equal(r.json.status, 'Đã hủy');
  assert.equal(r.json.id, 'GS-1021');
  assert.equal(r.json.deposit.status, 'Đã thanh toán', 'the prototype moves no money back');

  assert.equal(await clashes('2026-10-29', [shoot('u-tuan', 'room-a', '10:00', '11:00')]), false, 'the time is free');
  assert.equal((await jobsOf('GS-1021')).length, 0);
  assert.equal((await jobsOf('GS-1021', tuan)).length, 0);
  assert.equal((await t.request('GET', '/api/jobs/j-2003', { token: thao })).status, 404);

  const again = await cancel('GS-1021');
  assert.equal(again.status, 409);
  assert.deepEqual(again.json, { error: { code: 'invalid_state', message: 'Booking này đã hủy.' } });
  assert.equal((await get('GS-1021')).json.status, 'Đã hủy');
});

test('R7 a booking waiting for its deposit can be cancelled too', async () => {
  // c-1001 -> GS-1024 through the real flow.
  const day = '2026-11-05';
  const slots = [shoot('u-tuan', 'room-b', '14:00', '16:00')];
  assert.equal((await req('POST', '/api/conversations/c-1001/proposals', { date: day, slots })).status, 201);
  assert.equal((await req('POST', '/api/conversations/c-1001/agreement', { decision: 'agreed' }, linh)).status, 200);
  const made = await req('POST', '/api/bookings', {
    conversationId: 'c-1001',
    packageId: 'pk-grad-premium',
    shootType: 'Tốt nghiệp cá nhân',
    date: day,
    slots,
  });
  assert.equal(made.status, 201);
  assert.equal(made.json.status, 'Chờ cọc 30%');
  assert.equal((await jobsOf(made.json.id)).length, 1);

  assert.equal((await cancel(made.json.id, linh)).status, 403);
  const r = await cancel(made.json.id);
  assert.equal(r.status, 200);
  assert.equal(r.json.status, 'Đã hủy');
  assert.equal(r.json.paymentStatus, 'Chưa cọc');
  assert.equal((await jobsOf(made.json.id)).length, 0);
});

test('S4 only an admin cancels; no token is 401, an unknown booking is 404', async () => {
  assert.equal((await cancel('GS-1023', null)).status, 401);
  for (const token of [linh, mai, superadmin]) assert.equal((await cancel('GS-1023', token)).status, 403);
  assert.equal((await cancel('GS-9999')).status, 404);
  assert.equal((await get('GS-1023')).json.status, 'Đã đặt lịch');
});

test('G10 the admin sets the final link; a customer gets it only after the remaining 70% is paid', async () => {
  const url = 'https://photos.gradstudio.test/GS-1023';
  const r = await setLink('GS-1023', { url });
  assert.equal(r.status, 200);
  assert.equal(r.json.finalLink, url);
  assert.equal(r.json.id, 'GS-1023');
  assert.equal((await get('GS-1023', thao)).json.finalLink, url);

  const early = await get('GS-1023', linh);
  assert.equal(early.status, 200);
  assert.equal(early.json.finalLink, null);
  assert.ok(!JSON.stringify(early.json).includes('photos.gradstudio.test'));

  await pool.query('update bookings set remaining_paid = true where id = $1', ['GS-1023']);
  const paid = await get('GS-1023', linh);
  assert.equal(paid.json.finalLink, url);
  assert.equal(paid.json.paymentStatus, 'Đã thanh toán đủ');
  assert.deepEqual(paid.json.remaining, { percent: 70, amount: 1260000, status: 'Đã thanh toán' });

  const replaced = await setLink('GS-1023', { url: 'https://photos.gradstudio.test/GS-1023-v2' });
  assert.equal(replaced.json.finalLink, 'https://photos.gradstudio.test/GS-1023-v2');
});

test('G10 a bad link gets 400 on url; a customer, staff, no token, or an unknown booking is refused', async () => {
  for (const url of [
    'http://example.com/anh',
    'ftp://x/y',
    'https://',
    '',
    12,
    null,
    'https://x.test/' + 'a'.repeat(500),
    'javascript:alert(1)',
  ]) {
    const r = await setLink('GS-1023', { url });
    assert.equal(r.status, 400, String(url).slice(0, 30));
    assert.ok(r.json.error.fields.url, String(url).slice(0, 30));
  }
  assert.equal((await setLink('GS-1023', {})).status, 400);
  const extra = await setLink('GS-1023', { url: 'https://photos.gradstudio.test/a', status: 'Hoàn thành' });
  assert.equal(extra.status, 400);
  assert.ok(extra.json.error.fields.status);

  assert.equal((await setLink('GS-1023', { url: 'https://photos.gradstudio.test/a' }, null)).status, 401);
  for (const token of [linh, mai, superadmin])
    assert.equal((await setLink('GS-1023', { url: 'https://photos.gradstudio.test/a' }, token)).status, 403);
  assert.equal((await setLink('GS-9999', { url: 'https://photos.gradstudio.test/a' })).status, 404);
});
