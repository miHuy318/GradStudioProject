import { Router } from 'express';
import { requireRole } from '../auth.js';
import { HttpError, forbidden, notFound, unauthenticated, validationFailed } from '../errors.js';
import { withTransaction } from '../db/tx.js';
import { checkSchedule, loadContext, normalizeSlots, validateDate, validateSlots } from '../schedule.js';
import { formatDate, isRealDate, isTime, toIso, toMinutes, weekday } from '../time.js';
import { ID_PATTERN, checkBody } from '../validate.js';

const UNKNOWN = 'Trường này không được dùng.';
const NEED_SOMETHING = 'Nhập tin nhắn hoặc gửi yêu cầu đặt lịch.';

const messageOut = (m) => ({
  id: m.id,
  sender: { id: m.sender_id, name: m.sender_name, role: m.sender_role },
  kind: m.kind,
  text: m.text,
  payload: m.payload,
  sentAt: toIso(m.sent_at),
});

// --- reading ------------------------------------------------------------------------------------

async function getRow(db, id) {
  const { rows } = await db.query(
    'select c.id, c.customer_id, c.shoot_type, c.status, c.booking_id, c.updated_at, c.proposals, u.name as customer_name from conversations c join users u on u.id = c.customer_id where c.id = $1',
    [id],
  );
  return rows[0];
}

async function lockRow(db, id) {
  const { rows } = await db.query(
    'select id, customer_id, status, booking_id, proposals from conversations where id = $1 for update',
    [id],
  );
  return rows[0];
}

async function detail(db, id) {
  const c = await getRow(db, id);
  const messages = await db.query(
    "select id, sender_id, sender_name, sender_role, kind, text, payload, sent_at from messages where conversation_id = $1 order by sent_at, split_part(id, '-', 2)::int",
    [id],
  );
  return {
    id: c.id,
    customer: { id: c.customer_id, name: c.customer_name },
    status: c.status,
    bookingId: c.booking_id,
    proposal: c.proposals.at(-1) ?? null,
    messages: messages.rows.map(messageOut),
  };
}

// --- who may touch a conversation -------------------------------------------------------------

function mayUse(auth, row) {
  return auth.role === 'admin' || (auth.role === 'customer' && row.customer_id === auth.id);
}

async function whoIs(db, auth) {
  const { rows } = await db.query('select id, name, role from users where id = $1', [auth.id]);
  if (!rows[0]) throw unauthenticated();
  return { id: rows[0].id, name: rows[0].name, role: auth.role };
}

// --- checking what a customer or admin sends --------------------------------------------------

async function loadChatContext(db) {
  const [services, extras, settings] = await Promise.all([
    db.query('select shoot_types from services'),
    db.query('select id, name from extras order by pos'),
    db.query("select value from settings where key = 'openingHours'"),
  ]);
  return {
    shootTypes: new Set(services.rows.flatMap((r) => r.shoot_types)),
    extras: new Map(extras.rows.map((r) => [r.id, r.name])),
    hours: settings.rows[0]?.value ?? { open: '08:00', close: '18:00' },
  };
}

const requestKeys = ['shootType', 'preferredDate', 'preferredTime', 'extraIds'];

function validateRequest(v, ctx) {
  if (v === undefined) return null;
  if (v === null || typeof v !== 'object' || Array.isArray(v))
    return { request: 'Yêu cầu đặt lịch phải là một đối tượng.' };
  const f = {};
  for (const k of Object.keys(v)) if (!requestKeys.includes(k)) f[`request.${k}`] = UNKNOWN;
  if (typeof v.shootType !== 'string' || !ctx.shootTypes.has(v.shootType))
    f['request.shootType'] = 'Chọn loại buổi chụp trong danh sách.';
  if (!isRealDate(v.preferredDate)) f['request.preferredDate'] = 'Nhập ngày chụp theo dạng YYYY-MM-DD.';
  if (
    !isTime(v.preferredTime) ||
    toMinutes(v.preferredTime) < toMinutes(ctx.hours.open) ||
    toMinutes(v.preferredTime) > toMinutes(ctx.hours.close)
  ) {
    f['request.preferredTime'] = `Chọn giờ chụp từ ${ctx.hours.open} đến ${ctx.hours.close} (HH:MM).`;
  }
  if (
    v.extraIds !== undefined &&
    (!Array.isArray(v.extraIds) || v.extraIds.some((e) => typeof e !== 'string' || !ctx.extras.has(e)))
  ) {
    f['request.extraIds'] = 'Chọn dịch vụ thêm trong danh sách.';
  }
  return Object.keys(f).length ? f : null;
}

