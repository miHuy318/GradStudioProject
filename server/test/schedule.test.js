import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { resetDatabase, startApp, testPool } from './helpers.js';

const pool = testPool();
let t;
let thao, linh, mai;
before(async () => {
  await resetDatabase(pool);
  t = await startApp({ pool });
  [thao, linh, mai] = await Promise.all(['thao', 'linh', 'mai'].map((n) => t.login(n)));
});
after(async () => {
  await t.close();
  await pool.end();
});

const makeup = (staffId, start, end) => ({ kind: 'makeup', staffId, roomId: null, start, end });
const shoot = (staffId, roomId, start, end) => ({ kind: 'shoot', staffId, roomId, start, end });
// A token of null means "no Authorization header" (a default parameter would turn undefined into a token).
const check = (body, token) =>
  t.request('POST', '/api/schedule/check', { token: token === null ? undefined : (token ?? thao), body });

// The brief's story: Mai is busy 08:00-12:00 and Phòng A 14:00-16:00 on 2026-10-24.
const DAY = '2026-10-24';

test('resources: the admin gets the staff and the rooms; nobody else does', async () => {
  const r = await t.request('GET', '/api/resources', { token: thao });
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.json).sort(), ['rooms', 'staff']);
  assert.deepEqual(r.json.rooms.map((x) => x.id).sort(), ['room-a', 'room-b']);
  assert.deepEqual(
    r.json.rooms.find((x) => x.id === 'room-b'),
    { id: 'room-b', name: 'Phòng B' },
  );
  assert.deepEqual(
    r.json.staff.find((x) => x.id === 'u-mai'),
    { id: 'u-mai', name: 'Mai', skill: 'makeup' },
  );
  assert.deepEqual(
    r.json.staff.find((x) => x.id === 'u-tuan'),
    { id: 'u-tuan', name: 'Tuấn', skill: 'photographer' },
  );
  assert.ok(r.json.staff.every((s) => !('email' in s) && !('role' in s)));
  assert.equal((await t.request('GET', '/api/resources')).status, 401);
  for (const token of [linh, mai]) assert.equal((await t.request('GET', '/api/resources', { token })).status, 403);
});

test('R1 the check is for the admin only', async () => {
  const body = { date: DAY, slots: [shoot('u-tuan', 'room-b', '14:00', '16:00')] };
  assert.equal((await check(body, null)).status, 401);
  for (const token of [linh, mai]) {
    const r = await check(body, token);
    assert.equal(r.status, 403);
    assert.equal(r.json.error.code, 'forbidden');
  }
});

test('R1 a person who is busy clashes, and the answer says who and when', async () => {
  const r = await check({
    date: DAY,
    slots: [makeup('u-mai', '09:00', '10:00'), shoot('u-tuan', 'room-b', '10:00', '12:00')],
  });
  assert.equal(r.status, 200);
  assert.equal(r.json.clash, true);
  assert.ok(r.json.reasons.length >= 1);
  assert.match(r.json.reasons[0], /Mai/);
  assert.match(r.json.reasons[0], /08:00/);
  assert.match(r.json.reasons[0], /12:00/);
  assert.match(r.json.message, /^Trùng lịch/);
  assert.deepEqual(Object.keys(r.json).sort(), ['alternative', 'clash', 'message', 'reasons']);
});

test('R1 the time the studio proposes (make-up with Mai, shoot with Tuấn in Phòng B) is free', async () => {
  const r = await check({
    date: DAY,
    slots: [makeup('u-mai', '13:00', '14:00'), shoot('u-tuan', 'room-b', '14:00', '16:00')],
  });
  assert.equal(r.status, 200);
  assert.equal(r.json.clash, false);
  assert.deepEqual(r.json.reasons, []);
  assert.match(r.json.message, /^Không trùng lịch/);
});

