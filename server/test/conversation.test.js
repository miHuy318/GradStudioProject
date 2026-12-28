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

const get = (path, token) => t.request('GET', path, { token });
const post = (path, token, body) => t.request('POST', path, { token, body });
const REQUEST = {
  shootType: 'Tốt nghiệp cá nhân',
  preferredDate: '2026-10-24',
  preferredTime: '09:00',
  extraIds: ['ex-makeup'],
};

test('chat: the admin sees every conversation, newest first, with the fields of the contract', async () => {
  const r = await get('/api/conversations', thao);
  assert.equal(r.status, 200);
  assert.deepEqual(
    r.json.map((c) => c.id),
    ['c-1001', 'c-1002', 'c-1003', 'c-1004', 'c-1005'],
  );
  assert.deepEqual(Object.keys(r.json[0]).sort(), [
    'customer',
    'id',
    'lastMessage',
    'shootType',
    'status',
    'updatedAt',
  ]);
  assert.deepEqual(r.json[0].customer, { id: 'u-linh', name: 'Linh' });
  assert.deepEqual(r.json[0].lastMessage, {
    text: 'Để mình kiểm tra lịch cho bạn nhé.',
    sentAt: '2026-10-20T17:21:00+07:00',
    senderName: 'Thảo',
  });
  assert.equal(r.json[0].status, 'Đang tư vấn');
});

test('S4 a customer lists only their own conversations; staff and superadmin get 403; no token gets 401', async () => {
  const mine = await get('/api/conversations', linh);
  assert.equal(mine.status, 200);
  assert.deepEqual(
    mine.json.map((c) => c.id),
    ['c-1001'],
  );
  const hers = await get('/api/conversations', khoa);
  assert.deepEqual(
    hers.json.map((c) => c.id),
    ['c-1002'],
  );
  for (const token of [mai, superadmin]) {
    const r = await get('/api/conversations', token);
    assert.equal(r.status, 403);
    assert.equal(r.json.error.code, 'forbidden');
  }
  const none = await get('/api/conversations');
  assert.equal(none.status, 401);
  assert.equal(none.json.error.code, 'unauthenticated');
});

test('S4 a conversation is for its customer and the admin only', async () => {
  const own = await get('/api/conversations/c-1001', linh);
  assert.equal(own.status, 200);
  assert.deepEqual(Object.keys(own.json).sort(), ['bookingId', 'customer', 'id', 'messages', 'proposal', 'status']);
  assert.equal(own.json.bookingId, null);
  assert.equal(own.json.proposal, null);
  assert.deepEqual(
    own.json.messages.map((m) => m.id),
    ['m-1', 'm-2'],
  );
  assert.deepEqual(own.json.messages[1].sender, { id: 'u-thao', name: 'Thảo', role: 'admin' });
  for (const k of ['kind', 'text', 'payload', 'sentAt']) assert.ok(k in own.json.messages[0], k);

  assert.equal((await get('/api/conversations/c-1001', thao)).status, 200);
  const other = await get('/api/conversations/c-1002', linh);
  assert.equal(other.status, 403);
  assert.equal(other.json.error.code, 'forbidden');
  for (const token of [mai, superadmin]) assert.equal((await get('/api/conversations/c-1001', token)).status, 403);
  assert.equal((await get('/api/conversations/c-1001')).status, 401);
});

test('S1 a conversation id that matches nothing is 404, whatever it looks like', async () => {
  const ids = [
    'c-9999',
    "c-1001' OR '1'='1",
    "c-1001'; DROP TABLE conversations; --",
    '..%2F..%2Fetc%2Fpasswd',
    'x'.repeat(500),
    '%00',
  ];
  for (const token of [thao, linh]) {
    for (const id of ids) {
      const r = await get(`/api/conversations/${id.includes('%') ? id : encodeURIComponent(id)}`, token);
      assert.equal(r.status, 404, id);
      assert.equal(r.json.error.code, 'not_found', id);
    }
  }
  assert.equal((await get('/api/conversations/c-1001', thao)).status, 200);
});

