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

const makeup = (staffId, start, end) => ({ kind: 'makeup', staffId, roomId: null, start, end });
const shoot = (staffId, roomId, start, end) => ({ kind: 'shoot', staffId, roomId, start, end });
// A token of null means "no Authorization header" (a default parameter would turn undefined into a token).
const who = (token, fallback) => (token === null ? undefined : (token ?? fallback));
const propose = (id, body, token) =>
  t.request('POST', `/api/conversations/${id}/proposals`, { token: who(token, thao), body });
const answer = (id, body, token) =>
  t.request('POST', `/api/conversations/${id}/agreement`, { token: who(token, linh), body });
const detail = (id, token = thao) => t.request('GET', `/api/conversations/${id}`, { token });

const DAY = '2026-10-24';
const MORNING = [makeup('u-mai', '09:00', '10:00'), shoot('u-tuan', 'room-b', '10:00', '12:00')];
const AFTERNOON = [makeup('u-mai', '14:00', '15:00'), shoot('u-tuan', 'room-b', '15:00', '17:00')];
const STORY = [makeup('u-mai', '13:00', '14:00'), shoot('u-tuan', 'room-b', '14:00', '16:00')];

test('R1 a proposal over a time that is not free gets 409 schedule_clash and creates nothing', async () => {
  const before = (await detail('c-1001')).json.messages.length;
  const r = await propose('c-1001', { date: DAY, slots: MORNING });
  assert.equal(r.status, 409);
  assert.equal(r.json.error.code, 'schedule_clash');
  assert.match(r.json.error.message, /Mai/);
  assert.match(r.json.error.message, /12:00/);
  const after = await detail('c-1001');
  assert.equal(after.json.messages.length, before);
  assert.equal(after.json.proposal, null);

  const room = await propose('c-1001', { date: DAY, slots: [shoot('u-tuan', 'room-a', '14:00', '16:00')] });
  assert.equal(room.status, 409);
  assert.equal(room.json.error.code, 'schedule_clash');
});

test('R1 a proposal that is only waiting for the customer holds nothing: two conversations may be offered the same time', async () => {
  const first = await propose('c-1001', { date: DAY, slots: AFTERNOON });
  assert.equal(first.status, 201);
  const second = await propose('c-1003', { date: DAY, slots: AFTERNOON });
  assert.equal(second.status, 201, 'only a booking with the deposit paid blocks a time');
});

test('G5 the admin proposes a time: the proposal is open, the chat shows it, and the conversation is being advised', async () => {
  const r = await propose('c-1004', { date: DAY, slots: STORY });
  assert.equal(r.status, 201);
  assert.match(r.json.proposal.id, /^pr-\d+$/);
  assert.equal(r.json.proposal.status, 'open');
  assert.equal(r.json.proposal.date, DAY);
  assert.deepEqual(r.json.proposal.slots, STORY);
  assert.match(r.json.proposal.proposedAt, /\+07:00$/);
  assert.equal(r.json.message.kind, 'proposal');
  assert.deepEqual(r.json.message.sender, { id: 'u-thao', name: 'Thảo', role: 'admin' });
  assert.match(r.json.message.text, /13:00-14:00/);
  assert.match(r.json.message.text, /Mai/);
  assert.match(r.json.message.text, /Phòng B/);
  const d = await detail('c-1004', await t.login('thao'));
  assert.equal(d.json.status, 'Đang tư vấn');
  assert.deepEqual(d.json.proposal, r.json.proposal);
  assert.equal(d.json.messages.at(-1).id, r.json.message.id);
});

test('S4 only an admin proposes, and only in a conversation that exists', async () => {
  const body = { date: DAY, slots: STORY };
  for (const token of [linh, mai, superadmin]) {
    const r = await propose('c-1002', body, token);
    assert.equal(r.status, 403);
    assert.equal(r.json.error.code, 'forbidden');
  }
  assert.equal((await propose('c-1002', body, null)).status, 401);
  assert.equal((await propose('c-9999', body)).status, 404);
  assert.equal((await detail('c-1002')).json.proposal, null);
});

test('G5 a bad proposal gets 400 with a message for each wrong field; a finished conversation takes none', async () => {
  let r = await propose('c-1002', { date: DAY, slots: [] });
  assert.equal(r.status, 400);
  assert.equal(r.json.error.fields.slots, 'Chọn ít nhất một khung giờ.');
  r = await propose('c-1002', { date: 'tomorrow', slots: STORY });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.date);
  r = await propose('c-1002', { date: DAY, slots: STORY, status: 'agreed' });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.status);
  r = await propose('c-1005', { date: DAY, slots: STORY });
  assert.equal(r.status, 409);
  assert.equal(r.json.error.code, 'invalid_state');
});

