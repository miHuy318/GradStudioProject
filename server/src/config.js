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