test('chat: a customer starts a conversation with a message', async () => {
  const r = await post('/api/conversations', linh, { message: 'Mình muốn hỏi thêm về gói Chân dung/CV.' });
  assert.equal(r.status, 201);
  assert.match(r.json.id, /^c-\d+$/);
  assert.deepEqual(r.json.customer, { id: 'u-linh', name: 'Linh' });
  assert.equal(r.json.status, 'Chưa trả lời');
  assert.equal(r.json.bookingId, null);
  assert.equal(r.json.proposal, null);
  assert.equal(r.json.messages.length, 1);
  const m = r.json.messages[0];
  assert.match(m.id, /^m-\d+$/);
  assert.deepEqual(m.sender, { id: 'u-linh', name: 'Linh', role: 'customer' });
  assert.equal(m.kind, 'text');
  assert.equal(m.text, 'Mình muốn hỏi thêm về gói Chân dung/CV.');
  assert.equal(m.payload, null);
  // It is stored and listed, first for the admin.
  assert.equal((await get('/api/conversations', thao)).json[0].id, r.json.id);
  assert.deepEqual((await get('/api/conversations', linh)).json.map((c) => c.id).sort(), ['c-1001', r.json.id].sort());
});

test('chat: a customer starts a conversation with a booking request', async () => {
  const r = await post('/api/conversations', khoa, { request: { ...REQUEST, extraIds: [] } });
  assert.equal(r.status, 201);
  assert.equal(r.json.messages[0].kind, 'request');
  assert.deepEqual(r.json.messages[0].payload, { ...REQUEST, extraIds: [] });
  const list = await get('/api/conversations', khoa);
  assert.equal(list.json.find((c) => c.id === r.json.id).shootType, 'Tốt nghiệp cá nhân');
});

test('chat: only a customer starts a conversation', async () => {
  for (const token of [thao, mai, superadmin]) {
    const r = await post('/api/conversations', token, { message: 'xin chào' });
    assert.equal(r.status, 403);
    assert.equal(r.json.error.code, 'forbidden');
  }
  assert.equal((await post('/api/conversations', undefined, { message: 'xin chào' })).status, 401);
});

test('chat: a bad new conversation gets 400 with a message for each wrong field', async () => {
  let r = await post('/api/conversations', linh, {});
  assert.equal(r.status, 400);
  assert.equal(r.json.error.code, 'validation_failed');
  assert.ok(r.json.error.fields.message);

  r = await post('/api/conversations', linh, { message: '   ' });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.message);

  r = await post('/api/conversations', linh, { message: 'x'.repeat(1001) });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.message);

  r = await post('/api/conversations', linh, { message: 42 });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.message);

  r = await post('/api/conversations', linh, { request: {} });
  assert.equal(r.status, 400);
  for (const f of ['request.shootType', 'request.preferredDate', 'request.preferredTime'])
    assert.ok(r.json.error.fields[f], f);

  const wrong = [
    [{ ...REQUEST, shootType: 'Chụp ảnh cưới' }, 'request.shootType'],
    [{ ...REQUEST, preferredDate: '24/10/2026' }, 'request.preferredDate'],
    [{ ...REQUEST, preferredDate: '2026-02-30' }, 'request.preferredDate'],
    [{ ...REQUEST, preferredTime: '07:30' }, 'request.preferredTime'],
    [{ ...REQUEST, preferredTime: '18:30' }, 'request.preferredTime'],
    [{ ...REQUEST, preferredTime: '9h' }, 'request.preferredTime'],
    [{ ...REQUEST, extraIds: ['ex-unknown'] }, 'request.extraIds'],
    [{ ...REQUEST, extraIds: 'ex-makeup' }, 'request.extraIds'],
  ];
  for (const [request, field] of wrong) {
    r = await post('/api/conversations', linh, { request });
    assert.equal(r.status, 400, field);
    assert.ok(r.json.error.fields[field], `${field} in ${JSON.stringify(r.json.error.fields)}`);
  }

  r = await post('/api/conversations', linh, { message: 'xin chào', status: 'Hoàn thành' });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.status);
  r = await post('/api/conversations', linh, { message: 'xin chào', request: { ...REQUEST, customerId: 'u-khoa' } });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields['request.customerId']);
});

