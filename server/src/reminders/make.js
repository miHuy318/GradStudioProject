import { formatDate } from '../time.js';

// How many hours before a slot its reminder goes out: the setting, 24 until an admin changes it.
export async function readLeadHours(db) {
  const { rows } = await db.query("select value from settings where key = 'reminderLeadHours'");
  return Number(rows[0]?.value ?? 24);
}

// One reminder for each slot of a booking whose deposit is paid: e-mail and app, waiting to be sent.
// `b` is a bookings row (customer_id, shoot_type, date, slots); `ctx` comes from loadContext.
export async function makeReminders(db, b, ctx, lead) {
  for (const s of b.slots) {
    const room = ctx.rooms.get(s.roomId)?.name;
    const shoot = s.kind === 'shoot';
    const label = shoot
      ? `Nhắc lịch chụp: ${b.shoot_type}, ${s.start} ngày ${formatDate(b.date)}, ${room ?? ''}.`
      : `Nhắc lịch makeup với ${ctx.staff.get(s.staffId)?.name ?? ''}, ${s.start} ngày ${formatDate(b.date)}.`;
    const place = shoot && room ? `GradStudio, ${room}` : 'GradStudio';
    const sendAt = new Date(new Date(`${b.date}T${s.start}:00+07:00`).getTime() - lead * 3600 * 1000);
    await db.query(
      "insert into reminders (id, booking_id, customer_id, label, place, send_at, channels, email_status) values ('r-' || nextval('reminder_seq'), $1, $2, $3, $4, $5, $6, 'Chờ gửi')",
      [b.id, b.customer_id, label, place, sendAt.toISOString(), JSON.stringify(['email', 'app'])],
    );
  }
}

// The reminders of a booking's times that have not been sent (a sent one stays as the record).
export const dropUnsent = (db, bookingId) =>
  db.query("delete from reminders where booking_id = $1 and label like 'Nhắc lịch%' and email_status <> 'Đã gửi'", [
    bookingId,
  ]);
