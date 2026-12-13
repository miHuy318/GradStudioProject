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