import { Router } from 'express';
import { requireRole } from '../auth.js';
import { HttpError, forbidden, notFound } from '../errors.js';
import { withTransaction } from '../db/tx.js';
import { checkSchedule, loadContext, normalizeSlots, validateBookingId, validateSlots } from '../schedule.js';
import { dropUnsent, makeReminders, readLeadHours } from '../reminders/make.js';
import { isRealDate } from '../time.js';
import { ID_PATTERN, checkBody, isId } from '../validate.js';

const NOT_FOUND = 'Không tìm thấy booking.';
const HOLDING = ['Chờ cọc 30%', 'Đã đặt lịch']; // a booking can be changed or cancelled only in these

// --- reading ------------------------------------------------------------------------------------

const paymentStatus = (b) => (b.remaining_paid ? 'Đã thanh toán đủ' : b.deposit_paid ? 'Đã cọc 30%' : 'Chưa cọc');

const listItem = (b) => ({
  id: b.id,
  customer: { id: b.customer_id, name: b.customer_name },
  package: { id: b.package_id, name: b.package_name },
  shootType: b.shoot_type,
  date: b.date,
  status: b.status,
  paymentStatus: paymentStatus(b),
  price: b.price,
});

const SELECT =
  'select b.id, b.conversation_id, b.customer_id, b.package_id, b.shoot_type, b.date, b.slots, b.extra_ids, b.status, b.price, b.deposit_paid, b.remaining_paid, b.final_link, u.name as customer_name, p.name as package_name from bookings b join users u on u.id = b.customer_id join packages p on p.id = b.package_id';

// Fixed statements: the only things in them that change are the $1 placeholders.
const BY_ID = [SELECT, 'where b.id = $1'].join(' ');
const OWN_OR_ALL = [
  SELECT,
  "where ($1::text is null or b.customer_id = $1) order by substring(b.id from '[0-9]+$')::bigint desc, b.id desc",
].join(' ');

async function getRow(db, id) {
  const { rows } = await db.query(BY_ID, [id]);
  return rows[0];
}

// The booking as the contract's "detail" shape. A customer gets the final link only once the
// remaining 70% is paid; an admin always gets it.
async function detail(db, id, viewer) {
  const b = await getRow(db, id);
  const extras = b.extra_ids.length
    ? (await db.query('select id, name, price from extras where id = any($1)', [b.extra_ids])).rows
    : [];
  const deposit = Math.round((b.price * 30) / 100);
  return {
    ...listItem(b),
    conversationId: b.conversation_id,
    slots: b.slots,
    extras: b.extra_ids.map((e) => extras.find((x) => x.id === e)).filter(Boolean),
    deposit: { percent: 30, amount: deposit, status: b.deposit_paid ? 'Đã thanh toán' : 'Chưa thanh toán' },
    remaining: {
      percent: 70,
      amount: b.price - deposit,
      status: b.remaining_paid ? 'Đã thanh toán' : 'Chưa thanh toán',
    },
    finalLink: viewer.role === 'admin' || b.remaining_paid ? b.final_link : null,
  };
}

// --- checking what the admin sends -----------------------------------------------------------

async function loadCatalogue(db) {
  const [packages, extras] = await Promise.all([
    db.query('select p.id, p.price, s.shoot_types from packages p join services s on s.id = p.service_id'),
    db.query('select id, price from extras'),
  ]);
  return {
    packages: new Map(packages.rows.map((r) => [r.id, r])),
    extras: new Map(extras.rows.map((r) => [r.id, r])),
  };
}

const missingOr = (missing, wrong, ok) => (v) =>
  v === undefined || v === null || v === '' ? missing : ok(v) ? null : wrong;

// --- the routes -------------------------------------------------------------------------------