test('G6 the whole agreement story: decline, a new proposal replaces the old one, agree, answer again', async () => {
  // Nothing to answer yet.
  const none = await answer('c-1002', { decision: 'agreed' }, khoa);
  assert.equal(none.status, 409);
  assert.equal(none.json.error.code, 'no_open_proposal');

  // c-1001 already has an open proposal (AFTERNOON) from the R1 test above.
  const declined = await answer('c-1001', { decision: 'declined' });
  assert.equal(declined.status, 200);
  assert.equal(declined.json.status, 'Đang tư vấn');
  assert.equal(declined.json.proposal.status, 'declined');
  assert.deepEqual(declined.json.proposal.slots, AFTERNOON);
  assert.equal(declined.json.message.kind, 'agreement');
  assert.deepEqual(declined.json.message.sender, { id: 'u-linh', name: 'Linh', role: 'customer' });

  // Declining again: no proposal is open any more.
  assert.equal((await answer('c-1001', { decision: 'declined' })).status, 409);

  // A new proposal, then another: the first becomes replaced.
  const p2 = await propose('c-1001', { date: DAY, slots: AFTERNOON });
  assert.equal(p2.status, 201);
  const p3 = await propose('c-1001', { date: DAY, slots: STORY });
  assert.equal(p3.status, 201);
  assert.notEqual(p3.json.proposal.id, p2.json.proposal.id);
  const saved = (await pool.query('select proposals from conversations where id = $1', ['c-1001'])).rows[0].proposals;
  const status = Object.fromEntries(saved.map((p) => [p.id, p.status]));
  assert.equal(status[p2.json.proposal.id], 'replaced');
  assert.equal(status[p3.json.proposal.id], 'open');
  assert.equal(saved.filter((p) => p.status === 'open').length, 1);

  const agreed = await answer('c-1001', { decision: 'agreed' });
  assert.equal(agreed.status, 200);
  assert.equal(agreed.json.status, 'Đã chốt lịch');
  assert.equal(agreed.json.proposal.status, 'agreed');
  assert.equal(agreed.json.proposal.id, p3.json.proposal.id);
  assert.deepEqual(agreed.json.proposal.slots, STORY);
  assert.equal(agreed.json.message.kind, 'agreement');
  const d = await detail('c-1001');
  assert.equal(d.json.status, 'Đã chốt lịch');
  assert.equal(d.json.proposal.status, 'agreed');
  assert.equal(d.json.bookingId, null);

  const again = await answer('c-1001', { decision: 'agreed' });
  assert.equal(again.status, 409);
  assert.equal(again.json.error.code, 'no_open_proposal');
});

test('S4 only the customer of the conversation answers a proposal', async () => {
  // c-1004 has an open proposal for Hân, who has no demo account: Linh, Khoa, the admin and staff may not answer it.
  for (const token of [linh, khoa, thao, mai, superadmin]) {
    const r = await answer('c-1004', { decision: 'agreed' }, token);
    assert.equal(r.status, 403);
    assert.equal(r.json.error.code, 'forbidden');
  }
  assert.equal((await answer('c-1004', { decision: 'agreed' }, null)).status, 401);
  assert.equal((await answer('c-9999', { decision: 'agreed' })).status, 404);
  const d = await detail('c-1004');
  assert.equal(d.json.proposal.status, 'open');
});

test('G6 a bad answer gets 400 on decision', async () => {
  for (const body of [
    {},
    { decision: 'maybe' },
    { decision: true },
    { decision: 'AGREED' },
    { decision: ['agreed'] },
  ]) {
    const r = await answer('c-1003', body, await t.login('customer2'));
    // c-1003 belongs to Bảo, so Khoa gets 403 before anything else is looked at.
    assert.ok(r.status === 400 || r.status === 403, JSON.stringify(body));
  }
  // A conversation Linh owns, no open proposal left: a bad decision is still a 400 first.
  for (const body of [
    {},
    { decision: 'maybe' },
    { decision: true },
    { decision: 'AGREED' },
    { decision: ['agreed'] },
  ]) {
    const r = await answer('c-1001', body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.ok(r.json.error.fields.decision, JSON.stringify(body));
  }
  const extra = await answer('c-1001', { decision: 'agreed', proposalId: 'pr-1' });
  assert.equal(extra.status, 400);
  assert.ok(extra.json.error.fields.proposalId);
});
