// GradStudio mock API. Node built-in modules only. Answers exactly as docs/api/ describes.
// Start:  node mock/server.mjs        (PORT=3001 by default)
// Modes:  MOCK_MODE=normal | slow | error | empty
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(here, 'data', name), 'utf8'));

const PORT = Number(process.env.PORT) || 3001;
const MODES = ['normal', 'slow', 'error', 'empty'];
let MODE = process.env.MOCK_MODE || 'normal';
if (!MODES.includes(MODE)) {
  console.log(`Unknown MOCK_MODE "${MODE}", using normal.`);
  MODE = 'normal';
}
const DELAY = MODE === 'slow' ? 2000 : 150;

// ---------------------------------------------------------------- state (memory only)
const catalogue = readJson('catalogue.json');
const S = structuredClone(readJson('seed.json'));
S.users = readJson('users.json');
S.payments = [];

// ---------------------------------------------------------------- small helpers
class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}
const fail = (status, code, message, fields) => {
  throw new ApiError(status, code, message, fields);
};
const invalid = (fields) => fail(400, 'validation_failed', 'Dữ liệu chưa hợp lệ.', fields);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const nowIso = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 19) + '+07:00';
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const validDate = (s) => isStr(s) && DATE_RE.test(s) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const validTime = (s) => isStr(s) && TIME_RE.test(s);
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const toTime = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const fmtDate = (d) => d.split('-').reverse().join('/');
const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const weekday = (d) => WEEKDAYS[new Date(d + 'T00:00:00Z').getUTCDay()];
const overlap = (a, b) => toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);
const idNum = (id) => Number(String(id).replace(/\D/g, ''));

const userById = (id) => S.users.find((u) => u.id === id);
const pub = (u) => ({ id: u.id, name: u.name, role: u.role });
const staffList = () => S.users.filter((u) => u.role === 'staff');
const roomById = (id) => catalogue.rooms.find((r) => r.id === id);
const pkgById = (id) => catalogue.packages.find((p) => p.id === id);
const extraById = (id) => catalogue.extras.find((e) => e.id === id);
const serviceById = (id) => catalogue.services.find((s) => s.id === id);
const allShootTypes = () => catalogue.services.flatMap((s) => s.shootTypes);

// ---------------------------------------------------------------- auth
function currentUser(req) {
  const h = req.headers.authorization || '';
  const m = /^Bearer\s+(\S+)$/i.exec(h);
  if (!m || !m[1].startsWith('token-')) return null;
  return userById(m[1].slice(6)) || null;
}
const needUser = (ctx) => {
  if (!ctx.user) fail(401, 'unauthenticated', 'Bạn cần đăng nhập.');
  return ctx.user;
};
const needRole = (ctx, roles, message) => {
  needUser(ctx);
  if (!roles.includes(ctx.user.role)) fail(403, 'forbidden', message || 'Bạn không có quyền thực hiện thao tác này.');
  return ctx.user;
};

// ---------------------------------------------------------------- slots and schedule
function parseSlots(slots) {
  if (!Array.isArray(slots) || slots.length === 0) return { error: 'Chọn ít nhất một khung giờ.' };
  if (slots.length > 4) return { error: 'Tối đa 4 khung giờ.' };
  const out = [];
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    const at = `Khung giờ ${i + 1}: `;
    if (!isObj(s)) return { error: at + 'chưa hợp lệ.' };
    if (s.kind !== 'makeup' && s.kind !== 'shoot') return { error: at + 'chọn makeup hoặc chụp.' };
    const staff = staffList().find((u) => u.id === s.staffId);
    if (!staff) return { error: at + 'chọn nhân viên.' };
    if (!validTime(s.start) || !validTime(s.end)) return { error: at + 'nhập giờ dạng HH:MM.' };
    if (toMin(s.end) <= toMin(s.start)) return { error: at + 'giờ kết thúc phải sau giờ bắt đầu.' };
    let roomId = null;
    if (s.kind === 'shoot') {
      if (!roomById(s.roomId)) return { error: at + 'chọn phòng chụp.' };
      roomId = s.roomId;
    }
    out.push({ kind: s.kind, staffId: s.staffId, roomId, start: s.start, end: s.end });
  }
  return { slots: out };
}

function rawClashes(date, slots, ignoreId) {
  const reasons = [];
  const { open, close } = S.settings.openingHours;
  const add = (t) => {
    if (!reasons.includes(t)) reasons.push(t);
  };
  for (const s of slots) {
    if (toMin(s.start) < toMin(open) || toMin(s.end) > toMin(close)) {
      add(`Khung giờ ${s.start}-${s.end} nằm ngoài giờ mở cửa (${open}-${close}).`);
    }
  }
  const who = (s, staffId, roomId) =>
    staffId && staffId === s.staffId ? userById(staffId).name : roomById(roomId).name;
  const same = (s, staffId, roomId) => (staffId && staffId === s.staffId) || (roomId && roomId === s.roomId);
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i];
      const b = slots[j];
      if (overlap(a, b) && (a.staffId === b.staffId || (a.roomId && a.roomId === b.roomId))) {
        const name = a.staffId === b.staffId ? userById(a.staffId).name : roomById(a.roomId).name;
        add(`${name} bị xếp hai khung giờ trùng nhau (${a.start}-${a.end} và ${b.start}-${b.end}).`);
      }
    }
  }
  for (const s of slots) {
    for (const b of S.busy) {
      if (b.date === date && same(s, b.staffId, b.roomId) && overlap(s, b)) {
        add(`${who(s, b.staffId, b.roomId)} bận từ ${b.start} đến ${b.end} ngày ${fmtDate(date)}.`);
      }
    }
    for (const bk of S.bookings) {
      if (bk.date !== date || bk.id === ignoreId || !holdsTime(bk)) continue;
      for (const bs of bk.slots) {
        if (same(s, bs.staffId, bs.roomId) && overlap(s, bs)) {
          add(`${who(s, bs.staffId, bs.roomId)} đã có lịch từ ${bs.start} đến ${bs.end} ngày ${fmtDate(date)} (booking ${bk.id}).`);
        }
      }
    }
  }
  return reasons;
}