// Returns { message, request } with what is really there; throws 400 with a message per field.
function parseChatBody(body, ctx) {
  checkBody(body, {
    message: (v) => {
      if (v === undefined) return null;
      if (typeof v !== 'string') return 'Tin nhắn phải là chuỗi ký tự.';
      if (v.length > 1000) return 'Tin nhắn tối đa 1000 ký tự.';
      return null;
    },
    request: (v) => validateRequest(v, ctx),
  });
  const message = typeof body.message === 'string' && body.message.trim() !== '' ? body.message.trim() : undefined;
  const request =
    body.request === undefined
      ? undefined
      : {
          shootType: body.request.shootType,
          preferredDate: body.request.preferredDate,
          preferredTime: body.request.preferredTime,
          extraIds: [...new Set(body.request.extraIds ?? [])],
        };
  if (message === undefined && request === undefined) throw validationFailed({ message: NEED_SOMETHING });
  return { message, request };
}

const requestText = (r, ctx) =>
  `Yêu cầu đặt lịch: ${r.shootType}, ${formatDate(r.preferredDate)} lúc ${r.preferredTime}` +
  (r.extraIds.length ? `, thêm ${r.extraIds.map((e) => ctx.extras.get(e)).join(', ')}` : '') +
  '.';

// --- writing ----------------------------------------------------------------------------------

async function addMessage(db, conversationId, sender, kind, text, payload, at) {
  const { rows } = await db.query(
    "insert into messages (id, conversation_id, sender_id, sender_name, sender_role, kind, text, payload, sent_at) values ('m-' || nextval('message_seq'), $1, $2, $3, $4, $5, $6, $7, $8) returning id, sender_id, sender_name, sender_role, kind, text, payload, sent_at",
    [
      conversationId,
      sender.id,
      sender.name,
      sender.role,
      kind,
      text,
      payload === null ? null : JSON.stringify(payload),
      at,
    ],
  );
  return messageOut(rows[0]);
}

async function addChatMessages(db, conversationId, sender, parsed, ctx, clock) {
  let last;
  if (parsed.message !== undefined)
    last = await addMessage(db, conversationId, sender, 'text', parsed.message, null, clock());
  if (parsed.request !== undefined) {
    last = await addMessage(
      db,
      conversationId,
      sender,
      'request',
      requestText(parsed.request, ctx),
      parsed.request,
      clock(),
    );
  }
  return last;
}

const slotsText = (slots, date, ctx) =>
  `Đề xuất: ${slots
    .map(
      (s) =>
        `${s.kind === 'makeup' ? 'makeup' : 'chụp'} ${s.start}-${s.end} với ${ctx.staff.get(s.staffId).name}${s.roomId ? ` ở ${ctx.rooms.get(s.roomId).name}` : ''}`,
    )
    .join(', ')}, ${weekday(date)} ${formatDate(date)}.`;

