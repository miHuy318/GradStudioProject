import { Router } from 'express';
import { requireRole } from '../auth.js';
import { HttpError, forbidden, notFound } from '../errors.js';
import { withTransaction } from '../db/tx.js';
import { ID_PATTERN, checkBody } from '../validate.js';

const NOT_FOUND = 'Không tìm thấy booking.';
const ONLY_CUSTOMER_CHOOSE = 'Chỉ khách hàng của booking mới chọn ảnh.';
const ONLY_CUSTOMER_RECEIVE = 'Chỉ khách hàng của booking mới nhận ảnh.';
const CANNOT_SEE = 'Bạn không có quyền xem ảnh của booking này.';
const FINISHED = ['Đã hủy', 'Hoàn thành']; // no more choosing once the booking is over

// The previews of a booking as the contract shows them; `selected` comes from the customer's choice.
const gallery = (b) => ({
  bookingId: b.id,
  maxPhotos: b.max_photos,
  photos: b.previews.map((p) => ({ id: p.id, title: p.title, url: p.url, selected: b.selection.includes(p.id) })),
});

export function galleryRoutes({ pool, authenticate }) {
  const router = Router();
  const find = async (db, id, lock = '') => {
    if (!ID_PATTERN.test(id)) return undefined;
    const { rows } = await db.query(
      `select b.id, b.customer_id, b.status, b.previews, b.selection, b.final_link, b.deposit_paid, b.remaining_paid, b.conversation_id, p.max_photos from bookings b join packages p on p.id = b.package_id where b.id = $1 ${lock}`,
      [id],
    );
    return rows[0];
  };
  const ofCustomer = (b, userId, message) => {
    if (b.customer_id !== userId) throw forbidden(message);
  };

  router.get('/:id/photos', authenticate, requireRole(CANNOT_SEE, 'customer', 'admin', 'staff'), async (req, res) => {
    const b = await find(pool, req.params.id);
    if (!b) throw notFound(NOT_FOUND);
    if (req.auth.role === 'customer') ofCustomer(b, req.auth.id, CANNOT_SEE);
    if (req.auth.role === 'staff') {
      const job = await pool.query('select 1 from jobs where booking_id = $1 and staff_id = $2 limit 1', [b.id, req.auth.id]);
      if (job.rows.length === 0) throw forbidden(CANNOT_SEE);
    }
    res.json(gallery(b));
  });

  // R5: the customer's own booking only, previews of this booking only, at most the package's maxPhotos.
  router.put('/:id/selection', authenticate, requireRole(ONLY_CUSTOMER_CHOOSE, 'customer'), async (req, res) => {
    const found = await find(pool, req.params.id);
    if (!found) throw notFound(NOT_FOUND);
    ofCustomer(found, req.auth.id, ONLY_CUSTOMER_CHOOSE);
    const { photoIds } = checkBody(req.body, {
      photoIds: (v) => {
        if (!Array.isArray(v) || !v.every((x) => typeof x === 'string')) return 'Gửi danh sách mã ảnh đã chọn.';
        if (v.length > found.max_photos) return `Chọn tối đa ${found.max_photos} ảnh.`;
        if (new Set(v).size !== v.length) return 'Có ảnh bị chọn hai lần.';
        const own = new Set(found.previews.map((p) => p.id));
        return v.every((x) => own.has(x)) ? null : 'Có ảnh không thuộc booking này.';
      },
    });
    const b = await withTransaction(pool, async (db) => {
      const row = await find(db, req.params.id, 'for update of b');
      if (FINISHED.includes(row.status)) throw new HttpError(409, 'invalid_state', 'Booking đã hoàn thành hoặc đã hủy nên không đổi lựa chọn ảnh được.');
      await db.query('update bookings set selection = $2 where id = $1', [row.id, JSON.stringify(photoIds)]);
      return { ...row, selection: photoIds };
    });
    res.json({ ...gallery(b), selectedCount: photoIds.length });
  });

  // R6: "Nhận ảnh" completes the booking, and only when everything before it has happened.
  router.post('/:id/receive', authenticate, requireRole(ONLY_CUSTOMER_RECEIVE, 'customer'), async (req, res) => {
    const out = await withTransaction(pool, async (db) => {
      const b = await find(db, req.params.id, 'for update of b');
      if (!b) throw notFound(NOT_FOUND);
      ofCustomer(b, req.auth.id, ONLY_CUSTOMER_RECEIVE);
      if (b.status === 'Hoàn thành') throw new HttpError(409, 'invalid_state', 'Bạn đã nhận ảnh của booking này rồi.');
      if (b.status !== 'Đã đặt lịch') throw new HttpError(409, 'invalid_state', 'Booking này chưa thể nhận ảnh.');
      const missing = [];
      if (!b.remaining_paid) missing.push('thanh toán phần còn lại');
      if (b.selection.length === 0) missing.push('chọn ít nhất một ảnh');
      if (!b.final_link) missing.push('studio gửi liên kết ảnh');
      if (missing.length > 0) throw new HttpError(409, 'invalid_state', `Chưa thể nhận ảnh: còn thiếu ${missing.join(', ')}.`);
      await db.query("update bookings set status = 'Hoàn thành' where id = $1", [b.id]);
      if (b.conversation_id) await db.query("update conversations set status = 'Hoàn thành' where id = $1", [b.conversation_id]);
      return { status: 'Hoàn thành', finalLink: b.final_link };
    });
    res.json(out);
  });

  return router;
}