const describeSlots = (slots) =>
  slots
    .map((s) => {
      const who = userById(s.staffId).name;
      return s.kind === 'makeup'
        ? `makeup ${s.start}-${s.end} với ${who}`
        : `chụp ${s.start}-${s.end} với ${who} ở ${roomById(s.roomId).name}`;
    })
    .join(', ');

function checkSchedule(date, slots, ignoreId) {
  const reasons = rawClashes(date, slots, ignoreId);
  if (reasons.length === 0) {
    return { clash: false, reasons: [], alternative: null, message: 'Không trùng lịch. Có thể đề xuất thời gian này.' };
  }
  const close = toMin(S.settings.openingHours.close);
  const last = Math.max(...slots.map((s) => toMin(s.end)));
  let alternative = null;
  for (let shift = 30; last + shift <= close; shift += 30) {
    const moved = slots.map((s) => ({ ...s, start: toTime(toMin(s.start) + shift), end: toTime(toMin(s.end) + shift) }));
    if (rawClashes(date, moved, ignoreId).length === 0) {
      alternative = { date, slots: moved };
      break;
    }
  }
  const tail = alternative
    ? ` Thời gian trống gần nhất: ${describeSlots(alternative.slots)}.`
    : ' Không còn thời gian trống phù hợp trong ngày này.';
  return { clash: true, reasons, alternative, message: 'Trùng lịch: ' + reasons.join(' ') + tail };
}

function requireFree(date, slots, ignoreId) {
  const reasons = rawClashes(date, slots, ignoreId);
  if (reasons.length) fail(409, 'schedule_clash', 'Trùng lịch: ' + reasons.join(' '));
}

// ---------------------------------------------------------------- conversations
const convById = (id) => S.conversations.find((c) => c.id === id);
function convSummary(c) {
  const last = c.messages[c.messages.length - 1];
  return {
    id: c.id,
    customer: { id: c.customerId, name: userById(c.customerId).name },
    shootType: c.shootType,
    status: c.status,
    lastMessage: { text: last.text, sentAt: last.sentAt, senderName: last.sender.name },
    updatedAt: c.updatedAt,
  };
}
const lastProposal = (c) => (c.proposals.length ? c.proposals[c.proposals.length - 1] : null);
function convDetail(c) {
  return {
    id: c.id,
    customer: { id: c.customerId, name: userById(c.customerId).name },
    status: c.status,
    bookingId: c.bookingId,
    proposal: lastProposal(c),
    messages: c.messages,
  };
}
function loadConv(ctx, id, adminMessage) {
  const c = convById(id);
  if (!c) fail(404, 'not_found', 'Không tìm thấy cuộc trò chuyện.');
  if (ctx.user.role === 'customer' && c.customerId !== ctx.user.id) {
    fail(403, 'forbidden', adminMessage || 'Bạn không có quyền xem cuộc trò chuyện này.');
  }
  return c;
}
function addMessage(c, sender, kind, text, payload) {
  const m = {
    id: `m-${S.counters.message++}`,
    sender: pub(sender),
    kind,
    text,
    payload: payload ?? null,
    sentAt: nowIso(),
  };
  c.messages.push(m);
  c.updatedAt = m.sentAt;
  return m;
}

// Reads `message` and `request` from a body. Returns { text, request } or throws 400.
function readContent(body, isCustomer) {
  const fields = {};
  let text = null;
  if (body.message !== undefined && body.message !== null) {
    if (!isStr(body.message)) fields.message = 'Tin nhắn phải là chữ.';
    else if (body.message.trim().length > 1000) fields.message = 'Tin nhắn tối đa 1000 ký tự.';
    else if (body.message.trim()) text = body.message.trim();
  }
  let request = null;
  if (body.request !== undefined && body.request !== null) {
    const r = body.request;
    if (!isCustomer) fields.request = 'Chỉ khách hàng gửi yêu cầu đặt lịch.';
    else if (!isObj(r)) fields.request = 'Yêu cầu đặt lịch chưa hợp lệ.';
    else {
      if (!allShootTypes().includes(r.shootType)) fields['request.shootType'] = 'Chọn loại chụp.';
      if (!validDate(r.preferredDate)) fields['request.preferredDate'] = 'Chọn ngày chụp.';
      const { open, close } = S.settings.openingHours;
      if (!validTime(r.preferredTime)) fields['request.preferredTime'] = 'Chọn giờ chụp dạng HH:MM.';
      else if (toMin(r.preferredTime) < toMin(open) || toMin(r.preferredTime) >= toMin(close)) {
        fields['request.preferredTime'] = `Chọn giờ trong khoảng ${open}-${close}.`;
      }
      const extraIds = r.extraIds === undefined ? [] : r.extraIds;
      if (!Array.isArray(extraIds) || extraIds.some((id) => !extraById(id))) fields['request.extraIds'] = 'Có dịch vụ thêm không hợp lệ.';
      if (!Object.keys(fields).length) {
        request = { shootType: r.shootType, preferredDate: r.preferredDate, preferredTime: r.preferredTime, extraIds };
      }
    }
  }
  if (!Object.keys(fields).length && !text && !request) fields.message = 'Nhập tin nhắn hoặc gửi yêu cầu đặt lịch.';
  if (Object.keys(fields).length) invalid(fields);
  return { text, request };
}
function requestText(r) {
  const extras = r.extraIds.map((id) => extraById(id).name);
  return `Yêu cầu đặt lịch: ${r.shootType}, ${fmtDate(r.preferredDate)} lúc ${r.preferredTime}` + (extras.length ? `, thêm ${extras.join(', ')}.` : '.');
}
function writeContent(c, sender, content) {
  let last = null;
  if (content.text) last = addMessage(c, sender, 'text', content.text, null);
  if (content.request) {
    last = addMessage(c, sender, 'request', requestText(content.request), content.request);
    c.shootType = content.request.shootType;
  }
  if (sender.role === 'admin' && c.status === 'Chưa trả lời') c.status = 'Đang tư vấn';
  return last;
}

