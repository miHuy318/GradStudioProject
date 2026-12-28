import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { resetDatabase, startApp, testPool } from './helpers.js';

const pool = testPool();
let t;
let dir;
let linh, khoa, thao, mai, tuan, phuong, superadmin;
before(async () => {
  await resetDatabase(pool);
  dir = await mkdtemp(path.join(tmpdir(), 'gradstudio-uploads-'));
  t = await startApp({ pool, uploadDir: dir });
  [linh, khoa, thao, mai, tuan, phuong, superadmin] = await Promise.all(
    ['linh', 'customer2', 'thao', 'mai', 'tuan', 'staff3', 'superadmin'].map((n) => t.login(n)),
  );
});
after(async () => {
  await t.close();
  await pool.end();
  await rm(dir, { recursive: true, force: true });
});

// What the first bytes of a real file look like.
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
const fill = (head, size) => Buffer.concat([head, Buffer.alloc(Math.max(0, size - head.length), 0x20)]);
const MB2 = 2 * 1024 * 1024;

async function upload(id, token, { data, name = 'anh.png', type = 'image/png', field = 'file' } = {}) {
  const form = new FormData();
  if (data) form.append(field, new Blob([data], { type }), name);
  const res = await fetch(`${t.base}/api/bookings/${id}/previews`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: data ? form : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: res.status, text, json };
}
const stored = () => readdir(dir);
const getFile = (id, photo, token) =>
  fetch(`${t.base}/api/bookings/${id}/previews/${photo}/file`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

test('S5 a PNG is stored under a name the server makes up, and shows in the gallery', async () => {
  const data = fill(PNG, 300 * 1024);
  const r = await upload('GS-1023', tuan, { data, name: 'xem-truoc-7.png' });
  assert.equal(r.status, 201, r.text);
  assert.deepEqual(r.json, {
    photo: { id: 'ph-7', title: 'xem-truoc-7.png', url: '/api/bookings/GS-1023/previews/ph-7/file', selected: false },
    count: 7,
  });
  const files = await stored();
  assert.equal(files.length, 1);
  assert.match(files[0], /^[0-9a-f-]{36}\.png$/);
  assert.ok(
    !r.text.includes(dir) && !r.text.includes(files[0]),
    'the answer shows neither the folder nor the stored name',
  );
  assert.deepEqual(await readFile(path.join(dir, files[0])), data);
  const list = await t.request('GET', '/api/bookings/GS-1023/photos', { token: linh });
  assert.equal(list.json.photos.length, 7);
  assert.equal(list.json.photos.at(-1).id, 'ph-7');
  assert.equal(Object.hasOwn(list.json.photos.at(-1), 'file'), false);
});

test('S5 a stored file is served with an image type, never as HTML, and only to people of the booking', async () => {
  const ok = await getFile('GS-1023', 'ph-7', linh);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('content-type'), 'image/png');
  assert.equal(ok.headers.get('x-content-type-options'), 'nosniff');
  assert.equal((await ok.arrayBuffer()).byteLength, 300 * 1024);
  for (const token of [thao, tuan, mai]) assert.equal((await getFile('GS-1023', 'ph-7', token)).status, 200);
  for (const token of [khoa, phuong, superadmin]) {
    const r = await getFile('GS-1023', 'ph-7', token);
    assert.equal(r.status, 403);
    assert.equal((await r.json()).error.code, 'forbidden');
  }
  assert.equal((await getFile('GS-1023', 'ph-7', null)).status, 401);
  assert.equal((await getFile('GS-1023', 'ph-99', linh)).status, 404);
  assert.equal((await getFile('GS-1023', 'ph-1', linh)).status, 404, 'a seeded photo has no file here');
  assert.equal((await getFile('GS-9999', 'ph-7', linh)).status, 404);
  for (const bad of ['..%2F..%2Fetc%2Fpasswd', '%00', 'ph-7%27%20or%20%271%27%3D%271'])
    assert.equal((await getFile('GS-1023', bad, linh)).status, 404, bad);
});

test('S5 a real JPEG named ../../index.js is stored under a made-up name inside the folder', async () => {
  const before = await stored();
  const r = await upload('GS-1023', tuan, { data: fill(JPEG, 5000), name: '../../index.js', type: 'image/jpeg' });
  assert.equal(r.status, 201, r.text);
  assert.ok(!/[\\/]/.test(r.json.photo.title), `title ${r.json.photo.title}`);
  const after = await stored();
  assert.equal(after.length, before.length + 1);
  const made = after.find((f) => !before.includes(f));
  assert.match(made, /^[0-9a-f-]{36}\.jpg$/);
  assert.ok((await stat(path.join(dir, made))).isFile());
  const served = await getFile('GS-1023', r.json.photo.id, linh);
  assert.equal(served.headers.get('content-type'), 'image/jpeg');
});

