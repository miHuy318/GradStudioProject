import { validationFailed } from './errors.js';

const UNKNOWN = 'Trường này không được dùng.';

// checkBody(body, { field: (value) => message | null, ... })
// Every field in the spec is checked (a missing one arrives as undefined); a field that is not in
// the spec is refused. Returns the body when everything is fine, throws 400 with one message per
// wrong field otherwise.
export function checkBody(body, spec) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw validationFailed({ body: 'Nội dung gửi lên phải là một đối tượng JSON.' });
  }
  const fields = {};
  for (const key of Object.keys(body)) if (!Object.hasOwn(spec, key)) fields[key] = UNKNOWN;
  for (const [key, check] of Object.entries(spec)) {
    const message = check(body[key]);
    if (message) fields[key] = message;
  }
  if (Object.keys(fields).length > 0) throw validationFailed(fields);
  return body;
}

// A required string with limits; `pattern` is optional.
export function text({ required, max, label, pattern, patternMessage }) {
  return (v) => {
    if (v === undefined || v === null || v === '') return `Nhập ${label}.`;
    if (typeof v !== 'string') return `${label[0].toUpperCase()}${label.slice(1)} phải là chuỗi ký tự.`;
    if (v.trim() === '') return `Nhập ${label}.`;
    if (v.length > max) return `${label[0].toUpperCase()}${label.slice(1)} tối đa ${max} ký tự.`;
    if (pattern && !pattern.test(v)) return patternMessage;
    return null;
  };
}