// ---------------------------------------------------------------- bookings, jobs, reminders
const bookingById = (id) => S.bookings.find((b) => b.id === id);
const holdsTime = (b) => b.status === 'Đã đặt lịch' || b.status === 'Hoàn thành';
const depositOf = (b) => Math.round(b.price * 0.3);
const paymentStatus = (b) => (b.remainingPaid ? 'Đã thanh toán đủ' : b.depositPaid ? 'Đã cọc 30%' : 'Chưa cọc');
const partStatus = (paid) => (paid ? 'Đã thanh toán' : 'Chưa thanh toán');
function bookingItem(b) {
  const c = userById(b.customerId);
  const p = pkgById(b.packageId);
  return {
    id: b.id,
    customer: { id: c.id, name: c.name },
    package: { id: p.id, name: p.name },
    shootType: b.shootType,
    date: b.date,
    status: b.status,
    paymentStatus: paymentStatus(b),
    price: b.price,
  };
}
function bookingDetail(b, viewer) {
  const dep = depositOf(b);
  return {
    ...bookingItem(b),
    conversationId: b.conversationId,
    slots: b.slots,
    extras: b.extraIds.map((id) => {
      const e = extraById(id);
      return { id: e.id, name: e.name, price: e.price };
    }),
    deposit: { percent: 30, amount: dep, status: partStatus(b.depositPaid) },
    remaining: { percent: 70, amount: b.price - dep, status: partStatus(b.remainingPaid) },
    finalLink: viewer.role === 'customer' && !b.remainingPaid ? null : b.finalLink,
  };
}
function loadBooking(ctx, id) {
  const b = bookingById(id);
  if (!b) fail(404, 'not_found', 'Không tìm thấy booking.');
  return b;
}
function ownBooking(ctx, b) {
  if (ctx.user.role === 'customer' && b.customerId !== ctx.user.id) {
    fail(403, 'forbidden', 'Booking này không phải của bạn.');
  }
}

function createJobs(b) {
  for (const s of b.slots) {
    S.jobs.push({
      id: `j-${S.counters.job++}`,
      bookingId: b.id,
      kind: s.kind,
      staffId: s.staffId,
      roomId: s.roomId,
      date: b.date,
      start: s.start,
      end: s.end,
      status: 'Chưa bắt đầu',
    });
  }
}
function moveJobs(b) {
  const mine = S.jobs.filter((j) => j.bookingId === b.id);
  if (mine.length === b.slots.length) {
    mine.forEach((j, i) => {
      const s = b.slots[i];
      Object.assign(j, { kind: s.kind, staffId: s.staffId, roomId: s.roomId, date: b.date, start: s.start, end: s.end });
    });
  } else {
    S.jobs = S.jobs.filter((j) => j.bookingId !== b.id);
    createJobs(b);
  }
}
function jobItem(j) {
  const b = bookingById(j.bookingId);
  return {
    id: j.id,
    bookingId: j.bookingId,
    kind: j.kind,
    status: j.status,
    date: j.date,
    start: j.start,
    end: j.end,
    room: j.roomId ? { id: j.roomId, name: roomById(j.roomId).name } : null,
    customerName: userById(b.customerId).name,
    shootType: b.shootType,
  };
}
function jobDetail(j) {
  const b = bookingById(j.bookingId);
  return {
    ...jobItem(j),
    staff: { id: j.staffId, name: userById(j.staffId).name },
    packageName: pkgById(b.packageId).name,
    previewCount: b.previews.length,
  };
}

function sendAtFor(date, start) {
  const ms = Date.parse(`${date}T${start}:00+07:00`) - S.settings.reminderLeadHours * 3600e3;
  return new Date(ms + 7 * 3600e3).toISOString().slice(0, 19) + '+07:00';
}
function dropPendingReminders(b) {
  S.reminders = S.reminders.filter((r) => !(r.bookingId === b.id && r.emailStatus === 'Chờ gửi'));
}
function makeReminders(b) {
  dropPendingReminders(b);
  for (const s of b.slots) {
    const label =
      s.kind === 'makeup'
        ? `Nhắc lịch makeup với ${userById(s.staffId).name}, ${s.start} ngày ${fmtDate(b.date)}.`
        : `Nhắc lịch chụp: ${b.shootType}, ${s.start} ngày ${fmtDate(b.date)}, ${roomById(s.roomId).name}.`;
    S.reminders.push({
      id: `r-${S.counters.reminder++}`,
      bookingId: b.id,
      customerId: b.customerId,
      label,
      sendAt: sendAtFor(b.date, s.start),
      channels: ['email', 'app'],
      emailStatus: 'Chờ gửi',
    });
  }
}

// ---------------------------------------------------------------- multipart (one file)
function parseMultipart(buf, contentType) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!m) return [];
  const boundary = Buffer.from('--' + (m[1] || m[2]).trim());
  const parts = [];
  let pos = buf.indexOf(boundary);
  while (pos !== -1) {
    const next = buf.indexOf(boundary, pos + boundary.length);
    if (next === -1) break;
    let chunk = buf.subarray(pos + boundary.length, next);
    if (chunk[0] === 13 && chunk[1] === 10) chunk = chunk.subarray(2);
    if (chunk[chunk.length - 2] === 13 && chunk[chunk.length - 1] === 10) chunk = chunk.subarray(0, chunk.length - 2);
    const end = chunk.indexOf('\r\n\r\n');
    if (end !== -1) {
      const head = chunk.subarray(0, end).toString('utf8');
      const name = /name="([^"]*)"/i.exec(head);
      const filename = /filename="([^"]*)"/i.exec(head);
      const type = /content-type:\s*([^\r\n;]+)/i.exec(head);
      parts.push({
        name: name ? name[1] : '',
        filename: filename ? filename[1] : null,
        type: type ? type[1].trim().toLowerCase() : '',
        size: chunk.length - end - 4,
      });
    }
    pos = next;
  }
  return parts;
}

