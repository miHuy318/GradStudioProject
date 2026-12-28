import { isId } from './validate.js';
import { addDays, formatDate, fromMinutes, isRealDate, isTime, toMinutes } from './time.js';

const UNKNOWN = 'Trường này không được dùng.';
const BLOCKING = ['Đã đặt lịch', 'Hoàn thành']; // a booking holds a time once its deposit is paid

// The people, the rooms and the opening hours that slots are checked against.
export async function loadContext(db) {
  const [staff, rooms, settings] = await Promise.all([
    db.query("select id, name, skill from users where role = 'staff' order by created_at, id"),
    db.query('select id, name from rooms order by pos'),
    db.query("select value from settings where key = 'openingHours'"),
  ]);
  return {
    staff: new Map(staff.rows.map((r) => [r.id, r])),
    rooms: new Map(rooms.rows.map((r) => [r.id, r])),
    hours: settings.rows[0]?.value ?? { open: '08:00', close: '18:00' },
  };
}

// --- checking the shape of a list of slots (400) ---------------------------------------------

const SLOT_KEYS = ['kind', 'staffId', 'roomId', 'start', 'end'];

// Returns null, or an object of dotted field names and messages: { 'slots.0.end': '...' }.
export function validateSlots(value, ctx) {
  if (!Array.isArray(value) || value.length === 0) return { slots: 'Chọn ít nhất một khung giờ.' };
  if (value.length > 4) return { slots: 'Chọn tối đa 4 khung giờ.' };
  const fields = {};
  value.forEach((s, i) => {
    const at = (k) => `slots.${i}.${k}`;
    if (s === null || typeof s !== 'object' || Array.isArray(s)) {
      fields[`slots.${i}`] = 'Khung giờ phải là một đối tượng.';
      return;
    }
    for (const k of Object.keys(s)) if (!SLOT_KEYS.includes(k)) fields[at(k)] = UNKNOWN;
    if (s.kind !== 'makeup' && s.kind !== 'shoot') fields[at('kind')] = 'Chọn makeup hoặc chụp.';
    if (!isId(s.staffId) || !ctx.staff.has(s.staffId)) fields[at('staffId')] = 'Chọn một nhân viên của studio.';
    if (s.kind === 'shoot') {
      if (!isId(s.roomId) || !ctx.rooms.has(s.roomId)) fields[at('roomId')] = 'Chọn phòng chụp.';
    } else if (s.kind === 'makeup' && s.roomId !== null && s.roomId !== undefined) {
      fields[at('roomId')] = 'Makeup không cần phòng.';
    }
    if (!isTime(s.start)) fields[at('start')] = 'Nhập giờ bắt đầu dạng HH:MM.';
    if (!isTime(s.end)) fields[at('end')] = 'Nhập giờ kết thúc dạng HH:MM.';
    else if (isTime(s.start) && toMinutes(s.end) <= toMinutes(s.start))
      fields[at('end')] = 'Giờ kết thúc phải sau giờ bắt đầu.';
  });
  return Object.keys(fields).length ? fields : null;
}

export const normalizeSlots = (slots) =>
  slots.map((s) => ({
    kind: s.kind,
    staffId: s.staffId,
    roomId: s.kind === 'shoot' ? s.roomId : null,
    start: s.start,
    end: s.end,
  }));

export const validateDate = (v) => (isRealDate(v) ? null : 'Nhập ngày theo dạng YYYY-MM-DD.');
export const validateBookingId = (v) => (v === undefined || isId(v) ? null : 'Mã booking chưa đúng.');

// --- the clash check (R1) ---------------------------------------------------------------------

const overlap = (a, b) => toMinutes(a.start) < toMinutes(b.end) && toMinutes(b.start) < toMinutes(a.end);

// Everything that is not free on one day: fixed busy times, and the slots of bookings whose
// deposit is paid. `ignoreBookingId` leaves out the booking that is being changed.
async function loadBlocks(db, date, ignoreBookingId) {
  const busy = await db.query('select staff_id, room_id, start_time, end_time from busy_blocks where date = $1', [
    date,
  ]);
  const bookings = await db.query(
    'select slots from bookings where date = $1 and status = any($2) and ($3::text is null or id <> $3)',
    [date, BLOCKING, ignoreBookingId ?? null],
  );
  return [
    ...busy.rows.map((r) => ({ staffId: r.staff_id, roomId: r.room_id, start: r.start_time, end: r.end_time })),
    ...bookings.rows.flatMap((b) =>
      b.slots.map((s) => ({ staffId: s.staffId, roomId: s.roomId, start: s.start, end: s.end })),
    ),
  ];
}

