import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { VNPAY, ACCOUNTS, gatewayReturn, resetDatabase, startApp, testPool } from './helpers.js';
import { createMailer, sendDueReminders } from '../src/reminders/send.js';
import { startScheduler } from '../src/reminders/scheduler.js';

const pool = testPool();
let t;
let linh, khoa, thao;
before(async () => {
  await resetDatabase(pool);
  t = await startApp({ pool, vnpay: VNPAY });
  [linh, khoa, thao] = await Promise.all(['linh', 'customer2', 'thao'].map((n) => t.login(n)));
});
after(async () => {
  await t.close();
  await pool.end();
});

const req = (method, path, body, token) => t.request(method, path, { token: token ?? thao, body });
const FAR = new Date('2030-01-01T00:00:00+07:00'); // later than every reminder of these tests

// A transport that keeps what it was asked to send, or fails on purpose.
const recorder = (fail = false, delay = 0) => {
  const sent = [];
  return {
    sent,
    async sendMail(m) {
      if (delay) await new Promise((r) => setTimeout(r, delay));
      if (fail) throw new Error('connect ECONNREFUSED 10.0.0.1:1025');
      sent.push(m);
      return {};
    },
  };
};
const run = (transport, now = FAR) =>
  sendDueReminders({ pool, transport, from: 'GradStudio <no-reply@gradstudio.test>', now });
const listFor = async (token) => (await req('GET', '/api/reminders', undefined, token)).json;

// A booking whose deposit is paid through the real routes, so the server makes its reminders.
async function paidBooking(token, date, slots) {
  const c = await req('POST', '/api/conversations', { message: 'Mình muốn đặt lịch chụp.' }, token);
  assert.equal((await req('POST', `/api/conversations/${c.json.id}/proposals`, { date, slots })).status, 201);
  await req('POST', `/api/conversations/${c.json.id}/agreement`, { decision: 'agreed' }, token);
  const b = await req('POST', '/api/bookings', {
    conversationId: c.json.id,
    packageId: 'pk-grad-premium',
    shootType: 'Tốt nghiệp cá nhân',
    date,
    slots,
  });
  assert.equal(b.status, 201, b.text);
  const p = await req('POST', `/api/bookings/${b.json.id}/payments`, { kind: 'deposit' }, token);
  const done = await req(
    'POST',
    '/api/payments/result',
    { query: gatewayReturn({ txnRef: p.json.id.replace('-', ''), amount: 540000 }) },
    token,
  );
  assert.equal(done.status, 200, done.text);
  return b.json.id;
}
const shoot = (start, end) => ({ kind: 'shoot', staffId: 'u-tuan', roomId: 'room-b', start, end });
const makeup = (start, end) => ({ kind: 'makeup', staffId: 'u-mai', roomId: null, start, end });
const of = (list, id) => list.filter((x) => x.bookingId === id);

test('R9 a reminder that is not due yet is not sent', async () => {
  const id = await paidBooking(linh, '2026-11-10', [shoot('09:00', '10:00')]);
  const mail = recorder();
  const r = await run(mail, new Date('2026-11-09T08:59:59+07:00'));
  assert.equal(r.sent, 0);
  assert.equal(mail.sent.length, 0);
  assert.equal(of(await listFor(linh), id)[0].emailStatus, 'Chờ gửi');
});

test('R9 when it is due, the customer gets one e-mail naming the booking, the time and the place; running again sends nothing', async () => {
  const mail = recorder();
  const r = await run(mail, new Date('2026-11-09T09:00:00+07:00'));
  assert.equal(r.sent, 1);
  assert.equal(mail.sent.length, 1);
  const m = mail.sent[0];
  assert.equal(m.to, ACCOUNTS.linh.email);
  assert.equal(m.from, 'GradStudio <no-reply@gradstudio.test>');
  assert.match(m.subject, /GS-1024/);
  for (const part of ['GS-1024', '09:00', '10/11/2026', 'Phòng B'])
    assert.ok(m.text.includes(part), `the body names ${part}`);
  assert.equal(of(await listFor(linh), 'GS-1024')[0].emailStatus, 'Đã gửi');

  const again = await run(mail);
  assert.equal(again.sent, 0);
  assert.equal(mail.sent.length, 1, 'the same reminder is never sent twice');
  assert.equal((await run(recorder())).sent, 0);
});