// ---------------------------------------------------------------- routes
const routes = [];
const route = (method, pattern, handler) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:([a-zA-Z]+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '/?$');
  routes.push({ method, re, keys, handler });
};

// ----- auth
route('POST', '/api/auth/login', (ctx) => {
  const { email, password } = ctx.body;
  const fields = {};
  if (!isStr(email) || !email.trim()) fields.email = 'Nhập e-mail.';
  else if (!EMAIL_RE.test(email.trim()) || email.length > 254) fields.email = 'E-mail chưa đúng định dạng.';
  if (!isStr(password) || !password) fields.password = 'Nhập mật khẩu.';
  else if (password.length > 100) fields.password = 'Mật khẩu tối đa 100 ký tự.';
  if (Object.keys(fields).length) invalid(fields);
  const u = S.users.find((x) => x.email && x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password);
  if (!u) fail(401, 'invalid_credentials', 'E-mail hoặc mật khẩu chưa đúng.');
  return [200, { token: 'token-' + u.id, user: pub(u) }];
});
route('GET', '/api/auth/me', (ctx) => [200, { user: pub(needUser(ctx)) }]);

// ----- catalogue
const byService = (list, ctx) => {
  const id = ctx.query.get('serviceId');
  return id ? list.filter((x) => x.serviceId === id) : list;
};
route('GET', '/api/services', () => [200, catalogue.services]);
route('GET', '/api/packages', (ctx) => [200, byService(catalogue.packages, ctx)]);
route('GET', '/api/extras', () => [200, catalogue.extras]);
route('GET', '/api/photos', (ctx) => [200, byService(catalogue.photos, ctx)]);
route('GET', '/api/reviews', (ctx) => [200, byService(catalogue.reviews, ctx)]);

// ----- chat
route('GET', '/api/conversations', (ctx) => {
  needRole(ctx, ['customer', 'admin'], 'Bạn không có quyền xem cuộc trò chuyện.');
  const list = S.conversations.filter((c) => ctx.user.role === 'admin' || c.customerId === ctx.user.id);
  list.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
  return [200, list.map(convSummary)];
});
route('POST', '/api/conversations', (ctx) => {
  needRole(ctx, ['customer'], 'Chỉ khách hàng mới bắt đầu cuộc trò chuyện.');
  const content = readContent(ctx.body, true);
  const c = {
    id: `c-${S.counters.conversation++}`,
    customerId: ctx.user.id,
    shootType: null,
    status: 'Chưa trả lời',
    bookingId: null,
    updatedAt: nowIso(),
    proposals: [],
    messages: [],
  };
  writeContent(c, ctx.user, content);
  S.conversations.push(c);
  return [201, convDetail(c)];
});
route('GET', '/api/conversations/:id', (ctx) => {
  needRole(ctx, ['customer', 'admin'], 'Bạn không có quyền xem cuộc trò chuyện này.');
  return [200, convDetail(loadConv(ctx, ctx.params.id))];
});
route('POST', '/api/conversations/:id/messages', (ctx) => {
  needRole(ctx, ['customer', 'admin'], 'Bạn không có quyền nhắn trong cuộc trò chuyện này.');
  const c = loadConv(ctx, ctx.params.id, 'Bạn không có quyền nhắn trong cuộc trò chuyện này.');
  const content = readContent(ctx.body, ctx.user.role === 'customer');
  if (c.status === 'Hoàn thành') fail(409, 'invalid_state', 'Cuộc trò chuyện đã hoàn thành.');
  const message = writeContent(c, ctx.user, content);
  return [201, { message, status: c.status }];
});
route('POST', '/api/conversations/:id/proposals', (ctx) => {
  needRole(ctx, ['admin'], 'Chỉ quản lý studio mới đề xuất lịch.');
  const c = loadConv(ctx, ctx.params.id);
  const fields = {};
  if (!validDate(ctx.body.date)) fields.date = isStr(ctx.body.date) && ctx.body.date ? 'Nhập ngày dạng YYYY-MM-DD.' : 'Chọn ngày.';
  const parsed = parseSlots(ctx.body.slots);
  if (parsed.error) fields.slots = parsed.error;
  if (Object.keys(fields).length) invalid(fields);
  if (c.status === 'Hoàn thành') fail(409, 'invalid_state', 'Cuộc trò chuyện đã hoàn thành.');
  if (c.bookingId) fail(409, 'invalid_state', 'Cuộc trò chuyện này đã có booking.');
  requireFree(ctx.body.date, parsed.slots);
  for (const p of c.proposals) if (p.status === 'open') p.status = 'replaced';
  const proposal = { id: `pr-${S.counters.proposal++}`, status: 'open', date: ctx.body.date, slots: parsed.slots, proposedAt: nowIso() };
  c.proposals.push(proposal);
  c.status = 'Đang tư vấn';
  const text = `Đề xuất: ${describeSlots(parsed.slots)}, ${weekday(proposal.date)} ${fmtDate(proposal.date)}.`;
  const message = addMessage(c, ctx.user, 'proposal', text, proposal);
  return [201, { proposal, message }];
});
route('POST', '/api/conversations/:id/agreement', (ctx) => {
  needRole(ctx, ['customer'], 'Chỉ khách hàng mới trả lời đề xuất.');
  const c = loadConv(ctx, ctx.params.id, 'Bạn không có quyền trả lời trong cuộc trò chuyện này.');
  const d = ctx.body.decision;
  if (d !== 'agreed' && d !== 'declined') invalid({ decision: 'Chọn đồng ý hoặc từ chối.' });
  const proposal = c.proposals.find((p) => p.status === 'open');
  if (!proposal) fail(409, 'no_open_proposal', 'Chưa có đề xuất nào đang chờ bạn trả lời.');
  proposal.status = d;
  c.status = d === 'agreed' ? 'Đã chốt lịch' : 'Đang tư vấn';
  const text = d === 'agreed' ? 'Dạ ổn ạ, mình chọn khung giờ này nhé.' : 'Mình chưa thể chọn khung giờ này ạ.';
  const message = addMessage(c, ctx.user, 'agreement', text, { decision: d, proposalId: proposal.id });
  return [200, { status: c.status, proposal, message }];
});