function findReasons(date, slots, blocks, ctx) {
  const reasons = [];
  const day = formatDate(date);
  const staffName = (id) => ctx.staff.get(id)?.name ?? id;
  const roomName = (id) => ctx.rooms.get(id)?.name ?? id;
  const add = (text) => reasons.includes(text) || reasons.push(text);
  const { open, close } = ctx.hours;

  slots.forEach((s, i) => {
    if (toMinutes(s.start) < toMinutes(open) || toMinutes(s.end) > toMinutes(close)) {
      add(`Ngoài giờ mở cửa (${open} đến ${close}): ${s.start}-${s.end}.`);
    }
    for (const b of blocks) {
      if (!overlap(s, b)) continue;
      if (b.staffId && b.staffId === s.staffId)
        add(`${staffName(s.staffId)} bận từ ${b.start} đến ${b.end} ngày ${day}.`);
      if (b.roomId && b.roomId === s.roomId)
        add(`${roomName(s.roomId)} đã có lịch từ ${b.start} đến ${b.end} ngày ${day}.`);
    }
    for (const o of slots.slice(i + 1)) {
      if (!overlap(s, o)) continue;
      if (s.staffId === o.staffId) add(`${staffName(s.staffId)} bị xếp hai khung giờ trùng nhau.`);
      if (s.roomId && s.roomId === o.roomId) add(`${roomName(s.roomId)} bị xếp hai khung giờ trùng nhau.`);
    }
  });
  return reasons;
}

const describe = (slots) =>
  slots.map((s) => `${s.kind === 'makeup' ? 'makeup' : 'chụp'} ${s.start}-${s.end}`).join(', ');

// The nearest free time that keeps the order and the lengths of the slots (and their gaps): the
// same day from the asked time, then the same day from opening, then the next days.
async function findAlternative(db, ctx, date, slots, ignoreBookingId, firstBlocks) {
  const open = toMinutes(ctx.hours.open);
  const close = toMinutes(ctx.hours.close);
  const first = Math.min(...slots.map((s) => toMinutes(s.start)));
  const span = Math.max(...slots.map((s) => toMinutes(s.end))) - first;

  for (let n = 0; n <= 7; n += 1) {
    const day = addDays(date, n);
    const blocks = n === 0 ? firstBlocks : await loadBlocks(db, day, ignoreBookingId);
    const starts = [];
    for (let t = open; t + span <= close; t += 15) starts.push(t);
    const ordered = n === 0 ? [...starts.filter((t) => t >= first), ...starts.filter((t) => t < first)] : starts;
    for (const t of ordered) {
      const moved = slots.map((s) => ({
        ...s,
        start: fromMinutes(toMinutes(s.start) - first + t),
        end: fromMinutes(toMinutes(s.end) - first + t),
      }));
      if (findReasons(day, moved, blocks, ctx).length === 0) return { date: day, slots: moved };
    }
  }
  return null;
}

// `slots` is already validated and normalised. Changes nothing.
export async function checkSchedule(db, ctx, { date, slots, ignoreBookingId }) {
  const blocks = await loadBlocks(db, date, ignoreBookingId);
  const reasons = findReasons(date, slots, blocks, ctx);
  if (reasons.length === 0) {
    return { clash: false, reasons: [], alternative: null, message: 'Không trùng lịch. Có thể đề xuất thời gian này.' };
  }
  const alternative = await findAlternative(db, ctx, date, slots, ignoreBookingId, blocks);
  const hint = alternative
    ? ` Thời gian trống gần nhất: ${describe(alternative.slots)}${alternative.date === date ? '' : ` ngày ${formatDate(alternative.date)}`}.`
    : '';
  return { clash: true, reasons, alternative, message: `Trùng lịch: ${reasons.join(' ')}${hint}` };
}
