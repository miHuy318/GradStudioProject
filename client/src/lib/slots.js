// Helpers for the time slots of docs/api/README.md:
// { kind: 'makeup' | 'shoot', staffId, roomId (null for make-up), start, end }

const pad = (n) => String(n).padStart(2, '0');
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

export function addMinutes(time, minutes) {
  if (!/^\d{2}:\d{2}$/.test(time)) return '';
  const x = toMin(time) + minutes;
  if (x < 0 || x >= 24 * 60) return '';
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
}

export const validRange = (start, end) =>
  /^\d{2}:\d{2}$/.test(start) && /^\d{2}:\d{2}$/.test(end) && toMin(end) > toMin(start);

// Form values -> slots for the API.
export function buildSlots(v) {
  const slots = [];
  if (v.withMakeup) {
    slots.push({ kind: 'makeup', staffId: v.makeupStaff, roomId: null, start: v.makeupStart, end: v.makeupEnd });
  }
  slots.push({ kind: 'shoot', staffId: v.shootStaff, roomId: v.shootRoom, start: v.shootStart, end: v.shootEnd });
  return slots;
}

// Slots from the API (an alternative time) -> form values.
export function slotsToValues(slots, current) {
  const makeup = slots.find((s) => s.kind === 'makeup');
  const shoot = slots.find((s) => s.kind === 'shoot');
  const next = { ...current, withMakeup: Boolean(makeup) };
  if (makeup) Object.assign(next, { makeupStaff: makeup.staffId, makeupStart: makeup.start, makeupEnd: makeup.end });
  if (shoot)
    Object.assign(next, {
      shootStaff: shoot.staffId,
      shootRoom: shoot.roomId || '',
      shootStart: shoot.start,
      shootEnd: shoot.end,
    });
  return next;
}