// ----- schedule
route('GET', '/api/resources', (ctx) => {
  needRole(ctx, ['admin'], 'Chỉ quản lý studio mới xem nhân viên và phòng.');
  return [
    200,
    {
      staff: staffList().map((u) => ({ id: u.id, name: u.name, skill: u.skill })),
      rooms: catalogue.rooms,
    },
  ];
});
route('POST', '/api/schedule/check', (ctx) => {
  needRole(ctx, ['admin'], 'Chỉ quản lý studio mới kiểm tra lịch.');
  const fields = {};
  if (!validDate(ctx.body.date)) fields.date = isStr(ctx.body.date) && ctx.body.date ? 'Nhập ngày dạng YYYY-MM-DD.' : 'Chọn ngày.';
  const parsed = parseSlots(ctx.body.slots);
  if (parsed.error) fields.slots = parsed.error;
  if (Object.keys(fields).length) invalid(fields);
  const ignore = isStr(ctx.body.ignoreBookingId) ? ctx.body.ignoreBookingId : undefined;
  return [200, checkSchedule(ctx.body.date, parsed.slots, ignore)];
});

// ----- bookings
route('GET', '/api/bookings', (ctx) => {
  needRole(ctx, ['customer', 'admin'], 'Bạn không có quyền xem booking.');
  const list = S.bookings.filter((b) => ctx.user.role === 'admin' || b.customerId === ctx.user.id);
  list.sort((a, b) => idNum(b.id) - idNum(a.id));
  return [200, list.map(bookingItem)];
});
route('POST', '/api/bookings', (ctx) => {
  needRole(ctx, ['admin'], 'Chỉ quản lý studio mới tạo booking.');
  const b = ctx.body;
  const fields = {};
  if (!isStr(b.conversationId) || !b.conversationId) fields.conversationId = 'Chọn cuộc trò chuyện.';
  const pkg = isStr(b.packageId) ? pkgById(b.packageId) : null;
  if (!pkg) fields.packageId = 'Chọn gói.';
  if (!isStr(b.shootType) || !b.shootType) fields.shootType = 'Chọn loại chụp.';
  else if (pkg && !serviceById(pkg.serviceId).shootTypes.includes(b.shootType)) fields.shootType = 'Loại chụp không thuộc gói này.';
  if (!validDate(b.date)) fields.date = isStr(b.date) && b.date ? 'Nhập ngày dạng YYYY-MM-DD.' : 'Chọn ngày.';
  const parsed = parseSlots(b.slots);
  if (parsed.error) fields.slots = parsed.error;
  const extraIds = b.extraIds === undefined ? [] : b.extraIds;
  if (!Array.isArray(extraIds) || extraIds.some((id) => !extraById(id))) fields.extraIds = 'Có dịch vụ thêm không hợp lệ.';
  if (Object.keys(fields).length) invalid(fields);
  const c = convById(b.conversationId);
  if (!c) fail(404, 'not_found', 'Không tìm thấy cuộc trò chuyện.');
  if (c.status !== 'Đã chốt lịch') fail(409, 'not_agreed', 'Khách hàng chưa đồng ý lịch nên chưa tạo được booking.');
  if (c.bookingId) fail(409, 'already_exists', 'Cuộc trò chuyện này đã có booking.');
  requireFree(b.date, parsed.slots);
  const price = pkg.price + extraIds.reduce((sum, id) => sum + extraById(id).price, 0);
  const booking = {
    id: `GS-${S.counters.booking++}`,
    conversationId: c.id,
    customerId: c.customerId,
    packageId: pkg.id,
    shootType: b.shootType,
    date: b.date,
    slots: parsed.slots,
    extraIds,
    status: 'Chờ cọc 30%',
    price,
    depositPaid: false,
    remainingPaid: false,
    finalLink: null,
    selection: [],
    previews: [],
  };
  S.bookings.push(booking);
  c.bookingId = booking.id;
  createJobs(booking);
  return [201, bookingDetail(booking, ctx.user)];
});
route('GET', '/api/bookings/:id', (ctx) => {
  needRole(ctx, ['customer', 'admin'], 'Bạn không có quyền xem booking.');
  const b = loadBooking(ctx, ctx.params.id);
  ownBooking(ctx, b);
  return [200, bookingDetail(b, ctx.user)];
});
route('PATCH', '/api/bookings/:id', (ctx) => {
  needRole(ctx, ['admin'], 'Chỉ quản lý studio mới đổi booking.');
  const b = loadBooking(ctx, ctx.params.id);
  const fields = {};
  if (!validDate(ctx.body.date)) fields.date = isStr(ctx.body.date) && ctx.body.date ? 'Nhập ngày dạng YYYY-MM-DD.' : 'Chọn ngày.';
  const parsed = parseSlots(ctx.body.slots);
  if (parsed.error) fields.slots = parsed.error;
  if (Object.keys(fields).length) invalid(fields);
  if (b.status !== 'Chờ cọc 30%' && b.status !== 'Đã đặt lịch') fail(409, 'invalid_state', 'Booking này không đổi được nữa.');
  requireFree(ctx.body.date, parsed.slots, b.id);
  b.date = ctx.body.date;
  b.slots = parsed.slots;
  moveJobs(b);
  if (b.depositPaid) makeReminders(b);
  return [200, bookingDetail(b, ctx.user)];
});
route('POST', '/api/bookings/:id/cancel', (ctx) => {
  needRole(ctx, ['admin'], 'Chỉ quản lý studio mới hủy booking.');
  const b = loadBooking(ctx, ctx.params.id);
  if (b.status === 'Đã hủy') fail(409, 'invalid_state', 'Booking này đã hủy.');
  if (b.status === 'Hoàn thành') fail(409, 'invalid_state', 'Booking đã hoàn thành, không hủy được.');
  b.status = 'Đã hủy';
  S.jobs = S.jobs.filter((j) => j.bookingId !== b.id);
  dropPendingReminders(b);
  return [200, bookingDetail(b, ctx.user)];
});
route('PUT', '/api/bookings/:id/final-link', (ctx) => {
  needRole(ctx, ['admin'], 'Chỉ quản lý studio mới thêm liên kết ảnh.');
  const b = loadBooking(ctx, ctx.params.id);
  const url = ctx.body.url;
  let ok = isStr(url) && url.length <= 500 && url.startsWith('https://');
  if (ok) {
    try {
      new URL(url);
    } catch {
      ok = false;
    }
  }
  if (!ok) invalid({ url: 'Nhập địa chỉ bắt đầu bằng https://.' });
  if (b.status === 'Đã hủy') fail(409, 'invalid_state', 'Booking này đã hủy.');
  b.finalLink = url;
  return [200, bookingDetail(b, ctx.user)];
});

