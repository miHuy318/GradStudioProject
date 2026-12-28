import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { resetDatabase, startApp, testPool } from './helpers.js';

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

const keys = (o) => Object.keys(o).sort();

test('catalogue: services need no token and have the fields of the contract', async () => {
  const r = await t.request('GET', '/api/services');
  assert.equal(r.status, 200);
  assert.equal(r.json.length, 3);
  assert.deepEqual(
    r.json.map((s) => s.id),
    ['sv-yearbook', 'sv-graduation', 'sv-portrait'],
  );
  for (const s of r.json) {
    assert.deepEqual(keys(s), ['description', 'fromPrice', 'id', 'name', 'priceUnit', 'shootTypes']);
    assert.equal(typeof s.fromPrice, 'number');
    assert.ok(Array.isArray(s.shootTypes) && s.shootTypes.length > 0);
  }
  assert.equal(r.json[1].fromPrice, 1800000);
});

test('catalogue: packages, with and without the serviceId filter', async () => {
  const all = await t.request('GET', '/api/packages');
  assert.equal(all.status, 200);
  assert.equal(all.json.length, 4);
  for (const p of all.json) {
    assert.deepEqual(keys(p), [
      'description',
      'durationHours',
      'id',
      'includes',
      'maxPhotos',
      'name',
      'price',
      'priceUnit',
      'serviceId',
    ]);
  }
  const grad = await t.request('GET', '/api/packages?serviceId=sv-graduation');
  assert.equal(grad.status, 200);
  assert.ok(grad.json.length >= 1 && grad.json.every((p) => p.serviceId === 'sv-graduation'));
  const premium = grad.json.find((p) => p.id === 'pk-grad-premium');
  assert.equal(premium.price, 1800000);
  assert.equal(premium.maxPhotos, 30);
  const none = await t.request('GET', '/api/packages?serviceId=sv-unknown');
  assert.equal(none.status, 200);
  assert.deepEqual(none.json, []);
});

test('catalogue: extras', async () => {
  const r = await t.request('GET', '/api/extras');
  assert.equal(r.status, 200);
  assert.equal(r.json.length, 2);
  for (const e of r.json) assert.deepEqual(keys(e), ['description', 'id', 'name', 'price']);
  assert.equal(r.json.find((e) => e.id === 'ex-makeup').price, 400000);
});

test('catalogue: photos and reviews, with the serviceId filter', async () => {
  const photos = await t.request('GET', '/api/photos');
  assert.equal(photos.status, 200);
  assert.equal(photos.json.length, 6);
  for (const p of photos.json) {
    assert.deepEqual(keys(p), ['id', 'serviceId', 'title', 'url']);
    assert.match(p.url, /^\/samples\//);
  }
  const gradPhotos = await t.request('GET', '/api/photos?serviceId=sv-graduation');
  assert.ok(gradPhotos.json.length >= 1 && gradPhotos.json.every((p) => p.serviceId === 'sv-graduation'));

  const reviews = await t.request('GET', '/api/reviews');
  assert.equal(reviews.status, 200);
  assert.equal(reviews.json.length, 4);
  for (const v of reviews.json) {
    assert.deepEqual(keys(v), ['author', 'date', 'id', 'rating', 'serviceId', 'text']);
    assert.ok(Number.isInteger(v.rating) && v.rating >= 1 && v.rating <= 5);
  }
  const gradReviews = await t.request('GET', '/api/reviews?serviceId=sv-graduation');
  assert.ok(gradReviews.json.length >= 1 && gradReviews.json.every((v) => v.serviceId === 'sv-graduation'));
});

test('S1 the serviceId filter takes injection strings as plain text', async () => {
  const bad = [
    "' OR '1'='1",
    "sv-graduation' OR 1=1 --",
    "'; DROP TABLE packages; --",
    '%27%20OR%201=1',
    'sv-graduation%00',
  ];
  for (const path of ['packages', 'photos', 'reviews']) {
    for (const s of bad) {
      const r = await t.request('GET', `/api/${path}?serviceId=${encodeURIComponent(s)}`);
      assert.equal(r.status, 200, `${path} ${s}`);
      assert.deepEqual(r.json, [], `${path} ${s}`);
    }
    // The same query given twice (an array in the parser) is answered, not a 500.
    const twice = await t.request('GET', `/api/${path}?serviceId=a&serviceId=b`);
    assert.ok(twice.status === 200 || twice.status === 400, `${path} repeated: ${twice.status}`);
    // The tables are still there.
    const ok = await t.request('GET', `/api/${path}`);
    assert.ok(ok.json.length > 0);
  }
});