export function bookingRoutes({ pool, authenticate }) {
  const router = Router();
  const adminOnly = (message) => requireRole(message, 'admin');

  router.param('id', (req, res, next, id) => (ID_PATTERN.test(id) ? next() : next(notFound(NOT_FOUND))));

  router.get(
    '/',
    authenticate,
    requireRole('Bạn không có quyền xem danh sách booking.', 'customer', 'admin'),
    async (req, res) => {
      const { rows } = await pool.query(OWN_OR_ALL, [req.auth.role === 'customer' ? req.auth.id : null]);
      res.json(rows.map(listItem));
    },
  );

  router.post('/', authenticate, adminOnly('Chỉ quản lý studio mới tạo booking.'), async (req, res) => {
    const [ctx, catalogue] = await Promise.all([loadContext(pool), loadCatalogue(pool)]);
    const body = req.body;
    const pkg = isId(body?.packageId) ? catalogue.packages.get(body.packageId) : undefined;
    checkBody(body, {
      conversationId: missingOr('Chọn cuộc trò chuyện.', 'Mã cuộc trò chuyện chưa đúng.', isId),
      packageId: missingOr('Chọn gói.', 'Chọn gói trong danh sách.', () => pkg !== undefined),
      shootType: missingOr(
        'Chọn loại chụp.',
        'Chọn loại chụp thuộc dịch vụ của gói.',
        (v) => typeof v === 'string' && (!pkg || pkg.shoot_types.includes(v)),
      ),
      date: missingOr('Chọn ngày.', 'Nhập ngày theo dạng YYYY-MM-DD.', isRealDate),
      slots: (v) => validateSlots(v, ctx),
      extraIds: (v) =>
        v === undefined || (Array.isArray(v) && v.every((e) => typeof e === 'string' && catalogue.extras.has(e)))
          ? null
          : 'Chọn dịch vụ thêm trong danh sách.',
    });
    const slots = normalizeSlots(body.slots);
    const extraIds = [...new Set(body.extraIds ?? [])];
    // The money is worked out here, from the catalogue. Nothing the client sends is used.
    const price = pkg.price + extraIds.reduce((sum, e) => sum + catalogue.extras.get(e).price, 0);

    const id = await withTransaction(pool, async (db) => {
      const found = await db.query(
        'select id, customer_id, status, booking_id from conversations where id = $1 for update',
        [body.conversationId],
      );
      const conv = found.rows[0];
      if (!conv) throw notFound('Không tìm thấy cuộc trò chuyện.');
      // R2: no booking before the customer has agreed.
      if (conv.status !== 'Đã chốt lịch')
        throw new HttpError(409, 'not_agreed', 'Khách hàng chưa đồng ý lịch nên chưa tạo được booking.');
      if (conv.booking_id) throw new HttpError(409, 'already_exists', 'Cuộc trò chuyện này đã có booking.');
      const check = await checkSchedule(db, ctx, { date: body.date, slots });
      if (check.clash) throw new HttpError(409, 'schedule_clash', check.message);

      const made = await db.query(
        "insert into bookings (id, conversation_id, customer_id, package_id, shoot_type, date, slots, extra_ids, status, price) values ('GS-' || nextval('booking_seq'), $1, $2, $3, $4, $5, $6, $7, 'Chờ cọc 30%', $8) returning id",
        [
          conv.id,
          conv.customer_id,
          body.packageId,
          body.shootType,
          body.date,
          JSON.stringify(slots),
          JSON.stringify(extraIds),
          price,
        ],
      );
      const bookingId = made.rows[0].id;
      for (const s of slots) {
        await db.query(
          "insert into jobs (id, booking_id, kind, staff_id, room_id, date, start_time, end_time, status) values ('j-' || nextval('job_seq'), $1, $2, $3, $4, $5, $6, $7, 'Chưa bắt đầu')",
          [bookingId, s.kind, s.staffId, s.roomId, body.date, s.start, s.end],
        );
      }
      await db.query('update conversations set booking_id = $2 where id = $1', [conv.id, bookingId]);
      return bookingId;
    });
    res.status(201).json(await detail(pool, id, req.auth));
  });

  router.get(
    '/:id',
    authenticate,
    requireRole('Bạn không có quyền xem booking này.', 'customer', 'admin'),
    async (req, res) => {
      const b = await getRow(pool, req.params.id);
      if (!b) throw notFound(NOT_FOUND);
      if (req.auth.role === 'customer' && b.customer_id !== req.auth.id)
        throw forbidden('Bạn không có quyền xem booking này.');
      res.json(await detail(pool, req.params.id, req.auth));
    },
  );

  router.patch('/:id', authenticate, adminOnly('Chỉ quản lý studio mới đổi lịch booking.'), async (req, res) => {
    const ctx = await loadContext(pool);
    const body = checkBody(req.body, {
      date: missingOr('Chọn ngày.', 'Nhập ngày theo dạng YYYY-MM-DD.', isRealDate),
      slots: (v) => validateSlots(v, ctx),
    });
    const slots = normalizeSlots(body.slots);

    await withTransaction(pool, async (db) => {
      const found = await db.query(
        'select id, status, customer_id, shoot_type, deposit_paid from bookings where id = $1 for update',
        [req.params.id],
      );
      if (!found.rows[0]) throw notFound(NOT_FOUND);
      if (!HOLDING.includes(found.rows[0].status)) {
        throw new HttpError(409, 'invalid_state', 'Booking đã hoàn thành hoặc đã hủy nên không đổi lịch được.');
      }
      // R7: the same clash check, at the new time, leaving out this booking's own old time.
      const check = await checkSchedule(db, ctx, { date: body.date, slots, ignoreBookingId: req.params.id });
      if (check.clash) throw new HttpError(409, 'schedule_clash', check.message);

      await db.query('update bookings set date = $2, slots = $3 where id = $1', [
        req.params.id,
        body.date,
        JSON.stringify(slots),
      ]);
      // R9: the reminders that were not sent are made again for the new times (once the deposit is paid).
      if (found.rows[0].deposit_paid) {
        await dropUnsent(db, req.params.id);
        await makeReminders(db, { ...found.rows[0], date: body.date, slots }, ctx, await readLeadHours(db));
      }
      // The jobs follow the slots in order: same id and status, new time, person and room.
      const jobs = (
        await db.query("select id from jobs where booking_id = $1 order by split_part(id, '-', 2)::int", [
          req.params.id,
        ])
      ).rows;
      for (let i = 0; i < slots.length; i += 1) {
        const s = slots[i];
        if (i < jobs.length) {
          await db.query(
            'update jobs set kind = $2, staff_id = $3, room_id = $4, date = $5, start_time = $6, end_time = $7 where id = $1',
            [jobs[i].id, s.kind, s.staffId, s.roomId, body.date, s.start, s.end],
          );
        } else {
          await db.query(
            "insert into jobs (id, booking_id, kind, staff_id, room_id, date, start_time, end_time, status) values ('j-' || nextval('job_seq'), $1, $2, $3, $4, $5, $6, $7, 'Chưa bắt đầu')",
            [req.params.id, s.kind, s.staffId, s.roomId, body.date, s.start, s.end],
          );
        }
      }
      if (jobs.length > slots.length) {
        await db.query('delete from jobs where id = any($1)', [jobs.slice(slots.length).map((j) => j.id)]);
      }
    });
    res.json(await detail(pool, req.params.id, req.auth));
  });

  router.post('/:id/cancel', authenticate, adminOnly('Chỉ quản lý studio mới hủy booking.'), async (req, res) => {
    await withTransaction(pool, async (db) => {
      const found = await db.query('select id, status from bookings where id = $1 for update', [req.params.id]);
      const b = found.rows[0];
      if (!b) throw notFound(NOT_FOUND);
      if (b.status === 'Đã hủy') throw new HttpError(409, 'invalid_state', 'Booking này đã hủy.');
      if (b.status === 'Hoàn thành')
        throw new HttpError(409, 'invalid_state', 'Booking đã hoàn thành nên không hủy được.');
      // Only a booking with its deposit paid holds a time (R1), so setting the status frees it.
      await db.query("update bookings set status = 'Đã hủy' where id = $1", [req.params.id]);
      await dropUnsent(db, req.params.id); // R9: a cancelled booking gets no reminder e-mail
      await db.query('delete from jobs where booking_id = $1', [req.params.id]);
    });
    res.json(await detail(pool, req.params.id, req.auth));
  });

  router.put(
    '/:id/final-link',
    authenticate,
    adminOnly('Chỉ quản lý studio mới thêm địa chỉ ảnh.'),
    async (req, res) => {
      const { url } = checkBody(req.body, {
        url: (v) => (isHttps(v) ? null : 'Nhập địa chỉ bắt đầu bằng https://.'),
      });
      await withTransaction(pool, async (db) => {
        const found = await db.query('select id, status from bookings where id = $1 for update', [req.params.id]);
        if (!found.rows[0]) throw notFound(NOT_FOUND);
        if (found.rows[0].status === 'Đã hủy')
          throw new HttpError(409, 'invalid_state', 'Booking đã hủy nên không thêm địa chỉ ảnh được.');
        await db.query('update bookings set final_link = $2 where id = $1', [req.params.id, url]);
      });
      res.json(await detail(pool, req.params.id, req.auth));
    },
  );

  return router;
}

function isHttps(v) {
  if (typeof v !== 'string' || v.length > 500 || !v.startsWith('https://') || /[\s\u0000-\u001f]/.test(v)) return false;
  try {
    return new URL(v).hostname !== '';
  } catch {
    return false;
  }
}