// ----- payments
const payView = (p) => ({ id: p.id, bookingId: p.bookingId, kind: p.kind, amount: p.amount, status: p.status, redirectUrl: `/pay/${p.id}` });
route('POST', '/api/bookings/:id/payments', (ctx) => {
  needRole(ctx, ['customer'], 'Chỉ khách hàng của booking mới thanh toán được.');
  const b = loadBooking(ctx, ctx.params.id);
  ownBooking(ctx, b);
  const kind = ctx.body.kind;
  if (kind !== 'deposit' && kind !== 'remaining') invalid({ kind: 'Chọn cọc 30% hoặc thanh toán phần còn lại.' });
  if (kind === 'deposit') {
    if (b.depositPaid) fail(409, 'invalid_state', 'Booking này đã thanh toán cọc.');
    if (b.status !== 'Chờ cọc 30%') fail(409, 'invalid_state', 'Booking này không còn chờ cọc.');
  } else {
    if (!b.depositPaid || b.status !== 'Đã đặt lịch') fail(409, 'invalid_state', 'Cần thanh toán cọc 30% trước.');
    if (b.remainingPaid) fail(409, 'invalid_state', 'Phần còn lại đã thanh toán.');
  }
  const amount = kind === 'deposit' ? depositOf(b) : b.price - depositOf(b);
  const p = { id: `p-${S.counters.payment++}`, bookingId: b.id, kind, amount, status: 'pending' };
  S.payments.push(p);
  return [201, payView(p)];
});
function loadPayment(ctx) {
  const p = S.payments.find((x) => x.id === ctx.params.id);
  if (!p) fail(404, 'not_found', 'Không tìm thấy giao dịch.');
  ownBooking(ctx, bookingById(p.bookingId));
  return p;
}
route('GET', '/api/payments/:id', (ctx) => {
  needRole(ctx, ['customer'], 'Chỉ khách hàng của booking mới xem giao dịch.');
  return [200, payView(loadPayment(ctx))];
});
route('POST', '/api/payments/:id/result', (ctx) => {
  needRole(ctx, ['customer'], 'Chỉ khách hàng của booking mới thanh toán được.');
  const p = loadPayment(ctx);
  const outcome = ctx.body.outcome;
  if (outcome !== 'success' && outcome !== 'failure') invalid({ outcome: 'Chọn thanh toán thành công hoặc thất bại.' });
  if (p.status !== 'pending') fail(409, 'invalid_state', 'Giao dịch này đã có kết quả.');
  const b = bookingById(p.bookingId);
  if (outcome === 'failure') {
    p.status = 'failed';
  } else if (p.kind === 'deposit') {
    const reasons = rawClashes(b.date, b.slots, b.id);
    if (reasons.length) {
      p.status = 'failed';
      fail(409, 'schedule_clash', 'Thời gian này không còn trống, giao dịch không được ghi nhận. ' + reasons.join(' '));
    }
    p.status = 'succeeded';
    b.depositPaid = true;
    b.status = 'Đã đặt lịch';
    makeReminders(b);
  } else {
    p.status = 'succeeded';
    b.remainingPaid = true;
  }
  return [200, { payment: payView(p), booking: { id: b.id, status: b.status, paymentStatus: paymentStatus(b) } }];
});

// ----- reminders
route('GET', '/api/reminders', (ctx) => {
  needRole(ctx, ['customer'], 'Chỉ khách hàng mới xem được nhắc lịch.');
  const list = S.reminders.filter((r) => r.customerId === ctx.user.id);
  list.sort((a, b) => (a.sendAt < b.sendAt ? 1 : a.sendAt > b.sendAt ? -1 : 0));
  return [200, list.map(({ customerId, ...r }) => r)];
});

