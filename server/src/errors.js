// The one error shape of docs/api/README.md: {"error": {"code", "message", "fields"?}}.
export class HttpError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export const unauthenticated = () => new HttpError(401, 'unauthenticated', 'Bạn cần đăng nhập.');
export const forbidden = (message = 'Bạn không có quyền thực hiện thao tác này.') =>
  new HttpError(403, 'forbidden', message);
export const notFound = (message = 'Không tìm thấy.') => new HttpError(404, 'not_found', message);
export const validationFailed = (fields) => new HttpError(400, 'validation_failed', 'Dữ liệu chưa hợp lệ.', fields);

// Express middleware order: this is the last one. Anything not an HttpError is a failure of ours
// and is answered with a plain 500; the details go to the server log only.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  let e = err;
  if (err?.type === 'entity.parse.failed') {
    e = validationFailed({ body: 'Nội dung gửi lên không phải JSON hợp lệ.' });
  } else if (err?.type === 'entity.too.large') {
    e = new HttpError(413, 'payload_too_large', 'Nội dung gửi lên quá lớn.');
  } else if (!(err instanceof HttpError)) {
    console.error(err);
    e = new HttpError(500, 'server_error', 'Máy chủ gặp lỗi. Hãy thử lại sau.');
  }
  const error = { code: e.code, message: e.message };
  if (e.fields) error.fields = e.fields;
  res.status(e.status).json({ error });
}

export function notFoundHandler(req, res, next) {
  next(notFound('Đường dẫn này không có trong API.'));
}
