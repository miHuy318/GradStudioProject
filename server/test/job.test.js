import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { resetDatabase, startApp, testPool } from './helpers.js';

const pool = testPool();
let t;
let linh, thao, mai, tuan, phuong, superadmin;
before(async () => {
  await resetDatabase(pool);
  t = await startApp({ pool });
  [linh, thao, mai, tuan, phuong, superadmin] = await Promise.all(
    ['linh', 'thao', 'mai', 'tuan', 'staff3', 'superadmin'].map((n) => t.login(n)),
  );
});
after(async () => {
  await t.close();
  await pool.end();
});

const get = (path, token) => t.request('GET', path, { token });
const patch = (id, body, token) => t.request('PATCH', `/api/jobs/${id}`, { token, body });
const LIST = ['bookingId', 'customerName', 'date', 'end', 'id', 'kind', 'room', 'shootType', 'start', 'status'];
const DETAIL = [...LIST, 'packageName', 'previewCount', 'staff'].sort();

test('G8 a staff member lists their own jobs, in order of date and time', async () => {
  const r = await get('/api/jobs', tuan);
  assert.equal(r.status, 200);
  assert.deepEqual(
    r.json.map((j) => j.id),
    ['j-2001', 'j-2003'],
  );
  assert.deepEqual(Object.keys(r.json[0]).sort(), LIST);
  assert.deepEqual(r.json[0], {
    id: 'j-2001',
    bookingId: 'GS-1023',
    kind: 'shoot',
    status: 'Đang thực hiện',
    date: '2026-10-17',
    start: '10:00',
    end: '12:00',
    room: { id: 'room-b', name: 'Phòng B' },
    customerName: 'Linh',
    shootType: 'Tốt nghiệp cá nhân',
  });
  const m = await get('/api/jobs', mai);
  assert.deepEqual(
    m.json.map((j) => j.id),
    ['j-2002'],
  );
  assert.equal(m.json[0].room, null);
  assert.deepEqual((await get('/api/jobs', phuong)).json, []);
});

test('S4 the admin lists every job; a customer and the superadmin are refused', async () => {
  const r = await get('/api/jobs', thao);
  assert.equal(r.status, 200);
  assert.deepEqual(
    r.json.map((j) => j.id),
    ['j-2002', 'j-2001', 'j-2003'],
  );
  for (const token of [linh, superadmin]) {
    const x = await get('/api/jobs', token);
    assert.equal(x.status, 403);
    assert.equal(x.json.error.code, 'forbidden');
  }
  assert.equal((await get('/api/jobs')).status, 401);
});

test('G8 a job in detail has the staff member, the package and the number of previews', async () => {
  const r = await get('/api/jobs/j-2001', tuan);
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.json).sort(), DETAIL);
  assert.deepEqual(r.json.staff, { id: 'u-tuan', name: 'Tuấn' });
  assert.equal(r.json.packageName, 'Gói Tốt nghiệp Premium');
  assert.equal(r.json.previewCount, 6);
  assert.equal((await get('/api/jobs/j-2003', tuan)).json.previewCount, 0);
  assert.equal((await get('/api/jobs/j-2001', thao)).status, 200);
});

test('S4 a job is for the staff member it is given to and the admin only', async () => {
  const other = await get('/api/jobs/j-2001', mai);
  assert.equal(other.status, 403);
  assert.deepEqual(other.json, { error: { code: 'forbidden', message: 'Công việc này không được giao cho bạn.' } });
  for (const token of [linh, superadmin]) assert.equal((await get('/api/jobs/j-2001', token)).status, 403);
  assert.equal((await get('/api/jobs/j-2001')).status, 401);
});

test('S1 a job id that matches nothing is 404, whatever it looks like', async () => {
  for (const id of ['j-9999', encodeURIComponent("j-2001' OR '1'='1"), '%00', 'x'.repeat(500)]) {
    for (const token of [tuan, thao]) {
      const r = await get(`/api/jobs/${id}`, token);
      assert.equal(r.status, 404, id);
      assert.deepEqual(r.json, { error: { code: 'not_found', message: 'Không tìm thấy công việc.' } });
    }
  }
});

test('G8 a job moves one step forward at a time, and only for the staff member it is given to', async () => {
  const skip = await patch('j-2003', { status: 'Hoàn thành' }, tuan);
  assert.equal(skip.status, 409);
  assert.equal(skip.json.error.code, 'invalid_state');
  assert.equal(skip.json.error.message, 'Công việc phải chuyển qua Đang thực hiện trước.');

  const same = await patch('j-2003', { status: 'Chưa bắt đầu' }, tuan);
  assert.equal(same.status, 409);

  const start = await patch('j-2003', { status: 'Đang thực hiện' }, tuan);
  assert.equal(start.status, 200);
  assert.equal(start.json.status, 'Đang thực hiện');
  assert.deepEqual(Object.keys(start.json).sort(), DETAIL);
  assert.equal((await get('/api/jobs/j-2003', thao)).json.status, 'Đang thực hiện');

  assert.equal((await patch('j-2003', { status: 'Chưa bắt đầu' }, tuan)).status, 409, 'not backwards');
  assert.equal((await patch('j-2003', { status: 'Đang thực hiện' }, tuan)).status, 409, 'not the same again');

  const done = await patch('j-2001', { status: 'Hoàn thành' }, tuan);
  assert.equal(done.status, 200);
  assert.equal(done.json.status, 'Hoàn thành');
  assert.equal((await patch('j-2001', { status: 'Hoàn thành' }, tuan)).status, 409);
});

test('S4 only the staff member a job is given to changes it', async () => {
  const before = (await get('/api/jobs/j-2003', thao)).json.status;
  const asAdmin = await patch('j-2003', { status: 'Hoàn thành' }, thao);
  assert.equal(asAdmin.status, 403);
  assert.deepEqual(asAdmin.json, {
    error: { code: 'forbidden', message: 'Chỉ nhân viên được giao mới cập nhật công việc.' },
  });
  for (const token of [mai, phuong, linh, superadmin])
    assert.equal((await patch('j-2003', { status: 'Hoàn thành' }, token)).status, 403);
  assert.equal((await patch('j-2003', { status: 'Hoàn thành' }, undefined)).status, 401);
  assert.equal((await patch('j-9999', { status: 'Hoàn thành' }, tuan)).status, 404);
  assert.equal((await get('/api/jobs/j-2003', thao)).json.status, before);
});

test('G8 a status that is not one of the three names gets 400 on status', async () => {
  for (const body of [
    {},
    { status: 'Đang làm' },
    { status: 5 },
    { status: null },
    { status: ['Hoàn thành'] },
    { status: "Hoàn thành' OR '1'='1" },
  ]) {
    const r = await patch('j-2003', body, tuan);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(r.json.error.fields.status, 'Chọn Chưa bắt đầu, Đang thực hiện hoặc Hoàn thành.');
  }
  const extra = await patch('j-2003', { status: 'Hoàn thành', staffId: 'u-mai' }, tuan);
  assert.equal(extra.status, 400);
  assert.ok(extra.json.error.fields.staffId);
});