test('S5 a file that is not a JPEG or a PNG is refused whatever its name or declared type, and nothing is stored', async () => {
  const before = await stored();
  const refused = {
    'html named photo.jpg, declared image/jpeg': {
      data: Buffer.from('<html><script>alert(1)</script></html>'),
      name: 'photo.jpg',
      type: 'image/jpeg',
    },
    'html named photo.png, declared image/png': {
      data: Buffer.from('<!doctype html><h1>x</h1>'),
      name: 'photo.png',
      type: 'image/png',
    },
    'a text file': { data: Buffer.from('ghi chu'), name: 'ghi-chu.txt', type: 'text/plain' },
    'a GIF named photo.png': { data: fill(Buffer.from('GIF89a'), 500), name: 'photo.png', type: 'image/png' },
    'an SVG with script': {
      data: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>'),
      name: 'a.svg',
      type: 'image/svg+xml',
    },
    'an empty file': { data: Buffer.alloc(0), name: 'empty.png', type: 'image/png' },
    'a script named .jpg': { data: Buffer.from('#!/bin/sh\nrm -rf /\n'), name: 'run.jpg', type: 'image/jpeg' },
  };
  for (const [what, file] of Object.entries(refused)) {
    const r = await upload('GS-1023', tuan, file);
    assert.equal(r.status, 400, what);
    assert.equal(r.json.error.code, 'validation_failed', what);
    assert.ok(r.json.error.fields.file, what);
  }
  assert.deepEqual(await stored(), before);
});

test('S5 the limit is 2 MB: exactly 2 MB is accepted, one byte more is refused and not stored', async () => {
  const ok = await upload('GS-1023', tuan, { data: fill(PNG, MB2) });
  assert.equal(ok.status, 201, ok.text);
  const before = await stored();
  const over = await upload('GS-1023', tuan, { data: fill(PNG, MB2 + 1) });
  assert.ok(over.status === 400 || over.status === 413, `answered ${over.status}`);
  assert.equal(over.json.error.fields?.file, 'Ảnh tối đa 2 MB.');
  const big = await upload('GS-1023', tuan, { data: fill(PNG, 6 * MB2) });
  assert.ok(big.status === 400 || big.status === 413);
  assert.deepEqual(await stored(), before);
  const count = (await t.request('GET', '/api/bookings/GS-1023/photos', { token: linh })).json.photos.length;
  assert.equal(count, 9, 'only the three accepted files are previews');
});

test('S5 no file, another field name or a body that is not multipart is 400 on file', async () => {
  const before = await stored();
  const none = await upload('GS-1023', tuan, {});
  assert.equal(none.status, 400);
  assert.ok(none.json.error.fields.file);
  const other = await upload('GS-1023', tuan, { data: fill(PNG, 100), field: 'image' });
  assert.equal(other.status, 400);
  assert.ok(other.json.error.fields.file);
  const json = await t.request('POST', '/api/bookings/GS-1023/previews', { token: tuan, body: { file: 'x' } });
  assert.equal(json.status, 400);
  assert.ok(json.json.error.fields.file);
  const broken = await t.request('POST', '/api/bookings/GS-1023/previews', {
    token: tuan,
    raw: '--x\r\nbroken',
    headers: { 'Content-Type': 'multipart/form-data; boundary=x' },
  });
  assert.equal(broken.status, 400);
  assert.ok(!/at |\.js:|node_modules/.test(broken.text), 'no stack in the answer');
  assert.deepEqual(await stored(), before);
});

test('S4 only a staff member with a job on the booking uploads; a refused person stores nothing', async () => {
  const before = await stored();
  const data = fill(PNG, 1000);
  for (const token of [linh, khoa, thao, superadmin, phuong]) {
    const r = await upload('GS-1023', token, { data });
    assert.equal(r.status, 403);
    assert.equal(r.json.error.message, 'Chỉ nhân viên được giao mới thêm ảnh xem trước.');
  }
  assert.equal((await upload('GS-1023', null, { data })).status, 401);
  assert.equal((await upload('GS-9999', tuan, { data })).status, 404);
  assert.equal((await upload('GS-1021', mai, { data })).status, 403, 'Mai has no job on GS-1021');
  assert.deepEqual(await stored(), before);
});

test('S5 a finished booking takes no more previews', async () => {
  const before = await stored();
  await pool.query("update bookings set status = 'Hoàn thành' where id = 'GS-1021'");
  try {
    const r = await upload('GS-1021', tuan, { data: fill(PNG, 1000) });
    assert.equal(r.status, 409);
    assert.equal(r.json.error.code, 'invalid_state');
    assert.deepEqual(await stored(), before);
  } finally {
    await pool.query("update bookings set status = 'Đã đặt lịch' where id = 'GS-1021'");
  }
});

test('R5 an uploaded photo can be chosen by the customer', async () => {
  const r = await t.request('PUT', '/api/bookings/GS-1023/selection', {
    token: linh,
    body: { photoIds: ['ph-7', 'ph-1'] },
  });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.selectedCount, 2);
  assert.equal(r.json.photos.find((p) => p.id === 'ph-7').selected, true);
});
