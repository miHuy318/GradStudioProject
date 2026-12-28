// Dates and times of docs/api: dates YYYY-MM-DD, times HH:MM, timestamps with +07:00.
const p2 = (n) => String(n).padStart(2, '0');

export function toIso(value) {
  const x = new Date(new Date(value).getTime() + 7 * 3600 * 1000);
  return `${x.getUTCFullYear()}-${p2(x.getUTCMonth() + 1)}-${p2(x.getUTCDate())}T${p2(x.getUTCHours())}:${p2(x.getUTCMinutes())}:${p2(x.getUTCSeconds())}+07:00`;
}

export function isRealDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const x = new Date(Date.UTC(y, m - 1, d));
  return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d;
}

export const isTime = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const toMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
export const fromMinutes = (m) => `${p2(Math.floor(m / 60))}:${p2(m % 60)}`;

export function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  const x = new Date(Date.UTC(y, m - 1, d + n));
  return `${x.getUTCFullYear()}-${p2(x.getUTCMonth() + 1)}-${p2(x.getUTCDate())}`;
}

export const formatDate = (date) => date.split('-').reverse().join('/');

const WEEKDAYS = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy'];
export function weekday(date) {
  const [y, m, d] = date.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

// The server's "now". With APP_NOW (the brief's story is set in October 2026) the clock starts
// there when the server starts and runs forward; without it, it is the real time.
export function createClock(appNow) {
  const started = Date.now();
  if (!appNow) return () => new Date();
  const base = new Date(`${appNow}+07:00`);
  if (Number.isNaN(base.getTime())) throw new Error('APP_NOW is not a date like 2026-10-23T14:00.');
  return () => new Date(base.getTime() + (Date.now() - started));
}
