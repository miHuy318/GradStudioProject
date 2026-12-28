import pg from 'pg';
import { readDatabaseUrl } from '../config.js';

// One connection pool for the whole server. Every query goes through query(text, params):
// the text has placeholders ($1, $2) and request data travels only in params.
export function createPool() {
  return new pg.Pool({ connectionString: readDatabaseUrl(), max: 10 });
}