// ----- jobs
function loadJob(ctx) {
  const j = S.jobs.find((x) => x.id === ctx.params.id);
  if (!j) fail(404, 'not_found', 'Không tìm thấy công việc.');
  if (ctx.user.role === 'staff' && j.staffId !== ctx.user.id) fail(403, 'forbidden', 'Công việc này không được giao cho bạn.');
  return j;
}
route('GET', '/api/jobs', (ctx) => {
  needRole(ctx, ['staff', 'admin'], 'Bạn không có quyền xem công việc.');
  const list = S.jobs.filter((j) => ctx.user.role === 'admin' || j.staffId === ctx.user.id);
  list.sort((a, b) => (a.date + a.start + a.id < b.date + b.start + b.id ? -1 : 1));
  return [200, list.map(jobItem)];
});
route('GET', '/api/jobs/:id', (ctx) => {
  needRole(ctx, ['staff', 'admin'], 'Bạn không có quyền xem công việc.');
  return [200, jobDetail(loadJob(ctx))];
});
route('PATCH', '/api/jobs/:id', (ctx) => {
  needRole(ctx, ['staff'], 'Chỉ nhân viên được giao mới cập nhật công việc.');
  const j = loadJob(ctx);
  const order = ['Chưa bắt đầu', 'Đang thực hiện', 'Hoàn thành'];
  const to = ctx.body.status;
  if (!order.includes(to)) invalid({ status: 'Chọn Chưa bắt đầu, Đang thực hiện hoặc Hoàn thành.' });
  const diff = order.indexOf(to) - order.indexOf(j.status);
  if (diff < 1) fail(409, 'invalid_state', 'Không thể chuyển ngược hoặc giữ nguyên trạng thái công việc.');
  if (diff > 1) fail(409, 'invalid_state', 'Công việc phải chuyển qua Đang thực hiện trước.');
  j.status = to;
  return [200, jobDetail(j)];
});

// ----- gallery
const galleryView = (b) => ({
  bookingId: b.id,
  maxPhotos: pkgById(b.packageId).maxPhotos,
  photos: b.previews.map((p) => ({ id: p.id, title: p.title, url: p.url, selected: b.selection.includes(p.id) })),
});
route('GET', '/api/bookings/:id/photos', (ctx) => {
  needUser(ctx);
  const b = loadBooking(ctx, ctx.params.id);
  const role = ctx.user.role;
  const staffOnIt = role === 'staff' && S.jobs.some((j) => j.bookingId === b.id && j.staffId === ctx.user.id);
  const ok = role === 'admin' || (role === 'customer' && b.customerId === ctx.user.id) || staffOnIt;
  if (!ok) fail(403, 'forbidden', 'Bạn không có quyền xem ảnh của booking này.');
  return [200, galleryView(b)];
});
route('POST', '/api/bookings/:id/previews', (ctx) => {
  needRole(ctx, ['staff'], 'Chỉ nhân viên được giao mới thêm ảnh xem trước.');
  const b = loadBooking(ctx, ctx.params.id);
  if (!S.jobs.some((j) => j.bookingId === b.id && j.staffId === ctx.user.id)) {
    fail(403, 'forbidden', 'Bạn không có công việc nào trong booking này.');
  }
  if (b.status === 'Đã hủy' || b.status === 'Hoàn thành') fail(409, 'invalid_state', 'Booking này không nhận thêm ảnh xem trước.');
  const file = parseMultipart(ctx.raw, ctx.contentType).find((p) => p.name === 'file' && p.filename !== null);
  if (!file) invalid({ file: 'Chọn một ảnh.' });
  if (file.type !== 'image/jpeg' && file.type !== 'image/png') invalid({ file: 'Chỉ nhận ảnh JPEG hoặc PNG.' });
  if (file.size > 2 * 1024 * 1024) invalid({ file: 'Ảnh tối đa 2 MB.' });
  const photo = {
    id: `ph-${S.counters.photo++}`,
    title: file.filename,
    url: `/samples/preview-0${(b.previews.length % 6) + 1}.svg`,
  };
  b.previews.push(photo);
  return [201, { photo: { ...photo, selected: false }, count: b.previews.length }];
});
route('PUT', '/api/bookings/:id/selection', (ctx) => {
  needRole(ctx, ['customer'], 'Chỉ khách hàng của booking mới chọn ảnh.');
  const b = loadBooking(ctx, ctx.params.id);
  ownBooking(ctx, b);
  const ids = ctx.body.photoIds;
  const max = pkgById(b.packageId).maxPhotos;
  if (!Array.isArray(ids) || ids.some((x) => !isStr(x))) invalid({ photoIds: 'Chọn ảnh để giữ lại.' });
  if (new Set(ids).size !== ids.length) invalid({ photoIds: 'Mỗi ảnh chỉ chọn một lần.' });
  if (ids.some((id) => !b.previews.some((p) => p.id === id))) invalid({ photoIds: 'Có ảnh không thuộc booking này.' });
  if (ids.length > max) invalid({ photoIds: `Chỉ được chọn tối đa ${max} ảnh.` });
  if (b.status === 'Đã hủy' || b.status === 'Hoàn thành') fail(409, 'invalid_state', 'Booking này không đổi lựa chọn ảnh được nữa.');
  b.selection = ids;
  return [200, { ...galleryView(b), selectedCount: ids.length }];
});
route('POST', '/api/bookings/:id/receive', (ctx) => {
  needRole(ctx, ['customer'], 'Chỉ khách hàng của booking mới nhận ảnh.');
  const b = loadBooking(ctx, ctx.params.id);
  ownBooking(ctx, b);
  if (b.status === 'Hoàn thành') fail(409, 'invalid_state', 'Bạn đã nhận ảnh của booking này.');
  if (b.status !== 'Đã đặt lịch') fail(409, 'invalid_state', 'Booking này chưa đến bước nhận ảnh.');
  const missing = [];
  if (!b.remainingPaid) missing.push('thanh toán phần còn lại');
  if (b.selection.length === 0) missing.push('chọn ít nhất một ảnh');
  if (!b.finalLink) missing.push('studio gửi liên kết ảnh');
  if (missing.length) fail(409, 'invalid_state', `Chưa thể nhận ảnh: còn thiếu ${missing.join(', ')}.`);
  b.status = 'Hoàn thành';
  const c = b.conversationId && convById(b.conversationId);
  if (c) c.status = 'Hoàn thành';
  return [200, { status: b.status, finalLink: b.finalLink }];
});