test('R1 a room that is busy clashes, and so does a booking with its deposit paid', async () => {
  const room = await check({ date: DAY, slots: [shoot('u-tuan', 'room-a', '14:00', '16:00')] });
  assert.equal(room.json.clash, true);
  assert.match(room.json.reasons.join(' '), /Phòng A/);

  // GS-1021 (Đã đặt lịch): 2026-10-28, Tuấn in Phòng A, 09:00-10:00.
  const person = await check({ date: '2026-10-28', slots: [shoot('u-tuan', 'room-b', '09:30', '10:30')] });
  assert.equal(person.json.clash, true);
  assert.match(person.json.reasons.join(' '), /Tuấn/);
  const sameRoom = await check({ date: '2026-10-28', slots: [shoot('u-phuong', 'room-a', '09:30', '10:30')] });
  assert.equal(sameRoom.json.clash, true);
  assert.match(sameRoom.json.reasons.join(' '), /Phòng A/);
  // Touching is not overlapping.
  const touching = await check({
    date: '2026-10-28',
    slots: [shoot('u-tuan', 'room-a', '10:00', '12:00'), makeup('u-mai', '08:00', '09:00')],
  });
  assert.equal(touching.json.clash, false);
  // The same time on another day is free.
  const otherDay = await check({ date: '2026-10-29', slots: [shoot('u-tuan', 'room-a', '09:00', '10:00')] });
  assert.equal(otherDay.json.clash, false);
});

test('R1 only a booking with its deposit paid holds a time: Chờ cọc 30% does not, Đã hủy frees it again', async () => {
  const date = '2026-11-03';
  const slots = [shoot('u-tuan', 'room-b', '09:00', '11:00')];
  await pool.query(
    `insert into bookings (id, customer_id, package_id, shoot_type, date, slots, status, price)
     values ('GS-9001', 'u-linh', 'pk-grad-premium', 'Tốt nghiệp cá nhân', $1, $2, 'Chờ cọc 30%', 1800000)`,
    [date, JSON.stringify(slots)],
  );
  const state = async () => (await check({ date, slots })).json.clash;
  assert.equal(await state(), false, 'Chờ cọc 30%');
  for (const [status, clash] of [
    ['Đã đặt lịch', true],
    ['Hoàn thành', true],
    ['Đã hủy', false],
  ]) {
    await pool.query('update bookings set status = $1 where id = $2', [status, 'GS-9001']);
    assert.equal(await state(), clash, status);
  }
  await pool.query('delete from bookings where id = $1', ['GS-9001']);
});

test('R1 ignoreBookingId leaves out that booking when it is the one being changed', async () => {
  const slots = [shoot('u-tuan', 'room-a', '09:00', '10:00')];
  const clash = await check({ date: '2026-10-28', slots });
  assert.equal(clash.json.clash, true);
  const own = await check({ date: '2026-10-28', slots, ignoreBookingId: 'GS-1021' });
  assert.equal(own.json.clash, false);
  const unknown = await check({ date: '2026-10-28', slots, ignoreBookingId: 'GS-0000' });
  assert.equal(unknown.json.clash, true);
});

test('R1 the same person or room cannot be used twice at the same time, and the studio has opening hours', async () => {
  const twicePerson = await check({
    date: '2026-11-04',
    slots: [makeup('u-mai', '09:00', '10:00'), shoot('u-mai', 'room-b', '09:30', '10:30')],
  });
  assert.equal(twicePerson.json.clash, true);
  const twiceRoom = await check({
    date: '2026-11-04',
    slots: [shoot('u-tuan', 'room-b', '09:00', '10:00'), shoot('u-phuong', 'room-b', '09:30', '10:30')],
  });
  assert.equal(twiceRoom.json.clash, true);
  const early = await check({ date: '2026-11-04', slots: [makeup('u-mai', '07:00', '08:00')] });
  assert.equal(early.json.clash, true);
  const late = await check({ date: '2026-11-04', slots: [shoot('u-tuan', 'room-b', '17:30', '18:30')] });
  assert.equal(late.json.clash, true);
  const edge = await check({
    date: '2026-11-04',
    slots: [makeup('u-mai', '08:00', '09:00'), shoot('u-tuan', 'room-b', '17:00', '18:00')],
  });
  assert.equal(edge.json.clash, false);
});

