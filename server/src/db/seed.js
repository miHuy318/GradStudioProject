import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const readJson = (name) => JSON.parse(fs.readFileSync(here(`./data/${name}`), 'utf8'));

// Inserts rows: insert(client, 'table', ['col', ...], rows) where each row is an array of values.
async function insert(client, table, columns, rows) {
  // The names come from this file, never from a request; they are still checked before they go in a statement.
  if (![table, ...columns].every((n) => /^[a-z_]+$/.test(n)))
    throw new Error('seed: a table or column name is not plain');
  const marks = columns.map((_, i) => `$${i + 1}`).join(', ');
  const text = `insert into ${table} (${columns.join(', ')}) values (${marks})`;
  for (const row of rows) await client.query(text, row);
}

const json = (v) => JSON.stringify(v);

// Drops and recreates every table from schema.sql, then inserts the starting data.
// Running it twice gives the same state.
export async function seed(pool) {
  const users = readJson('users.json');
  const cat = readJson('catalogue.json');
  const s = readJson('seed.json');
  const hashes = new Map();
  for (const u of users) if (u.password) hashes.set(u.id, await bcrypt.hash(u.password, 10));

  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query(fs.readFileSync(here('./schema.sql'), 'utf8'));

    await insert(
      client,
      'users',
      ['id', 'name', 'role', 'email', 'password_hash', 'skill', 'created_at'],
      users.map((u) => [u.id, u.name, u.role, u.email ?? null, hashes.get(u.id) ?? null, u.skill ?? null, u.createdAt]),
    );
    await insert(
      client,
      'services',
      ['id', 'name', 'description', 'from_price', 'price_unit', 'shoot_types'],
      cat.services.map((x) => [x.id, x.name, x.description, x.fromPrice, x.priceUnit, json(x.shootTypes)]),
    );
    await insert(
      client,
      'packages',
      ['id', 'service_id', 'name', 'description', 'duration_hours', 'max_photos', 'price', 'price_unit', 'includes'],
      cat.packages.map((x) => [
        x.id,
        x.serviceId,
        x.name,
        x.description,
        x.durationHours,
        x.maxPhotos,
        x.price,
        x.priceUnit,
        json(x.includes),
      ]),
    );
    await insert(
      client,
      'extras',
      ['id', 'name', 'description', 'price'],
      cat.extras.map((x) => [x.id, x.name, x.description, x.price]),
    );
    await insert(
      client,
      'sample_photos',
      ['id', 'service_id', 'title', 'url'],
      cat.photos.map((x) => [x.id, x.serviceId, x.title, x.url]),
    );
    await insert(
      client,
      'reviews',
      ['id', 'service_id', 'author', 'rating', 'text', 'date'],
      cat.reviews.map((x) => [x.id, x.serviceId, x.author, x.rating, x.text, x.date]),
    );
    await insert(
      client,
      'rooms',
      ['id', 'name'],
      cat.rooms.map((x) => [x.id, x.name]),
    );

    await insert(
      client,
      'settings',
      ['key', 'value'],
      Object.entries(s.settings).map(([k, v]) => [k, json(v)]),
    );
    await insert(
      client,
      'busy_blocks',
      ['date', 'staff_id', 'room_id', 'start_time', 'end_time'],
      s.busy.map((x) => [x.date, x.staffId ?? null, x.roomId ?? null, x.start, x.end]),
    );

    await insert(
      client,
      'conversations',
      ['id', 'customer_id', 'shoot_type', 'status', 'booking_id', 'updated_at', 'proposals'],
      s.conversations.map((c) => [
        c.id,
        c.customerId,
        c.shootType,
        c.status,
        c.bookingId,
        c.updatedAt,
        json(c.proposals),
      ]),
    );
    await insert(
      client,
      'messages',
      ['id', 'conversation_id', 'sender_id', 'sender_name', 'sender_role', 'kind', 'text', 'payload', 'sent_at'],
      s.conversations.flatMap((c) =>
        c.messages.map((m) => [
          m.id,
          c.id,
          m.sender.id,
          m.sender.name,
          m.sender.role,
          m.kind,
          m.text,
          m.payload === null ? null : json(m.payload),
          m.sentAt,
        ]),
      ),
    );

    await insert(
      client,
      'bookings',
      [
        'id',
        'conversation_id',
        'customer_id',
        'package_id',
        'shoot_type',
        'date',
        'slots',
        'extra_ids',
        'status',
        'price',
        'deposit_paid',
        'remaining_paid',
        'final_link',
        'selection',
        'previews',
      ],
      s.bookings.map((b) => [
        b.id,
        b.conversationId,
        b.customerId,
        b.packageId,
        b.shootType,
        b.date,
        json(b.slots),
        json(b.extraIds),
        b.status,
        b.price,
        b.depositPaid,
        b.remainingPaid,
        b.finalLink,
        json(b.selection),
        json(b.previews),
      ]),
    );
    await insert(
      client,
      'jobs',
      ['id', 'booking_id', 'kind', 'staff_id', 'room_id', 'date', 'start_time', 'end_time', 'status'],
      s.jobs.map((j) => [j.id, j.bookingId, j.kind, j.staffId, j.roomId, j.date, j.start, j.end, j.status]),
    );
    await insert(
      client,
      'reminders',
      ['id', 'booking_id', 'customer_id', 'label', 'send_at', 'channels', 'email_status'],
      s.reminders.map((r) => [r.id, r.bookingId, r.customerId, r.label, r.sendAt, json(r.channels), r.emailStatus]),
    );

    await client.query('commit');
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}

// `npm run seed`
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { createPool } = await import('./pool.js');
  const pool = createPool();
  try {
    await seed(pool);
    console.log('Database seeded.');
  } finally {
    await pool.end();
  }
}
