import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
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

const MAX_BYTES = 2 * 1024 * 1024; // decision D5: 2 MB per photo
const ONLY_ASSIGNED = 'Chỉ nhân viên được giao mới thêm ảnh xem trước.';
const STORED_NAME = /^[0-9a-f-]{36}\.(jpg|png)$/; // the only names the server ever reads back

// The type comes from the first bytes of the file; the name and the declared type are never used.
function sniff(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)
    return { ext: 'jpg', type: 'image/jpeg' };
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { ext: 'png', type: 'image/png' };
  return null;
}

// The name the user gave is only a label: no folders, no control characters, at most 100 characters.
function titleOf(original) {
  const name = Buffer.from(original ?? '', 'latin1')
    .toString('utf8')
    .replace(/[\u0000-\u001f\u007f]/g, '');
  return name.split(/[\\/]/).pop().trim().slice(0, 100) || 'anh';
}

// Fixed statements: the only thing in them that changes is the $1 placeholder.
const FIND =
  'select b.id, b.customer_id, b.status, b.previews, b.selection, b.final_link, b.deposit_paid, b.remaining_paid, b.conversation_id, p.max_photos from bookings b join packages p on p.id = b.package_id where b.id = $1';
const FIND_LOCKED = [FIND, 'for update of b'].join(' ');

const fileError = (message) => new HttpError(400, 'validation_failed', 'Dữ liệu chưa hợp lệ.', { file: message });