test('R9 each customer gets their own reminders, and a makeup reminder names the studio and the time', async () => {
  const id = await paidBooking(khoa, '2026-11-12', [makeup('09:00', '10:00'), shoot('10:00', '12:00')]);
  const mail = recorder();
  const r = await run(mail);
  assert.equal(r.sent, 2);
  assert.ok(
    mail.sent.every((m) => m.to === ACCOUNTS.customer2.email),
    'only Khoa is written to',
  );
  const makeupMail = mail.sent.find((m) => m.text.includes('makeup'));
  assert.ok(makeupMail);
  for (const part of [id, '09:00', '12/11/2026', 'GradStudio', 'Mai'])
    assert.ok(makeupMail.text.includes(part), `the makeup mail names ${part}`);
  const shootMail = mail.sent.find((m) => m.text.includes('chụp'));
  assert.ok(shootMail.text.includes('Phòng B'));
});

test('R9 a cancelled booking gets no e-mail and keeps no pending reminder', async () => {
  const id = await paidBooking(linh, '2026-11-13', [shoot('09:00', '10:00')]);
  assert.equal(of(await listFor(linh), id).length, 1);
  assert.equal((await req('POST', `/api/bookings/${id}/cancel`)).status, 200);
  assert.equal(of(await listFor(linh), id).length, 0);
  const mail = recorder();
  await run(mail);
  assert.equal(mail.sent.length, 0);
});

test('R9 a failed e-mail is marked Lỗi gửi without stopping anything, and is sent once when the mail server is back', async () => {
  const id = await paidBooking(linh, '2026-11-14', [shoot('09:00', '10:00')]);
  const down = recorder(true);
  const r = await run(down);
  assert.deepEqual({ sent: r.sent, failed: r.failed }, { sent: 0, failed: 1 });
  const row = of(await listFor(linh), id)[0];
  assert.equal(row.emailStatus, 'Lỗi gửi');
  assert.ok(!JSON.stringify(row).includes('ECONNREFUSED'), 'the error stays in the log');

  const up = recorder();
  assert.equal((await run(up)).sent, 1);
  assert.equal(of(await listFor(linh), id)[0].emailStatus, 'Đã gửi');
  assert.equal((await run(up)).sent, 0);
  assert.equal(up.sent.length, 1);
});

test('R7 and R9 moving a booking makes its unsent reminders again for the new time; a sent one is not sent again', async () => {
  const id = await paidBooking(linh, '2026-11-15', [shoot('09:00', '10:00')]);
  const moved = await req('PATCH', `/api/bookings/${id}`, { date: '2026-11-16', slots: [shoot('14:00', '15:00')] });
  assert.equal(moved.status, 200, moved.text);
  let mine = of(await listFor(linh), id);
  assert.equal(mine.length, 1);
  assert.equal(mine[0].sendAt, '2026-11-15T14:00:00+07:00');
  assert.ok(mine[0].label.includes('14:00 ngày 16/11/2026'), mine[0].label);

  const mail = recorder();
  assert.equal((await run(mail)).sent, 1);
  assert.ok(mail.sent[0].text.includes('14:00') && mail.sent[0].text.includes('16/11/2026'));

  await req('PATCH', `/api/bookings/${id}`, { date: '2026-11-17', slots: [shoot('11:00', '12:00')] });
  mine = of(await listFor(linh), id);
  assert.deepEqual(mine.map((x) => x.emailStatus).sort(), ['Chờ gửi', 'Đã gửi']);
  assert.equal((await run(mail)).sent, 1, 'only the new time is mailed');
  assert.ok(mail.sent[1].text.includes('17/11/2026'));
});

test('R9 two runs at the same moment send a reminder once', async () => {
  const id = await paidBooking(linh, '2026-11-18', [shoot('09:00', '10:00')]);
  const mail = recorder(false, 150);
  await Promise.all([run(mail), run(mail)]);
  assert.equal(mail.sent.filter((m) => m.text.includes(id)).length, 1);
});

