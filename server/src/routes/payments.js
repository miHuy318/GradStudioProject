import { Router } from 'express';
import { requireRole } from '../auth.js';
import { HttpError, forbidden, notFound } from '../errors.js';
import { withTransaction } from '../db/tx.js';
import { checkSchedule, loadContext } from '../schedule.js';
import { toIso, formatDate } from '../time.js';
import { ID_PATTERN, checkBody } from '../validate.js';
import { buildPaymentUrl, fromTxnRef, isPaid, toTxnRef, verifyReturn } from '../payments/vnpay.js';

const ONLY_CUSTOMER = 'Chỉ khách hàng của booking mới thanh toán được.';
const NO_PAYMENT = 'Không tìm thấy giao dịch.';
const unavailable = () => new HttpError(503, 'payments_unavailable', 'Cổng thanh toán chưa được cấu hình.');
const invalidState = (message) => new HttpError(409, 'invalid_state', message);

const paymentStatus = (b) => (b.remaining_paid ? 'Đã thanh toán đủ' : b.deposit_paid ? 'Đã cọc 30%' : 'Chưa cọc');
const depositOf = (price) => Math.round((price * 30) / 100);

export function paymentRoutes({ pool, authenticate, vnpay }) {
  const router = Router();
  const customerOnly = requireRole(ONLY_CUSTOMER, 'customer');

  // A payment as the contract shows it. While it is pending, redirectUrl is the signed address of
  // VNPay's page (rebuilt from what is stored); once it is decided there is none.
  const shape = (p, ip) => ({
    id: p.id,
    bookingId: p.booking_id,
    kind: p.kind,
    amount: p.amount,
    status: p.status,
    redirectUrl:
      p.status === 'pending' && vnpay
        ? buildPaymentUrl(vnpay, { txnRef: toTxnRef(p.id), amount: p.amount, createdAt: p.created_at, ip, orderInfo: `Thanh toan booking ${p.booking_id}` })
        : null,
  });
  const ipOf = (req) => (req.ip ?? '127.0.0.1').replace(/^::ffff:/, '');

  router.post('/bookings/:id/payments', authenticate, customerOnly, async (req, res) => {
    if (!ID_PATTERN.test(req.params.id)) throw notFound('Không tìm thấy booking.');
    const found = await pool.query('select customer_id from bookings where id = $1', [req.params.id]);
    if (!found.rows[0]) throw notFound('Không tìm thấy booking.');
    if (found.rows[0].customer_id !== req.auth.id) throw forbidden(ONLY_CUSTOMER);
    if (!vnpay) throw unavailable();
    const { kind } = checkBody(req.body, {
      kind: (v) => (v === 'deposit' || v === 'remaining' ? null : 'Chọn cọc 30% hoặc thanh toán phần còn lại.'),
    });

    const payment = await withTransaction(pool, async (db) => {
      const b = (await db.query('select id, status, price, deposit_paid, remaining_paid, selection from bookings where id = $1 for update', [req.params.id])).rows[0];
      if (kind === 'deposit') {
        if (b.deposit_paid) throw invalidState('Booking này đã thanh toán cọc.');
        if (b.status !== 'Chờ cọc 30%') throw invalidState('Booking này không nhận thanh toán cọc.');
      } else {
        if (b.remaining_paid) throw invalidState('Booking này đã thanh toán đủ.');
        if (!b.deposit_paid) throw invalidState('Booking này chưa thanh toán cọc.');
        if (b.status !== 'Đã đặt lịch') throw invalidState('Booking này không nhận thanh toán.');
        const open = await db.query("select 1 from jobs where booking_id = $1 and kind = 'shoot' and status <> 'Hoàn thành' limit 1", [b.id]);
        if (open.rows.length > 0) throw invalidState('Buổi chụp chưa hoàn thành nên chưa thanh toán phần còn lại được.');
        if (b.selection.length === 0) throw invalidState('Bạn chưa chọn ảnh nên chưa thanh toán phần còn lại được.');
      }
      // R3: the amount is worked out from the booking's price, never taken from the request.
      const amount = kind === 'deposit' ? depositOf(b.price) : b.price - depositOf(b.price);
      const made = await db.query(
        "insert into payments (id, booking_id, kind, amount, status, created_at) values ('p-' || nextval('payment_seq'), $1, $2, $3, 'pending', now()) returning *",
        [b.id, kind, amount],
      );
      return made.rows[0];
    });
    res.status(201).json(shape(payment, ipOf(req)));
  });

  router.get('/payments/:id', authenticate, customerOnly, async (req, res) => {
    const found = ID_PATTERN.test(req.params.id)
      ? await pool.query('select p.*, b.customer_id from payments p join bookings b on b.id = p.booking_id where p.id = $1', [req.params.id])
      : { rows: [] };
    const p = found.rows[0];
    if (!p) throw notFound(NO_PAYMENT);
    if (p.customer_id !== req.auth.id) throw forbidden(ONLY_CUSTOMER);
    res.json(shape(p, ipOf(req)));
  });

  // The return page sends VNPay's query string here. The signature is the proof of payment.
  router.post('/payments/result', authenticate, customerOnly, async (req, res) => {
    const { query } = checkBody(req.body, {
      query: (v) => (typeof v === 'string' && v.length > 0 && v.length <= 4000 ? null : 'Gửi nguyên chuỗi kết quả mà VNPay trả về.'),
    });
    if (!vnpay) throw unavailable();
    const params = verifyReturn(vnpay, query);
    if (!params) throw new HttpError(400, 'invalid_signature', 'Chữ ký của kết quả thanh toán không hợp lệ.');

    const ctx = await loadContext(pool);
    const lead = Number((await pool.query("select value from settings where key = 'reminderLeadHours'")).rows[0]?.value ?? 24);

    const outcome = await withTransaction(pool, async (db) => {
      const id = fromTxnRef(params.vnp_TxnRef);
      const p = id && (await db.query('select * from payments where id = $1 for update', [id])).rows[0];
      if (!p) throw notFound(NO_PAYMENT);
      const b = (await db.query('select * from bookings where id = $1 for update', [p.booking_id])).rows[0];
      if (b.customer_id !== req.auth.id) throw forbidden(ONLY_CUSTOMER);
      if (!/^\d{1,15}$/.test(params.vnp_Amount ?? '') || Number(params.vnp_Amount) !== p.amount * 100) {
        throw new HttpError(400, 'amount_mismatch', 'Số tiền của kết quả không khớp với giao dịch.');
      }
      const paid = isPaid(params);

      // The same result again is answered with the current state; a different one is refused.
      if (p.status !== 'pending') {
        if ((p.status === 'succeeded') !== paid) throw invalidState('Giao dịch này đã có kết quả khác.');
        return { payment: p, booking: b };
      }
      const decide = async (status) => {
        const r = await db.query('update payments set status = $2, decided_at = now(), txn_no = $3, response_code = $4 where id = $1 returning *', [p.id, status, params.vnp_TransactionNo ?? null, params.vnp_ResponseCode ?? null]);
        return r.rows[0];
      };
      if (!paid) return { payment: await decide('failed'), booking: b };

      // Paid. The booking must still be able to take it; for a deposit the time is checked again (R4).
      let refusal = null;
      if (p.kind === 'deposit') {
        if (b.status !== 'Chờ cọc 30%' || b.deposit_paid) refusal = invalidState('Booking này không còn nhận thanh toán cọc.');
        else {
          await db.query("select pg_advisory_xact_lock(hashtext('schedule'))");
          const check = await checkSchedule(db, ctx, { date: b.date, slots: b.slots, ignoreBookingId: b.id });
          if (check.clash) refusal = new HttpError(409, 'schedule_clash', check.message);
        }
      } else if (b.status !== 'Đã đặt lịch' || !b.deposit_paid || b.remaining_paid) {
        refusal = invalidState('Booking này không còn nhận thanh toán phần còn lại.');
      }
      if (refusal) return { payment: await decide('failed'), booking: b, refusal }; // saved, then refused

      const payment = await decide('succeeded');
      if (p.kind === 'remaining') {
        await db.query('update bookings set remaining_paid = true where id = $1', [b.id]);
        return { payment, booking: { ...b, remaining_paid: true } };
      }
      await db.query("update bookings set deposit_paid = true, status = 'Đã đặt lịch' where id = $1", [b.id]);
      for (const s of b.slots) {
        const label =
          s.kind === 'shoot'
            ? `Nhắc lịch chụp: ${b.shoot_type}, ${s.start} ngày ${formatDate(b.date)}, ${ctx.rooms.get(s.roomId)?.name ?? ''}.`
            : `Nhắc lịch makeup với ${ctx.staff.get(s.staffId)?.name ?? ''}, ${s.start} ngày ${formatDate(b.date)}.`;
        const sendAt = new Date(new Date(`${b.date}T${s.start}:00+07:00`).getTime() - lead * 3600 * 1000);
        await db.query(
          "insert into reminders (id, booking_id, customer_id, label, send_at, channels, email_status) values ('r-' || nextval('reminder_seq'), $1, $2, $3, $4, $5, 'Chờ gửi')",
          [b.id, b.customer_id, label, sendAt.toISOString(), JSON.stringify(['email', 'app'])],
        );
      }
      return { payment, booking: { ...b, deposit_paid: true, status: 'Đã đặt lịch' } };
    });
    if (outcome.refusal) throw outcome.refusal;
    res.json({
      payment: shape(outcome.payment, ipOf(req)),
      booking: { id: outcome.booking.id, status: outcome.booking.status, paymentStatus: paymentStatus(outcome.booking) },
    });
  });

  // The customer's own reminders, the one that goes out last first.
  router.get('/reminders', authenticate, requireRole('Chỉ khách hàng mới xem được nhắc lịch.', 'customer'), async (req, res) => {
    const { rows } = await pool.query('select id, booking_id, label, send_at, channels, email_status from reminders where customer_id = $1 order by send_at desc, id desc', [req.auth.id]);
    res.json(rows.map((r) => ({ id: r.id, bookingId: r.booking_id, label: r.label, sendAt: toIso(r.send_at), channels: r.channels, emailStatus: r.email_status })));
  });

  return router;
}