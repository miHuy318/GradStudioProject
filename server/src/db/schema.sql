-- The whole schema. `npm run seed` runs this file, then inserts the starting data, so the same
-- command gives the same state on an empty and on a seeded database.
drop sequence if exists conversation_seq, message_seq, proposal_seq, booking_seq, job_seq, payment_seq, reminder_seq, photo_seq;
drop table if exists payments, reminders, jobs, bookings, messages, conversations, busy_blocks, settings,
  reviews, sample_photos, extras, packages, services, rooms, users cascade;

create table users (
  id text primary key,
  name text not null,
  role text not null check (role in ('customer', 'admin', 'staff', 'superadmin')),
  email text unique,
  password_hash text,              -- bcrypt; null for people who never sign in
  skill text check (skill in ('makeup', 'photographer')),
  created_at timestamptz not null
);

create table services (
  pos serial,                      -- the order the catalogue is shown in
  id text primary key,
  name text not null,
  description text not null,
  from_price integer not null,
  price_unit text not null,
  shoot_types jsonb not null
);

create table packages (
  pos serial,                      -- the order the catalogue is shown in
  id text primary key,
  service_id text not null references services (id),
  name text not null,
  description text not null,
  duration_hours integer not null,
  max_photos integer not null,
  price integer not null check (price >= 0),
  price_unit text not null,
  includes jsonb not null
);

create table extras (
  pos serial,                      -- the order the catalogue is shown in
  id text primary key,
  name text not null,
  description text not null,
  price integer not null check (price >= 0)
);

create table sample_photos (
  pos serial,                      -- the order the catalogue is shown in
  id text primary key,
  service_id text not null references services (id),
  title text not null,
  url text not null
);

create table reviews (
  pos serial,                      -- the order the catalogue is shown in
  id text primary key,
  service_id text not null references services (id),
  author text not null,
  rating integer not null check (rating between 1 and 5),
  text text not null,
  date text not null
);

create table rooms (
  pos serial,                      -- the order the catalogue is shown in
  id text primary key,
  name text not null
);

create table settings (
  key text primary key,
  value jsonb not null
);

-- A block of time when a person or a room is not free, outside any booking.
create table busy_blocks (
  id serial primary key,
  date text not null,
  staff_id text references users (id),
  room_id text references rooms (id),
  start_time text not null,
  end_time text not null,
  check ((staff_id is null) <> (room_id is null))
);

create table conversations (
  id text primary key,
  customer_id text not null references users (id),
  shoot_type text,                 -- null until the customer names one
  status text not null check (status in ('Chưa trả lời', 'Đang tư vấn', 'Đã chốt lịch', 'Hoàn thành')),
  booking_id text,
  updated_at timestamptz not null,
  proposals jsonb not null default '[]'
);

create table messages (
  id text primary key,
  conversation_id text not null references conversations (id),
  sender_id text not null references users (id),
  sender_name text not null,
  sender_role text not null,
  kind text not null,
  text text,
  payload jsonb,
  sent_at timestamptz not null
);

create table bookings (
  id text primary key,
  conversation_id text references conversations (id),
  customer_id text not null references users (id),
  package_id text not null references packages (id),
  shoot_type text not null,
  date text not null,
  slots jsonb not null,
  extra_ids jsonb not null default '[]',
  status text not null check (status in ('Chờ cọc 30%', 'Đã đặt lịch', 'Hoàn thành', 'Đã hủy')),
  price integer not null check (price >= 0),
  deposit_paid boolean not null default false,
  remaining_paid boolean not null default false,
  final_link text,
  selection jsonb not null default '[]',
  previews jsonb not null default '[]'
);

create table jobs (
  id text primary key,
  booking_id text not null references bookings (id),
  kind text not null,
  staff_id text not null references users (id),
  room_id text references rooms (id),
  date text not null,
  start_time text not null,
  end_time text not null,
  status text not null
);

create table reminders (
  id text primary key,
  booking_id text not null references bookings (id),
  customer_id text not null references users (id),
  label text not null,
  place text,                      -- where, for the e-mail; null for the seeded payment reminder
  send_at timestamptz not null,
  channels jsonb not null,
  email_status text not null
);

create table payments (
  id text primary key,
  booking_id text not null references bookings (id),
  kind text not null check (kind in ('deposit', 'remaining')),
  amount integer not null check (amount > 0),
  status text not null check (status in ('pending', 'succeeded', 'failed')),
  created_at timestamptz not null,
  decided_at timestamptz,
  txn_no text,
  response_code text
);

create index on messages (conversation_id, sent_at);
create index on bookings (customer_id);
create index on jobs (booking_id);
create index on payments (booking_id);
create index on jobs (staff_id, date);
-- The next ids: c-1006, m-7, pr-1, GS-1024, j-2004, p-3001, r-2, ph-7 (the numbers after the seeded ones).
create sequence conversation_seq start 1006;
create sequence message_seq start 7;
create sequence proposal_seq start 1;
create sequence booking_seq start 1024;
create sequence job_seq start 2004;
create sequence payment_seq start 3001;
create sequence reminder_seq start 2;
create sequence photo_seq start 7;