export function conversationRoutes({ pool, authenticate, clock }) {
  const router = Router();

  // An id that cannot be one of ours matches nothing.
  router.param('id', (req, res, next, id) =>
    ID_PATTERN.test(id) ? next() : next(notFound('Không tìm thấy cuộc trò chuyện.')),
  );

  router.get(
    '/',
    authenticate,
    requireRole('Bạn không có quyền xem các cuộc trò chuyện.', 'customer', 'admin'),
    async (req, res) => {
      const { rows } = await pool.query(
        `select c.id, c.customer_id, u.name as customer_name, c.shoot_type, c.status, c.updated_at, m.text, m.sent_at, m.sender_name
       from conversations c
       join users u on u.id = c.customer_id
       left join lateral (
         select text, sent_at, sender_name from messages where conversation_id = c.id
         order by sent_at desc, split_part(id, '-', 2)::int desc limit 1
       ) m on true
       where ($1::text is null or c.customer_id = $1)
       order by c.updated_at desc, c.id`,
        [req.auth.role === 'customer' ? req.auth.id : null],
      );
      res.json(
        rows.map((r) => ({
          id: r.id,
          customer: { id: r.customer_id, name: r.customer_name },
          shootType: r.shoot_type,
          status: r.status,
          lastMessage:
            r.text === null && r.sent_at === null
              ? null
              : { text: r.text, sentAt: toIso(r.sent_at), senderName: r.sender_name },
          updatedAt: toIso(r.updated_at),
        })),
      );
    },
  );

  router.get(
    '/:id',
    authenticate,
    requireRole('Bạn không có quyền xem cuộc trò chuyện này.', 'customer', 'admin'),
    async (req, res) => {
      const row = await getRow(pool, req.params.id);
      if (!row) throw notFound('Không tìm thấy cuộc trò chuyện.');
      if (!mayUse(req.auth, row)) throw forbidden('Bạn không có quyền xem cuộc trò chuyện này.');
      res.json(await detail(pool, req.params.id));
    },
  );

  router.post(
    '/',
    authenticate,
    requireRole('Chỉ khách hàng mới bắt đầu cuộc trò chuyện.', 'customer'),
    async (req, res) => {
      const ctx = await loadChatContext(pool);
      const parsed = parseChatBody(req.body, ctx);
      const id = await withTransaction(pool, async (db) => {
        const sender = await whoIs(db, req.auth);
        const created = await db.query(
          "insert into conversations (id, customer_id, shoot_type, status, updated_at) values ('c-' || nextval('conversation_seq'), $1, $2, 'Chưa trả lời', $3) returning id",
          [sender.id, parsed.request?.shootType ?? null, clock()],
        );
        const cid = created.rows[0].id;
        const last = await addChatMessages(db, cid, sender, parsed, ctx, clock);
        await db.query('update conversations set updated_at = $2 where id = $1', [cid, last.sentAt]);
        return cid;
      });
      res.status(201).json(await detail(pool, id));
    },
  );

  router.post(
    '/:id/messages',
    authenticate,
    requireRole('Bạn không có quyền gửi tin nhắn vào cuộc trò chuyện này.', 'customer', 'admin'),
    async (req, res) => {
      const row = await getRow(pool, req.params.id);
      if (!row) throw notFound('Không tìm thấy cuộc trò chuyện.');
      if (!mayUse(req.auth, row)) throw forbidden('Bạn không có quyền gửi tin nhắn vào cuộc trò chuyện này.');
      if (req.auth.role !== 'customer' && req.body && typeof req.body === 'object' && 'request' in req.body) {
        throw forbidden('Chỉ khách hàng mới gửi yêu cầu đặt lịch.');
      }
      const ctx = await loadChatContext(pool);
      const parsed = parseChatBody(req.body, ctx);
      const out = await withTransaction(pool, async (db) => {
        const locked = await lockRow(db, req.params.id);
        if (locked.status === 'Hoàn thành')
          throw new HttpError(409, 'invalid_state', 'Cuộc trò chuyện đã hoàn thành, không gửi thêm được.');
        const sender = await whoIs(db, req.auth);
        const message = await addChatMessages(db, req.params.id, sender, parsed, ctx, clock);
        const status = sender.role === 'admin' && locked.status === 'Chưa trả lời' ? 'Đang tư vấn' : locked.status;
        await db.query(
          'update conversations set status = $2, updated_at = $3, shoot_type = coalesce($4, shoot_type) where id = $1',
          [req.params.id, status, message.sentAt, parsed.request?.shootType ?? null],
        );
        return { message, status };
      });
      res.status(201).json(out);
    },
  );

  router.post(
    '/:id/proposals',
    authenticate,
    requireRole('Chỉ quản lý studio mới đề xuất lịch.', 'admin'),
    async (req, res) => {
      const exists = await getRow(pool, req.params.id);
      if (!exists) throw notFound('Không tìm thấy cuộc trò chuyện.');
      const ctx = await loadContext(pool);
      const body = checkBody(req.body, { date: validateDate, slots: (v) => validateSlots(v, ctx) });
      const slots = normalizeSlots(body.slots);

      const out = await withTransaction(pool, async (db) => {
        const locked = await lockRow(db, req.params.id);
        if (locked.status === 'Hoàn thành' || locked.booking_id) {
          throw new HttpError(
            409,
            'invalid_state',
            'Cuộc trò chuyện đã có booking hoặc đã hoàn thành, không đề xuất thêm được.',
          );
        }
        // R1: the same check as POST /api/schedule/check, made again here for a request sent straight in.
        const check = await checkSchedule(db, ctx, { date: body.date, slots });
        if (check.clash) throw new HttpError(409, 'schedule_clash', check.message);

        const at = clock();
        const { rows } = await db.query("select 'pr-' || nextval('proposal_seq') as id");
        const proposal = { id: rows[0].id, status: 'open', date: body.date, slots, proposedAt: toIso(at) };
        const proposals = [
          ...locked.proposals.map((p) => (p.status === 'open' ? { ...p, status: 'replaced' } : p)),
          proposal,
        ];
        const sender = await whoIs(db, req.auth);
        const message = await addMessage(
          db,
          req.params.id,
          sender,
          'proposal',
          slotsText(slots, body.date, ctx),
          proposal,
          at,
        );
        await db.query(
          "update conversations set proposals = $2, status = 'Đang tư vấn', updated_at = $3 where id = $1",
          [req.params.id, JSON.stringify(proposals), message.sentAt],
        );
        return { proposal, message };
      });
      res.status(201).json(out);
    },
  );

  router.post(
    '/:id/agreement',
    authenticate,
    requireRole('Chỉ khách hàng của cuộc trò chuyện mới trả lời đề xuất.', 'customer'),
    async (req, res) => {
      const row = await getRow(pool, req.params.id);
      if (!row) throw notFound('Không tìm thấy cuộc trò chuyện.');
      if (!mayUse(req.auth, row)) throw forbidden('Chỉ khách hàng của cuộc trò chuyện mới trả lời đề xuất.');
      const { decision } = checkBody(req.body, {
        decision: (v) => (v === 'agreed' || v === 'declined' ? null : 'Chọn đồng ý (agreed) hoặc từ chối (declined).'),
      });

      const out = await withTransaction(pool, async (db) => {
        const locked = await lockRow(db, req.params.id);
        const index = locked.proposals.findLastIndex((p) => p.status === 'open');
        if (index < 0) throw new HttpError(409, 'no_open_proposal', 'Chưa có đề xuất nào đang chờ bạn trả lời.');
        const proposal = { ...locked.proposals[index], status: decision };
        const proposals = locked.proposals.map((p, i) => (i === index ? proposal : p));
        const status = decision === 'agreed' ? 'Đã chốt lịch' : 'Đang tư vấn';
        const sender = await whoIs(db, req.auth);
        const text =
          decision === 'agreed' ? 'Dạ ổn ạ, mình chọn khung giờ này nhé.' : 'Mình chưa thể chọn khung giờ này ạ.';
        const message = await addMessage(
          db,
          req.params.id,
          sender,
          'agreement',
          text,
          { decision, proposalId: proposal.id },
          clock(),
        );
        await db.query('update conversations set proposals = $2, status = $3, updated_at = $4 where id = $1', [
          req.params.id,
          JSON.stringify(proposals),
          status,
          message.sentAt,
        ]);
        return { status, proposal, message };
      });
      res.json(out);
    },
  );

  return router;
}
