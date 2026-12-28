import { Router } from 'express';
import { requireRole } from '../auth.js';
import { HttpError, forbidden, notFound } from '../errors.js';
import { withTransaction } from '../db/tx.js';
import { ID_PATTERN, checkBody } from '../validate.js';

const NOT_FOUND = 'Không tìm thấy công việc.';
const NOT_YOURS = 'Công việc này không được giao cho bạn.';
const STATUSES = ['Chưa bắt đầu', 'Đang thực hiện', 'Hoàn thành'];

const SELECT =
  'select j.id, j.booking_id, j.kind, j.status, j.date, j.start_time, j.end_time, j.staff_id, j.room_id, r.name as room_name, s.name as staff_name, u.name as customer_name, b.shoot_type, p.name as package_name, jsonb_array_length(b.previews) as preview_count from jobs j join bookings b on b.id = j.booking_id join users u on u.id = b.customer_id join users s on s.id = j.staff_id join packages p on p.id = b.package_id left join rooms r on r.id = j.room_id';

// Fixed statements: the only things in them that change are the $1 placeholders.
const BY_ID = [SELECT, 'where j.id = $1'].join(' ');
const OWN_OR_ALL = [
  SELECT,
  "where ($1::text is null or j.staff_id = $1) order by j.date, j.start_time, split_part(j.id, '-', 2)::int",
].join(' ');

const item = (j) => ({
  id: j.id,
  bookingId: j.booking_id,
  kind: j.kind,
  status: j.status,
  date: j.date,
  start: j.start_time,
  end: j.end_time,
  room: j.room_id ? { id: j.room_id, name: j.room_name } : null,
  customerName: j.customer_name,
  shootType: j.shoot_type,
});

const full = (j) => ({
  ...item(j),
  staff: { id: j.staff_id, name: j.staff_name },
  packageName: j.package_name,
  previewCount: j.preview_count,
});

async function getRow(db, id) {
  const { rows } = await db.query(BY_ID, [id]);
  return rows[0];
}

export function jobRoutes({ pool, authenticate }) {
  const router = Router();
  router.param('id', (req, res, next, id) => (ID_PATTERN.test(id) ? next() : next(notFound(NOT_FOUND))));

  router.get(
    '/',
    authenticate,
    requireRole('Bạn không có quyền xem danh sách công việc.', 'staff', 'admin'),
    async (req, res) => {
      const { rows } = await pool.query(OWN_OR_ALL, [req.auth.role === 'staff' ? req.auth.id : null]);
      res.json(rows.map(item));
    },
  );

  router.get(
    '/:id',
    authenticate,
    requireRole('Bạn không có quyền xem công việc này.', 'staff', 'admin'),
    async (req, res) => {
      const j = await getRow(pool, req.params.id);
      if (!j) throw notFound(NOT_FOUND);
      if (req.auth.role === 'staff' && j.staff_id !== req.auth.id) throw forbidden(NOT_YOURS);
      res.json(full(j));
    },
  );

  router.patch(
    '/:id',
    authenticate,
    requireRole('Chỉ nhân viên được giao mới cập nhật công việc.', 'staff'),
    async (req, res) => {
      const j = await getRow(pool, req.params.id);
      if (!j) throw notFound(NOT_FOUND);
      if (j.staff_id !== req.auth.id) throw forbidden(NOT_YOURS);
      const { status } = checkBody(req.body, {
        status: (v) => (STATUSES.includes(v) ? null : 'Chọn Chưa bắt đầu, Đang thực hiện hoặc Hoàn thành.'),
      });
      await withTransaction(pool, async (db) => {
        const locked = await db.query('select status from jobs where id = $1 for update', [req.params.id]);
        const now = locked.rows[0].status;
        if (STATUSES.indexOf(status) !== STATUSES.indexOf(now) + 1) {
          const skipped = now === 'Chưa bắt đầu' && status === 'Hoàn thành';
          throw new HttpError(
            409,
            'invalid_state',
            skipped
              ? 'Công việc phải chuyển qua Đang thực hiện trước.'
              : 'Công việc chỉ chuyển tiếp từng bước, không quay lại.',
          );
        }
        await db.query('update jobs set status = $2 where id = $1', [req.params.id, status]);
      });
      res.json(full(await getRow(pool, req.params.id)));
    },
  );

  return router;
}