test('chat: a message from the customer, a booking request, and the admin reply move the status as written', async () => {
  // c-1002 (Khoa) is "Chưa trả lời": his own message leaves it so, the admin's reply makes it "Đang tư vấn".
  const mine = await post('/api/conversations/c-1002/messages', khoa, { message: 'Mình cần ảnh trước thứ Sáu ạ.' });
  assert.equal(mine.status, 201);
  assert.equal(mine.json.status, 'Chưa trả lời');
  assert.equal(mine.json.message.kind, 'text');
  assert.deepEqual(mine.json.message.sender, { id: 'u-khoa', name: 'Trần Minh Khoa', role: 'customer' });

  const reply = await post('/api/conversations/c-1002/messages', thao, {
    message: 'Studio nhận ạ, bạn gửi ngày giờ giúp mình nhé.',
  });
  assert.equal(reply.status, 201);
  assert.equal(reply.json.status, 'Đang tư vấn');
  assert.deepEqual(reply.json.message.sender, { id: 'u-thao', name: 'Thảo', role: 'admin' });
  assert.equal((await get('/api/conversations/c-1002', khoa)).json.status, 'Đang tư vấn');

  const req = await post('/api/conversations/c-1001/messages', linh, { request: REQUEST });
  assert.equal(req.status, 201);
  assert.equal(req.json.message.kind, 'request');
  assert.deepEqual(req.json.message.payload, REQUEST);
  for (const part of ['Tốt nghiệp cá nhân', '24/10/2026', '09:00', 'Makeup'])
    assert.match(req.json.message.text, new RegExp(part));
  assert.equal(req.json.status, 'Đang tư vấn');

  // Text and request together: two messages, the answer is the second.
  const both = await post('/api/conversations/c-1001/messages', linh, {
    message: 'Mình cần makeup nhé.',
    request: REQUEST,
  });
  assert.equal(both.status, 201);
  assert.equal(both.json.message.kind, 'request');
  const kinds = (await get('/api/conversations/c-1001', linh)).json.messages.slice(-2).map((m) => m.kind);
  assert.deepEqual(kinds, ['text', 'request']);

  // The list shows the last message and moves the conversation to the top.
  const top = (await get('/api/conversations', thao)).json[0];
  assert.equal(top.id, 'c-1001');
  assert.equal(top.lastMessage.text, both.json.message.text);
});

test('chat: messages are in the order they were sent, and each id is new', async () => {
  const msgs = (await get('/api/conversations/c-1001', thao)).json.messages;
  const ids = msgs.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length);
  const times = msgs.map((m) => m.sentAt);
  assert.deepEqual([...times].sort(), times);
});

test('S4 nobody writes in a conversation that is not theirs; only a customer sends a booking request', async () => {
  const before = (await get('/api/conversations/c-1002', thao)).json.messages.length;
  const other = await post('/api/conversations/c-1002/messages', linh, { message: 'Mình chen vào nhé.' });
  assert.equal(other.status, 403);
  assert.equal(other.json.error.code, 'forbidden');
  for (const token of [mai, superadmin])
    assert.equal((await post('/api/conversations/c-1002/messages', token, { message: 'hi' })).status, 403);
  assert.equal((await post('/api/conversations/c-1002/messages', undefined, { message: 'hi' })).status, 401);
  const asAdmin = await post('/api/conversations/c-1002/messages', thao, { request: REQUEST });
  assert.equal(asAdmin.status, 403);
  assert.equal((await get('/api/conversations/c-1002', thao)).json.messages.length, before);
  assert.equal((await post('/api/conversations/c-9999/messages', thao, { message: 'hi' })).status, 404);
});

test('chat: a bad message gets 400, and a finished conversation takes no message', async () => {
  let r = await post('/api/conversations/c-1001/messages', linh, { message: '' });
  assert.equal(r.status, 400);
  assert.equal(r.json.error.fields.message, 'Nhập tin nhắn hoặc gửi yêu cầu đặt lịch.');
  r = await post('/api/conversations/c-1001/messages', linh, { message: 'x'.repeat(1001) });
  assert.equal(r.status, 400);
  r = await post('/api/conversations/c-1001/messages', linh, {
    message: 'hi',
    sender: { id: 'u-thao', role: 'admin' },
  });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.sender);
  r = await t.request('POST', '/api/conversations/c-1001/messages', { token: linh, raw: '{"message": ' });
  assert.equal(r.status, 400);
  assert.ok(r.json.error.fields.body);

  // c-1005 is "Hoàn thành".
  const done = await post('/api/conversations/c-1005/messages', thao, { message: 'Cảm ơn bạn nhé.' });
  assert.equal(done.status, 409);
  assert.equal(done.json.error.code, 'invalid_state');
});