// ----- admin
route('GET', '/api/admins', (ctx) => {
  needRole(ctx, ['superadmin'], 'Chỉ superadmin mới quản lý tài khoản admin.');
  const list = S.users.filter((u) => u.role === 'admin');
  list.sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
  return [200, list.map((u) => ({ id: u.id, name: u.name, email: u.email, createdAt: u.createdAt }))];
});
const slug = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
route('POST', '/api/admins', (ctx) => {
  needRole(ctx, ['superadmin'], 'Chỉ superadmin mới quản lý tài khoản admin.');
  const { name, email, password } = ctx.body;
  const fields = {};
  if (!isStr(name) || !name.trim()) fields.name = 'Nhập họ tên.';
  else if (name.trim().length > 100) fields.name = 'Họ tên tối đa 100 ký tự.';
  if (!isStr(email) || !email.trim()) fields.email = 'Nhập e-mail.';
  else if (!EMAIL_RE.test(email.trim()) || email.length > 254) fields.email = 'E-mail chưa đúng định dạng.';
  if (!isStr(password) || password.length < 8) fields.password = 'Nhập mật khẩu từ 8 ký tự.';
  else if (password.length > 100) fields.password = 'Mật khẩu tối đa 100 ký tự.';
  if (Object.keys(fields).length) invalid(fields);
  const mail = email.trim().toLowerCase();
  if (S.users.some((u) => u.email && u.email.toLowerCase() === mail)) fail(409, 'already_exists', 'E-mail này đã có tài khoản.');
  const first = slug(name.trim().split(/\s+/).pop()) || 'admin';
  let id = `u-${first}`;
  for (let n = 2; userById(id); n++) id = `u-${first}-${n}`;
  const u = { id, name: name.trim(), role: 'admin', email: mail, password, createdAt: nowIso() };
  S.users.push(u);
  return [201, { id: u.id, name: u.name, email: u.email, createdAt: u.createdAt }];
});
route('GET', '/api/settings', (ctx) => {
  needRole(ctx, ['superadmin'], 'Chỉ superadmin mới xem cài đặt.');
  return [200, S.settings];
});
route('PUT', '/api/settings', (ctx) => {
  needRole(ctx, ['superadmin'], 'Chỉ superadmin mới đổi cài đặt.');
  const { openingHours: oh, reminderLeadHours: lead } = ctx.body;
  const fields = {};
  const o = isObj(oh) ? oh : {};
  if (!validTime(o.open)) fields['openingHours.open'] = 'Nhập giờ mở cửa dạng HH:MM.';
  if (!validTime(o.close)) fields['openingHours.close'] = 'Nhập giờ đóng cửa dạng HH:MM.';
  else if (validTime(o.open) && toMin(o.close) <= toMin(o.open)) fields['openingHours.close'] = 'Giờ đóng cửa phải sau giờ mở cửa.';
  if (!Number.isInteger(lead) || lead < 1 || lead > 168) fields.reminderLeadHours = 'Nhập số giờ từ 1 đến 168.';
  if (Object.keys(fields).length) invalid(fields);
  S.settings = { openingHours: { open: o.open, close: o.close }, reminderLeadHours: lead };
  return [200, S.settings];
});

// ---------------------------------------------------------------- server
const emptyLists = (v) =>
  Array.isArray(v) ? [] : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, emptyLists(x)])) : v;

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size <= 20 * 1024 * 1024) chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function handle(req, url, raw) {
  if (!url.pathname.startsWith('/api/')) fail(404, 'not_found', 'Không tìm thấy đường dẫn.');
  const isSignIn = (req.method === 'POST' && url.pathname === '/api/auth/login') || (req.method === 'GET' && url.pathname === '/api/auth/me');
  if (MODE === 'error' && !isSignIn) fail(500, 'server_error', 'Máy chủ gặp lỗi. Hãy thử lại.');
  const contentType = req.headers['content-type'] || '';
  let body = {};
  if (raw.length && contentType.includes('application/json')) {
    try {
      const parsed = JSON.parse(raw.toString('utf8'));
      body = isObj(parsed) ? parsed : {};
    } catch {
      fail(400, 'validation_failed', 'Nội dung gửi lên không phải JSON hợp lệ.');
    }
  }
  for (const r of routes) {
    if (r.method !== req.method) continue;
    const m = r.re.exec(url.pathname);
    if (!m) continue;
    const params = {};
    r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
    const ctx = { user: currentUser(req), params, query: url.searchParams, body, raw, contentType };
    return r.handler(ctx);
  }
  fail(404, 'not_found', 'Không tìm thấy đường dẫn.');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let status = 500;
  let payload;
  try {
    const raw = await readBody(req);
    await sleep(DELAY);
    const [code, data] = handle(req, url, raw);
    status = code;
    payload = MODE === 'empty' ? emptyLists(data) : data;
  } catch (e) {
    if (e instanceof ApiError) {
      status = e.status;
      payload = { error: { code: e.code, message: e.message, ...(e.fields ? { fields: e.fields } : {}) } };
    } else {
      console.error(e);
      status = 500;
      payload = { error: { code: 'server_error', message: 'Máy chủ gặp lỗi. Hãy thử lại.' } };
    }
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
  console.log(`${req.method} ${url.pathname}${url.search} ${status}`);
});

server.listen(PORT, () => console.log(`GradStudio mock on http://localhost:${PORT} (mode: ${MODE})`));