test('R1 the alternative is itself free and keeps the order, the lengths, the people and the room', async () => {
  const asked = [makeup('u-mai', '09:00', '10:00'), shoot('u-tuan', 'room-b', '10:00', '12:00')];
  const r = await check({ date: DAY, slots: asked });
  assert.equal(r.json.clash, true);
  const alt = r.json.alternative;
  assert.ok(alt && typeof alt.date === 'string' && Array.isArray(alt.slots));
  assert.equal(alt.slots.length, 2);
  const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
  alt.slots.forEach((s, i) => {
    assert.equal(s.kind, asked[i].kind);
    assert.equal(s.staffId, asked[i].staffId);
    assert.equal(s.roomId, asked[i].roomId);
    assert.equal(minutes(s.end) - minutes(s.start), minutes(asked[i].end) - minutes(asked[i].start));
  });
  assert.ok(minutes(alt.slots[1].start) >= minutes(alt.slots[0].end));
  assert.ok(r.json.message.includes(alt.slots[0].start), 'the message names the free time');
  const again = await check({ date: alt.date, slots: alt.slots });
  assert.equal(again.json.clash, false, 'the alternative passes the same check');
});

test('R1 a bad check gets 400 with a message for each wrong field and changes nothing', async () => {
  const good = [shoot('u-tuan', 'room-b', '14:00', '16:00')];
  let r = await check({ date: DAY, slots: [] });
  assert.equal(r.status, 400);
  assert.equal(r.json.error.fields.slots, 'Chọn ít nhất một khung giờ.');
  r = await check({});
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.date && r.json.error.fields.slots);
  for (const date of ['24/10/2026', '2026-13-01', '2026-02-30', 20261024, null]) {
    r = await check({ date, slots: good });
    assert.equal(r.status, 400, String(date));
    assert.ok(r.json.error.fields.date, String(date));
  }
  const badSlots = [
    [shoot('u-tuan', 'room-b', '16:00', '14:00')],
    [shoot('u-tuan', 'room-b', '14:00', '14:00')],
    [shoot('u-tuan', 'room-b', '2pm', '4pm')],
    [shoot('u-tuan', null, '14:00', '16:00')],
    [shoot('u-tuan', 'room-z', '14:00', '16:00')],
    [shoot('u-nobody', 'room-b', '14:00', '16:00')],
    [shoot('u-linh', 'room-b', '14:00', '16:00')],
    [{ kind: 'dance', staffId: 'u-tuan', roomId: null, start: '14:00', end: '15:00' }],
    [{ ...makeup('u-mai', '13:00', '14:00'), roomId: 'room-a' }],
    [{ ...makeup('u-mai', '13:00', '14:00'), price: 1 }],
    ['not an object'],
    Array.from({ length: 5 }, (_, i) => makeup('u-mai', `0${8 + i}:00`, `0${9 + i}:00`)),
  ];
  for (const slots of badSlots) {
    r = await check({ date: DAY, slots });
    assert.equal(r.status, 400, JSON.stringify(slots));
    assert.ok(
      Object.keys(r.json.error.fields).some((k) => k === 'slots' || k.startsWith('slots.')),
      JSON.stringify(r.json.error.fields),
    );
  }
  r = await check({ date: DAY, slots: good, ignoreBookingId: 5 });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.ignoreBookingId);
  r = await check({ date: DAY, slots: good, extra: true });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.extra);
});

test('S1 text in the date, the slots and ignoreBookingId never reaches the SQL', async () => {
  const evil = "x' OR '1'='1'; DROP TABLE bookings; --";
  for (const body of [
    { date: evil, slots: [shoot('u-tuan', 'room-b', '14:00', '16:00')] },
    { date: DAY, slots: [shoot(evil, 'room-b', '14:00', '16:00')] },
    { date: DAY, slots: [shoot('u-tuan', evil, '14:00', '16:00')] },
    { date: DAY, slots: [shoot('u-tuan', 'room-b', evil, '16:00')] },
    { date: DAY, slots: [shoot('u-tuan', 'room-b', '14:00', '16:00')], ignoreBookingId: evil },
  ]) {
    const r = await check(body);
    assert.ok(r.status === 400 || r.status === 200, `${r.status} for ${JSON.stringify(body).slice(0, 60)}`);
  }
  const n = (await pool.query('select count(*)::int as n from bookings')).rows[0].n;
  assert.equal(n, 2);
});