test('R9 a reminder that is not for the e-mail channel is not mailed', async () => {
  await pool.query(
    "insert into reminders (id, booking_id, customer_id, label, send_at, channels, email_status) values ('r-900', 'GS-1023', 'u-linh', 'Chỉ trong ứng dụng', '2026-10-01T09:00:00+07:00', '[\"app\"]', 'Chờ gửi')",
  );
  const mail = recorder();
  await run(mail);
  assert.equal(mail.sent.length, 0);
  await pool.query("delete from reminders where id = 'r-900'");
});

// A tiny SMTP server that keeps what it is sent, so the real transport is tried without a network.
function smtpSink() {
  const received = [];
  const server = net.createServer((socket) => {
    let data = false;
    let buffer = '';
    let current = '';
    socket.write('220 sink ESMTP\r\n');
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      let i;
      while ((i = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, i);
        buffer = buffer.slice(i + 2);
        if (data) {
          if (line === '.') {
            data = false;
            received.push(current);
            current = '';
            socket.write('250 queued\r\n');
          } else current += `${line}\n`;
        } else if (/^(EHLO|HELO)/i.test(line)) socket.write('250 sink\r\n');
        else if (/^(MAIL|RCPT)/i.test(line)) {
          current += `${line}\n`;
          socket.write('250 ok\r\n');
        } else if (/^DATA/i.test(line)) {
          data = true;
          socket.write('354 go\r\n');
        } else if (/^QUIT/i.test(line)) {
          socket.write('221 bye\r\n');
          socket.end();
        } else socket.write('250 ok\r\n');
      }
    });
  });
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve({ server, received, port: server.address().port })),
  );
}

test('R9 the real SMTP transport delivers the e-mail to the mail server named by the settings', async () => {
  const id = await paidBooking(linh, '2026-11-19', [shoot('09:00', '10:00')]);
  const sink = await smtpSink();
  try {
    const transport = createMailer({
      host: '127.0.0.1',
      port: sink.port,
      user: '',
      pass: '',
      from: 'GradStudio <no-reply@gradstudio.test>',
    });
    const r = await run(transport);
    assert.equal(r.sent, 1);
    assert.equal(sink.received.length, 1);
    assert.match(sink.received[0], /RCPT TO:<linh@gradstudio\.test>/i);
    assert.ok(sink.received[0].includes(id));
  } finally {
    await new Promise((resolve) => sink.server.close(resolve));
  }
});

test('R9 the scheduler runs at the start and every interval, never twice at once, and stops', async () => {
  let calls = 0;
  let active = 0;
  let overlap = false;
  const job = async () => {
    calls += 1;
    active += 1;
    if (active > 1) overlap = true;
    await new Promise((r) => setTimeout(r, 70));
    active -= 1;
  };
  const s = startScheduler({ run: job, intervalMs: 20, onError: () => {} });
  await new Promise((r) => setTimeout(r, 400));
  s.stop();
  const seen = calls;
  assert.ok(seen >= 3, `ran ${seen} times`);
  assert.equal(overlap, false);
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(calls, seen, 'nothing runs after stop');
  const failing = startScheduler({
    run: async () => {
      throw new Error('boom');
    },
    intervalMs: 20,
    onError: () => {
      calls += 100;
    },
  });
  await new Promise((r) => setTimeout(r, 120));
  failing.stop();
  assert.ok(calls > seen + 100, 'a failing run is reported and the scheduler goes on');
});

test('G11 and R9 the lead time in the settings decides when the reminders of a later deposit go out', async () => {
  const superadmin = await t.login('superadmin');
  const put = await req(
    'PUT',
    '/api/settings',
    { openingHours: { open: '08:00', close: '18:00' }, reminderLeadHours: 48 },
    superadmin,
  );
  assert.equal(put.status, 200);
  const id = await paidBooking(linh, '2026-11-24', [shoot('09:00', '10:00')]);
  assert.equal(of(await listFor(linh), id)[0].sendAt, '2026-11-22T09:00:00+07:00');
  await req(
    'PUT',
    '/api/settings',
    { openingHours: { open: '08:00', close: '18:00' }, reminderLeadHours: 24 },
    superadmin,
  );
});
