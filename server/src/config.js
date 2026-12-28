import path from 'node:path';

// The only place the server reads process.env. Values come from the environment (.env in
// development); there are no fallback values for anything secret.
export function readPort() {
  const port = Number(process.env.PORT);
  return Number.isInteger(port) && port > 0 ? port : 3001;
}

export function readDatabaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
  return url;
}

// No fallback: a server without a signing key must not start.
export function readJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set. Copy .env.example to .env and give it a long random value.');
  return secret;
}

// The one browser origin allowed to call the API; empty means none.
export function readCorsOrigin() {
  return process.env.CORS_ORIGIN || '';
}
// "Today" for the brief's story, e.g. 2026-10-23T14:00 (Vietnam time); empty means the real time.
export function readAppNow() {
  return process.env.APP_NOW || '';
}

// The payment gateway (VNPay sandbox), all from the environment. Returns null when any of the four
// values is missing; the payment routes then answer 503 payments_unavailable.
export function readVnpay() {
  const cfg = {
    tmnCode: process.env.VNP_TMN_CODE,
    hashSecret: process.env.VNP_HASH_SECRET,
    url: process.env.VNP_URL,
    returnUrl: process.env.VNP_RETURN_URL,
  };
  return Object.values(cfg).every(Boolean) ? cfg : null;
}

// Where uploaded preview photos are stored: UPLOAD_DIR, a folder outside src/ (default ./uploads).
export function readUploadDir() {
  return path.resolve(process.env.UPLOAD_DIR || './uploads');
}

// The mail server for the reminder e-mails. Null when SMTP_HOST is not set: nothing is sent, and
// the reminders stay `Chờ gửi`.
export function readSmtp() {
  if (!process.env.SMTP_HOST) return null;
  return {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 1025,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'GradStudio <no-reply@gradstudio.test>',
  };
}

// How often the in-server scheduler looks for reminders that are due, in milliseconds.
export function readReminderIntervalMs() {
  const s = Number(process.env.REMINDER_INTERVAL_SECONDS);
  return (Number.isInteger(s) && s > 0 ? s : 60) * 1000;
}