export function galleryRoutes({ pool, authenticate, uploadDir }) {
  const reader = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_BYTES, files: 1, fields: 0, parts: 2 },
  }).single('file');
  // Runs multer and turns its failures into the contract's answers.
  const readFile_ = (req, res, next) =>
    reader(req, res, (err) => {
      if (!err) return next();
      if (err.code === 'LIMIT_FILE_SIZE') return next(fileError('Ảnh tối đa 2 MB.'));
      return next(fileError('Chọn một ảnh.'));
    });
  const hasJob = async (db, bookingId, userId) =>
    (await db.query('select 1 from jobs where booking_id = $1 and staff_id = $2 limit 1', [bookingId, userId])).rows
      .length > 0;

  const router = Router();
  const find = async (db, id, lock = false) => {
    if (!ID_PATTERN.test(id)) return undefined;
    const sql = lock ? FIND_LOCKED : FIND;
    const { rows } = await db.query(sql, [id]);
    return rows[0];
  };
  // Who may look at a booking's photos: its customer, staff with a job on it, an admin.
  const mayLook = async (db, b, auth) => {
    if (auth.role === 'admin') return true;
    if (auth.role === 'customer') return b.customer_id === auth.id;
    return auth.role === 'staff' && hasJob(db, b.id, auth.id);
  };
  const ofCustomer = (b, userId, message) => {
    if (b.customer_id !== userId) throw forbidden(message);
  };

  router.get('/:id/photos', authenticate, requireRole(CANNOT_SEE, 'customer', 'admin', 'staff'), async (req, res) => {
    const b = await find(pool, req.params.id);
    if (!b) throw notFound(NOT_FOUND);
    if (!(await mayLook(pool, b, req.auth))) throw forbidden(CANNOT_SEE);
    res.json(gallery(b));
  });

  // S5: a private file, served with the image type decided when it was stored.
  router.get(
    '/:id/previews/:photoId/file',
    authenticate,
    requireRole(CANNOT_SEE, 'customer', 'admin', 'staff'),
    async (req, res) => {
      const b = await find(pool, req.params.id);
      if (!b) throw notFound(NOT_FOUND);
      if (!(await mayLook(pool, b, req.auth))) throw forbidden(CANNOT_SEE);
      const photo = b.previews.find((p) => p.id === req.params.photoId);
      if (!photo?.file || !STORED_NAME.test(photo.file)) throw notFound('Không tìm thấy ảnh.');
      let data;
      try {
        data = await readFile(path.join(uploadDir, photo.file));
      } catch {
        throw notFound('Không tìm thấy ảnh.');
      }
      res.set({
        'Content-Type': photo.type,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=300',
      });
      res.send(data);
    },
  );

  // S5: only the assigned staff, the file's first bytes and size are checked, and a refused file is never written.
  router.post(
    '/:id/previews',
    authenticate,
    requireRole(ONLY_ASSIGNED, 'staff'),
    async (req, res, next) => {
      const b = await find(pool, req.params.id);
      if (!b) throw notFound(NOT_FOUND);
      if (!(await hasJob(pool, b.id, req.auth.id))) throw forbidden(ONLY_ASSIGNED);
      if (b.status === 'Hoàn thành')
        throw new HttpError(409, 'invalid_state', 'Booking đã hoàn thành nên không thêm ảnh xem trước được.');
      next();
    },
    readFile_,
    async (req, res) => {
      const kind = req.file ? sniff(req.file.buffer) : null;
      if (!req.file) throw fileError('Chọn một ảnh.');
      if (!kind) throw fileError('Chỉ nhận ảnh JPEG hoặc PNG.');

      const name = `${randomUUID()}.${kind.ext}`;
      await mkdir(uploadDir, { recursive: true });
      await writeFile(path.join(uploadDir, name), req.file.buffer, { flag: 'wx' });
      try {
        const out = await withTransaction(pool, async (db) => {
          const row = await find(db, req.params.id, true);
          if (row.status === 'Hoàn thành')
            throw new HttpError(409, 'invalid_state', 'Booking đã hoàn thành nên không thêm ảnh xem trước được.');
          const next = await db.query("select nextval('photo_seq') as n");
          const id = `ph-${next.rows[0].n}`;
          const url = `/api/bookings/${row.id}/previews/${id}/file`;
          const title = titleOf(req.file.originalname);
          const previews = [...row.previews, { id, title, url, file: name, type: kind.type }];
          await db.query('update bookings set previews = $2 where id = $1', [row.id, JSON.stringify(previews)]);
          return { photo: { id, title, url, selected: false }, count: previews.length };
        });
        res.status(201).json(out);
      } catch (err) {
        await unlink(path.join(uploadDir, name)).catch(() => {}); // nothing refused stays stored
        throw err;
      }
    },
  );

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
      const row = await find(db, req.params.id, true);
      if (FINISHED.includes(row.status))
        throw new HttpError(409, 'invalid_state', 'Booking đã hoàn thành hoặc đã hủy nên không đổi lựa chọn ảnh được.');
      await db.query('update bookings set selection = $2 where id = $1', [row.id, JSON.stringify(photoIds)]);
      return { ...row, selection: photoIds };
    });
    res.json({ ...gallery(b), selectedCount: photoIds.length });
  });

  // R6: "Nhận ảnh" completes the booking, and only when everything before it has happened.
  router.post('/:id/receive', authenticate, requireRole(ONLY_CUSTOMER_RECEIVE, 'customer'), async (req, res) => {
    const out = await withTransaction(pool, async (db) => {
      const b = await find(db, req.params.id, true);
      if (!b) throw notFound(NOT_FOUND);
      ofCustomer(b, req.auth.id, ONLY_CUSTOMER_RECEIVE);
      if (b.status === 'Hoàn thành') throw new HttpError(409, 'invalid_state', 'Bạn đã nhận ảnh của booking này rồi.');
      if (b.status !== 'Đã đặt lịch') throw new HttpError(409, 'invalid_state', 'Booking này chưa thể nhận ảnh.');
      const missing = [];
      if (!b.remaining_paid) missing.push('thanh toán phần còn lại');
      if (b.selection.length === 0) missing.push('chọn ít nhất một ảnh');
      if (!b.final_link) missing.push('studio gửi liên kết ảnh');
      if (missing.length > 0)
        throw new HttpError(409, 'invalid_state', `Chưa thể nhận ảnh: còn thiếu ${missing.join(', ')}.`);
      await db.query("update bookings set status = 'Hoàn thành' where id = $1", [b.id]);
      if (b.conversation_id)
        await db.query("update conversations set status = 'Hoàn thành' where id = $1", [b.conversation_id]);
      return { status: 'Hoàn thành', finalLink: b.final_link };
    });
    res.json(out);
  });

  return router;
}
