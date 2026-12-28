import nodemailer from 'nodemailer';

// The SMTP connection from the settings of .env (see config.js readSmtp).
export function createMailer({ host, port, user, pass }) {
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: user ? { user, pass } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

// Sends every e-mail reminder that is due and not sent. The rows are locked while they are sent,
// so two runs at once (the scheduler and `npm run reminders`) never send the same one twice.
// A reminder that cannot be sent is marked `Lỗi gửi` and tried again at the next run.
export async function sendDueReminders({ pool, transport, from, now = new Date() }) {
  const result = { sent: 0, failed: 0 };
  const client = await pool.connect();
  try {
    await client.query('begin');
    const { rows } = await client.query(
      `select r.id, r.label, r.place, r.booking_id, u.name, u.email
         from reminders r
         join users u on u.id = r.customer_id
         join bookings b on b.id = r.booking_id
        where r.send_at <= $1 and r.email_status in ('Chờ gửi', 'Lỗi gửi') and r.channels ? 'email' and b.status <> 'Đã hủy'
        order by r.send_at, r.id
        for update of r skip locked`,
      [now.toISOString()],
    );
    for (const r of rows) {
      const text = [
        `Xin chào ${r.name},`,
        '',
        r.label,
        '',
        `Booking: ${r.booking_id}`,
        ...(r.place ? [`Địa điểm: ${r.place}`] : []),
        '',
        'GradStudio',
      ].join('\n');
      try {
        await transport.sendMail({
          from,
          to: r.email,
          subject: `GradStudio nhắc lịch - booking ${r.booking_id}`,
          text,
        });
        await client.query("update reminders set email_status = 'Đã gửi' where id = $1", [r.id]);
        result.sent += 1;
      } catch (err) {
        console.error(`Reminder ${r.id}: e-mail not sent (${err.message})`);
        await client.query("update reminders set email_status = 'Lỗi gửi' where id = $1", [r.id]);
        result.failed += 1;
      }
    }
    await client.query('commit');
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  return result;
}
