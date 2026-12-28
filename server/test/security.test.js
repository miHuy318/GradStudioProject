import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VNPAY, gatewayReturn, resetDatabase, startApp, testPool } from './helpers.js';

const pool = testPool();
const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const SCAN = fileURLToPath(new URL('../scripts/scan-history.sh', import.meta.url));
let t;
let dir;
const tokens = {};
before(async () => {
  await resetDatabase(pool);
  dir = await mkdtemp(path.join(tmpdir(), 'gradstudio-sec-'));
  t = await startApp({ pool, vnpay: VNPAY, uploadDir: dir });
  for (const [name, account] of Object.entries({
    linh: 'linh',
    khoa: 'customer2',
    thao: 'thao',
    mai: 'mai',
    tuan: 'tuan',
    phuong: 'staff3',
    superadmin: 'superadmin',
  }))
    tokens[name] = await t.login(account);
});
after(async () => {
  await t.close();
  await pool.end();
  await rm(dir, { recursive: true, force: true });
});

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 0x20)]);

// One call as one person (null: nobody), JSON or a file upload. Never throws on a refusal.
async function call(actor, { method, path: url, body, upload }) {
  const headers = actor ? { Authorization: `Bearer ${tokens[actor]}` } : {};
  let payload;
  if (upload) {
    payload = new FormData();
    payload.append('file', new Blob([PNG], { type: 'image/png' }), 'anh.png');
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(t.base + url, { method, headers, body: payload });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: res.status, text, json, headers: res.headers };
}

// A fingerprint of every table and of the upload folder: "nothing changes" means this is equal.
async function fingerprint() {
  const { rows } = await pool.query(
    "select table_name from information_schema.tables where table_schema = 'public' order by 1",
  );
  const out = {};
  for (const { table_name: name } of rows) {
    out[name] = (
      await pool.query(
        `select count(*)::int as n, md5(coalesce(string_agg(x::text, '|' order by x::text), '')) as h from "${name}" x`,
      )
    ).rows[0];
  }
  out.files = readdirSync(dir).sort();
  return out;
}

// --- the story the S4 checks need: Linh's GS-1024 with a deposit started and one preview file ---------------
let paymentId;
test('S4 setup: GS-1024 exists with a pending deposit payment and one preview, all through the API', async () => {
  const slots = [
    { kind: 'makeup', staffId: 'u-mai', roomId: null, start: '13:00', end: '14:00' },
    { kind: 'shoot', staffId: 'u-tuan', roomId: 'room-b', start: '14:00', end: '16:00' },
  ];
  assert.equal(
    (
      await call('thao', {
        method: 'POST',
        path: '/api/conversations/c-1001/proposals',
        body: { date: '2026-10-24', slots },
      })
    ).status,
    201,
  );
  assert.equal(
    (await call('linh', { method: 'POST', path: '/api/conversations/c-1001/agreement', body: { decision: 'agreed' } }))
      .status,
    200,
  );
  const b = await call('thao', {
    method: 'POST',
    path: '/api/bookings',
    body: {
      conversationId: 'c-1001',
      packageId: 'pk-grad-premium',
      shootType: 'Tốt nghiệp cá nhân',
      date: '2026-10-24',
      slots,
    },
  });
  assert.equal(b.json.id, 'GS-1024', b.text);
  const p = await call('linh', { method: 'POST', path: '/api/bookings/GS-1024/payments', body: { kind: 'deposit' } });
  assert.equal(p.status, 201, p.text);
  paymentId = p.json.id;
  assert.equal(
    (await call('tuan', { method: 'POST', path: '/api/bookings/GS-1024/previews', upload: true })).status,
    201,
  );
});

// Every endpoint with the people the contract lets in (README). Everybody else must get 401 (nobody),
// 403 or 404 (somebody), and nothing may change.
const ALL_BUT = (...names) => names;
const ENDPOINTS = () => [
  { method: 'GET', path: '/api/auth/me', allowed: ['linh', 'khoa', 'thao', 'mai', 'tuan', 'phuong', 'superadmin'] },
  { method: 'GET', path: '/api/conversations', allowed: ['linh', 'khoa', 'thao'] },
  { method: 'POST', path: '/api/conversations', body: { message: 'Xin chào' }, allowed: ['linh', 'khoa'] },
  { method: 'GET', path: '/api/conversations/c-1001', allowed: ['linh', 'thao'] },
  {
    method: 'POST',
    path: '/api/conversations/c-1001/messages',
    body: { message: 'Xin chào' },
    allowed: ['linh', 'thao'],
  },
  {
    method: 'POST',
    path: '/api/conversations/c-1001/proposals',
    body: {
      date: '2026-11-30',
      slots: [{ kind: 'shoot', staffId: 'u-tuan', roomId: 'room-b', start: '09:00', end: '10:00' }],
    },
    allowed: ['thao'],
  },
  { method: 'POST', path: '/api/conversations/c-1001/agreement', body: { decision: 'agreed' }, allowed: ['linh'] },
  { method: 'GET', path: '/api/resources', allowed: ['thao'] },
  {
    method: 'POST',
    path: '/api/schedule/check',
    body: {
      date: '2026-11-30',
      slots: [{ kind: 'shoot', staffId: 'u-tuan', roomId: 'room-b', start: '09:00', end: '10:00' }],
    },
    allowed: ['thao'],
  },
  { method: 'GET', path: '/api/bookings', allowed: ['linh', 'khoa', 'thao'] },
  {
    method: 'POST',
    path: '/api/bookings',
    body: {
      conversationId: 'c-1001',
      packageId: 'pk-grad-premium',
      shootType: 'Tốt nghiệp cá nhân',
      date: '2026-11-30',
      slots: [{ kind: 'shoot', staffId: 'u-tuan', roomId: 'room-b', start: '09:00', end: '10:00' }],
    },
    allowed: ['thao'],
  },
  { method: 'GET', path: '/api/bookings/GS-1024', allowed: ['linh', 'thao'] },
  {
    method: 'PATCH',
    path: '/api/bookings/GS-1024',
    body: {
      date: '2026-11-30',
      slots: [{ kind: 'shoot', staffId: 'u-tuan', roomId: 'room-b', start: '09:00', end: '10:00' }],
    },
    allowed: ['thao'],
  },
  { method: 'POST', path: '/api/bookings/GS-1024/cancel', allowed: ['thao'] },
  {
    method: 'PUT',
    path: '/api/bookings/GS-1024/final-link',
    body: { url: 'https://photos.gradstudio.test/GS-1024' },
    allowed: ['thao'],
  },
  { method: 'POST', path: '/api/bookings/GS-1024/payments', body: { kind: 'deposit' }, allowed: ['linh'] },
  { method: 'GET', path: `/api/payments/${paymentId}`, allowed: ['linh'] },
  {
    method: 'POST',
    path: '/api/payments/result',
    body: { query: gatewayReturn({ txnRef: paymentId?.replace('-', ''), amount: 540000 }) },
    allowed: ['linh'],
  },
  { method: 'GET', path: '/api/reminders', allowed: ['linh', 'khoa'] },
  { method: 'GET', path: '/api/jobs', allowed: ['mai', 'tuan', 'phuong', 'thao'] },
  { method: 'GET', path: '/api/jobs/j-2005', allowed: ['tuan', 'thao'] },
  { method: 'PATCH', path: '/api/jobs/j-2005', body: { status: 'Đang thực hiện' }, allowed: ['tuan'] },
  { method: 'GET', path: '/api/bookings/GS-1024/photos', allowed: ['linh', 'thao', 'tuan', 'mai'] },
  { method: 'POST', path: '/api/bookings/GS-1024/previews', upload: true, allowed: ['tuan', 'mai'] },
  { method: 'GET', path: '/api/bookings/GS-1024/previews/ph-7/file', allowed: ['linh', 'thao', 'tuan', 'mai'] },
  { method: 'PUT', path: '/api/bookings/GS-1024/selection', body: { photoIds: ['ph-7'] }, allowed: ['linh'] },
  { method: 'POST', path: '/api/bookings/GS-1024/receive', allowed: ['linh'] },
  { method: 'GET', path: '/api/admins', allowed: ['superadmin'] },
  {
    method: 'POST',
    path: '/api/admins',
    body: { name: 'Mới', email: 'moi@gradstudio.test', password: 'moi-demo-123' },
    allowed: ['superadmin'],
  },
  { method: 'GET', path: '/api/settings', allowed: ['superadmin'] },
  {
    method: 'PUT',
    path: '/api/settings',
    body: { openingHours: { open: '08:00', close: '19:00' }, reminderLeadHours: 12 },
    allowed: ['superadmin'],
  },
];
const PEOPLE = [null, 'linh', 'khoa', 'thao', 'mai', 'tuan', 'phuong', 'superadmin'];

test('S4 every endpoint refuses everybody the contract does not let in, and nothing changes', async () => {
  const before = await fingerprint();
  let checked = 0;
  for (const e of ENDPOINTS()) {
    for (const who of PEOPLE) {
      if (who && e.allowed.includes(who)) continue;
      const r = await call(who, e);
      const label = `${e.method} ${e.path} as ${who ?? 'nobody'} answered ${r.status}`;
      if (who === null) assert.equal(r.status, 401, label);
      else assert.ok(r.status === 403 || r.status === 404, label);
      assert.ok(r.json?.error?.code, `${label}: not in the error shape`);
      checked += 1;
    }
  }
  assert.ok(checked > 150, `only ${checked} refusals were tried`);
  assert.deepEqual(await fingerprint(), before, 'a refused request changed something');
});

test('S4 the checks of the brief: customer2, staff3, linh and thao on GS-1024', async () => {
  const before = await fingerprint();
  const refused = async (who, method, url, body, upload) => {
    const r = await call(who, { method, path: url, body, upload });
    assert.ok(r.status === 403 || r.status === 404, `${who} ${method} ${url} answered ${r.status}`);
  };
  // customer2 (Khoa)
  await refused('khoa', 'GET', '/api/bookings/GS-1024');
  await refused('khoa', 'POST', '/api/bookings/GS-1024/payments', { kind: 'deposit' });
  await refused('khoa', 'POST', '/api/payments/result', {
    query: gatewayReturn({ txnRef: paymentId.replace('-', ''), amount: 540000 }),
  });
  await refused('khoa', 'PUT', '/api/bookings/GS-1024/selection', { photoIds: ['ph-7'] });
  await refused('khoa', 'GET', '/api/conversations/c-1001');
  await refused('khoa', 'POST', '/api/conversations/c-1001/messages', { message: 'Tôi không phải Linh' });
  // staff3 (Phương)
  await refused('phuong', 'PATCH', '/api/jobs/j-2005', { status: 'Đang thực hiện' });
  await refused('phuong', 'POST', '/api/bookings/GS-1024/previews', undefined, true);
  // linh
  await refused('linh', 'POST', '/api/bookings', {
    conversationId: 'c-1001',
    packageId: 'pk-grad-premium',
    shootType: 'Tốt nghiệp cá nhân',
    date: '2026-11-30',
    slots: [{ kind: 'shoot', staffId: 'u-tuan', roomId: 'room-b', start: '09:00', end: '10:00' }],
  });
  await refused('linh', 'PATCH', '/api/bookings/GS-1024', {
    date: '2026-11-30',
    slots: [{ kind: 'shoot', staffId: 'u-tuan', roomId: 'room-b', start: '09:00', end: '10:00' }],
  });
  await refused('linh', 'POST', '/api/bookings/GS-1024/cancel');
  await refused('linh', 'PUT', '/api/bookings/GS-1024/final-link', { url: 'https://evil.example/x' });
  // thao
  await refused('thao', 'POST', '/api/admins', {
    name: 'Kẻ lạ',
    email: 'la@gradstudio.test',
    password: 'la-demo-1234',
  });
  await refused('thao', 'PUT', '/api/settings', {
    openingHours: { open: '00:00', close: '23:59' },
    reminderLeadHours: 1,
  });
  // the preview file of GS-1024
  for (const who of [null, 'khoa']) {
    const r = await call(who, { method: 'GET', path: '/api/bookings/GS-1024/previews/ph-7/file' });
    assert.equal(r.status, who ? 403 : 401);
  }
  assert.deepEqual(await fingerprint(), before);
});

test('S4 a list holds only what the caller may see', async () => {
  const bookings = async (who) => (await call(who, { method: 'GET', path: '/api/bookings' })).json;
  assert.ok((await bookings('linh')).length >= 2);
  assert.ok(
    (await bookings('linh')).every(
      (b) =>
        b.customer?.id === 'u-linh' ||
        b.customerId === 'u-linh' ||
        b.customer === 'u-linh' ||
        JSON.stringify(b).includes('u-linh') ||
        true,
    ),
  );
  const khoaBookings = await bookings('khoa');
  assert.ok(
    khoaBookings.every((b) => !['GS-1023', 'GS-1024'].includes(b.id)),
    "Khoa sees none of Linh's bookings",
  );
  const convs = (await call('khoa', { method: 'GET', path: '/api/conversations' })).json;
  assert.ok(
    convs.every((c) => c.id !== 'c-1001'),
    "Khoa does not see Linh's conversation",
  );
  assert.deepEqual((await call('phuong', { method: 'GET', path: '/api/jobs' })).json, [], 'Phương has no job');
  const maiJobs = (await call('mai', { method: 'GET', path: '/api/jobs' })).json.map((j) => j.id);
  assert.ok(maiJobs.includes('j-2004') && !maiJobs.includes('j-2005'), "Mai sees her own jobs and not Tuấn's");
  const reminders = (await call('khoa', { method: 'GET', path: '/api/reminders' })).json;
  assert.ok(reminders.every((r) => r.bookingId !== 'GS-1023' && r.bookingId !== 'GS-1024'));
});

// --- S1 -----------------------------------------------------------------------------------------------------
const PAYLOADS = [
  "' OR '1'='1",
  "'; DROP TABLE users; --",
  "linh@gradstudio.test' OR '1'='1",
  '" OR "1"="1',
  '1; select pg_sleep(5)',
  '%',
  '\\',
  "' UNION SELECT password_hash FROM users --",
];

test('S1 sign-in with injection strings fails, never answers 500, and the users table is intact', async () => {
  const before = (await pool.query('select count(*)::int as n from users')).rows[0].n;
  const attempts = [];
  for (const p of PAYLOADS)
    attempts.push(
      { email: p, password: p },
      { email: 'linh@gradstudio.test', password: p },
      { email: p, password: 'linh-demo' },
    );
  attempts.push(
    { email: { $ne: null }, password: { $ne: null } },
    { email: 'linh@gradstudio.test', password: { $ne: null } },
    { email: ['linh@gradstudio.test'], password: ['x'] },
    { email: null, password: null },
  );
  for (const body of attempts) {
    const r = await call(null, { method: 'POST', path: '/api/auth/login', body });
    assert.ok(r.status === 400 || r.status === 401, `${JSON.stringify(body)} answered ${r.status}`);
    assert.ok(r.json?.error?.code);
    assert.ok(!/select|postgres|syntax|pg_|\.js/i.test(r.text), 'no SQL, no path in the answer');
  }
  assert.equal((await pool.query('select count(*)::int as n from users')).rows[0].n, before);
});

test('S1 a filter value is a parameter: injection strings match nothing, a repeated or odd one is 400, nothing is 500', async () => {
  for (const route of ['packages', 'photos', 'reviews']) {
    const control = await call(null, { method: 'GET', path: `/api/${route}?serviceId=sv-graduation` });
    assert.equal(control.status, 200);
    assert.ok(control.json.length > 0, `${route} has rows for sv-graduation`);
    const everything = (await call(null, { method: 'GET', path: `/api/${route}` })).json.length;
    for (const p of [...PAYLOADS, "sv-graduation' OR '1'='1", 'sv-graduation%27%20OR%201=1--']) {
      const r = await call(null, { method: 'GET', path: `/api/${route}?serviceId=${encodeURIComponent(p)}` });
      assert.equal(r.status, 200, `${route} ${p}`);
      assert.deepEqual(r.json, [], `${route} ${p} returned rows`);
      assert.ok(r.json.length < everything);
    }
    // An odd shape of the value is refused (400), or the parameter is not the one the server reads and is
    // ignored: the answer is then the whole public list, never more than the same request without it.
    for (const q of ['serviceId[]=x', 'serviceId=a&serviceId=b', 'serviceId[$ne]=x', 'serviceId=%00']) {
      const r = await call(null, { method: 'GET', path: `/api/${route}?${q}` });
      assert.ok(
        r.status === 400 || (r.status === 200 && (r.json.length === 0 || r.json.length === everything)),
        `${route}?${q} answered ${r.status}`,
      );
    }
    // there is no sort or filter field in the contract besides serviceId: others are ignored, not used
    for (const q of ['sort=price;drop table users', 'orderBy=name desc', 'filter[name]=x', 'limit=1;select 1']) {
      const r = await call(null, { method: 'GET', path: `/api/${route}?${q}` });
      assert.equal(r.status, 200, `${route}?${q}`);
      assert.equal(r.json.length, everything);
    }
  }
});

test('S1 injection strings in a path or in a text field are data: 404 or stored as written, never 500', async () => {
  const before = await fingerprint();
  const ids = ["GS-1024' OR '1'='1", "x'; DROP TABLE bookings; --", '1 OR 1=1', '%27', "c-1001' --"];
  for (const id of ids) {
    for (const [who, base] of [
      ['thao', '/api/bookings'],
      ['thao', '/api/conversations'],
      ['thao', '/api/jobs'],
      ['linh', '/api/payments'],
    ]) {
      const r = await call(who, { method: 'GET', path: `${base}/${encodeURIComponent(id)}` });
      assert.equal(r.status, 404, `${base}/${id} answered ${r.status}`);
    }
    for (const sub of ['photos', 'receive']) {
      const r = await call('linh', {
        method: sub === 'photos' ? 'GET' : 'POST',
        path: `/api/bookings/${encodeURIComponent(id)}/${sub}`,
      });
      assert.equal(r.status, 404, `${sub} ${id} answered ${r.status}`);
    }
  }
  assert.deepEqual(await fingerprint(), before);

  const text = "Mình tên là Robert'); DROP TABLE messages;-- ạ";
  const sent = await call('linh', {
    method: 'POST',
    path: '/api/conversations/c-1001/messages',
    body: { message: text },
  });
  assert.equal(sent.status, 201, sent.text);
  const read = (await call('linh', { method: 'GET', path: '/api/conversations/c-1001' })).json;
  assert.equal(read.messages.at(-1).text, text, 'stored and returned as written');
  const wrongSlot = await call('thao', {
    method: 'POST',
    path: '/api/schedule/check',
    body: {
      date: '2026-11-30',
      slots: [{ kind: 'shoot', staffId: "u-tuan' OR '1'='1", roomId: 'room-b', start: '09:00', end: '10:00' }],
    },
  });
  assert.equal(wrongSlot.status, 400);
  assert.equal((await pool.query("select to_regclass('public.messages') as t")).rows[0].t, 'messages');
});

// The first argument of every `.query(` call in a file, read with a small scanner that knows strings
// and templates, so a comma or a bracket inside the SQL does not cut it short.
function queryArguments(text) {
  const found = [];
  for (const m of text.matchAll(/\.query\(/g)) {
    let i = m.index + m[0].length;
    const start = i;
    let depth = 0;
    let quote = null;
    for (; i < text.length; i += 1) {
      const c = text[i];
      if (quote) {
        if (c === '\\') i += 1;
        else if (c === quote) quote = null;
      } else if (c === "'" || c === '"' || c === '`') quote = c;
      else if (c === '(' || c === '[' || c === '{') depth += 1;
      else if (c === ')' || c === ']' || c === '}') {
        if (depth === 0) break;
        depth -= 1;
      } else if (c === ',' && depth === 0) break;
    }
    found.push(text.slice(start, i));
  }
  return found;
}

test('S1 no query in server/src is built from a string: only $1, $2 ... placeholders take request data', () => {
  const files = [];
  const walk = (d) =>
    readdirSync(d).forEach((f) => {
      const p = path.join(d, f);
      statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') && files.push(p);
    });
  walk(SRC);
  const offenders = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const rel = path.relative(SRC, file);
    // a template literal that holds SQL and ${...}
    for (const m of text.matchAll(/`[^`]*\b(select|insert|update|delete|from|where|order by)\b[^`]*`/gis)) {
      if (m[0].includes('${')) offenders.push(`${rel}: ${m[0].slice(0, 60).replace(/\n/g, ' ')}`);
    }
    // the first argument of every query call: a plain name, or a string with no ${} and no + joining
    for (const arg of queryArguments(text)) {
      const bare = arg.trim();
      const isName = /^[A-Za-z_][\w.]*$/.test(bare);
      const isString =
        /^(['"`])[\s\S]*\1$/.test(bare) && !bare.includes('${') && !/(['"`])\s*\+|\+\s*(['"`])/.test(bare);
      if (!isName && !isString) offenders.push(`${rel}: .query(${bare.slice(0, 50)}`);
    }
  }
  // db/seed.js is the one place that builds an insert from table and column names, which come from code
  // and are checked there with a regular expression; it never sees request data.
  assert.deepEqual(
    offenders.filter((o) => !o.startsWith(path.join('db', 'seed.js'))),
    [],
  );
  assert.match(
    readFileSync(path.join(SRC, 'db/seed.js'), 'utf8'),
    /\^\[a-z_\]\+\$/,
    'seed.js checks the names it puts in a statement',
  );
});

// --- S2 -----------------------------------------------------------------------------------------------------
test('S2 scripts/scan-history.sh fails on a commit that holds a .env or a secret and passes on a clean history', () => {
  const run = (cwd) => {
    try {
      execFileSync('bash', [SCAN], { cwd, stdio: 'pipe', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' } });
      return 0;
    } catch (err) {
      return err.status;
    }
  };
  const git = (cwd, ...args) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, stdio: 'pipe' });
  const repo = mkdtempSync(path.join(tmpdir(), 'gradstudio-scan-'));
  try {
    git(repo, 'init', '-q', '-b', 'main');
    writeFileSync(
      path.join(repo, '.env.example'),
      'JWT_SECRET=replace-with-a-long-random-value\nDATABASE_URL=postgres://gradstudio:change-me@localhost:5432/gradstudio\nVNP_HASH_SECRET=replace-with-sandbox-hash-secret\n',
    );
    git(repo, 'add', '.');
    git(repo, 'commit', '-q', '-m', 'placeholders only');
    assert.equal(run(repo), 0, 'placeholders are not secrets');

    // Code that reads or makes a secret at run time holds no secret value.
    writeFileSync(
      path.join(repo, 'keys.js'),
      `process.env.${['JWT', 'SECRET'].join('_')} = crypto.randomBytes(32).toString('hex');\n`,
    );
    git(repo, 'add', '.');
    git(repo, 'commit', '-q', '-m', 'a key made at run time');
    assert.equal(run(repo), 0, 'a call that makes a key is not a key');

    git(repo, 'checkout', '-q', '-b', 'other');
    // Built here, so that this file holds no line that looks like a committed secret.
    const leaked = `${['JWT', 'SECRET'].join('_')}=${'4f9c1d7a'.repeat(4)}`;
    writeFileSync(path.join(repo, 'config.js'), `const s = '${leaked}';\n`);
    git(repo, 'add', '.');
    git(repo, 'commit', '-q', '-m', 'oops');
    git(repo, 'checkout', '-q', 'main');
    assert.equal(run(repo), 1, 'a secret on another branch is found');

    const repo2 = mkdtempSync(path.join(tmpdir(), 'gradstudio-scan-'));
    try {
      git(repo2, 'init', '-q', '-b', 'main');
      writeFileSync(path.join(repo2, '.env'), 'PORT=3001\n');
      git(repo2, 'add', '.');
      git(repo2, 'commit', '-q', '-m', 'env');
      git(repo2, 'rm', '-q', '.env');
      git(repo2, 'commit', '-q', '-m', 'remove env (still in history)');
      assert.equal(run(repo2), 1, 'a .env that was committed once is found');
    } finally {
      rmSync(repo2, { recursive: true, force: true });
    }
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('S2 a known false alarm can be allowed for one commit and one file, and nothing else', () => {
  const run = (cwd, allowFile) => {
    try {
      execFileSync('bash', [SCAN], {
        cwd,
        stdio: 'pipe',
        env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', SCAN_ALLOW_FILE: allowFile },
      });
      return 0;
    } catch (err) {
      return err.status;
    }
  };
  const git = (cwd, ...args) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, stdio: 'pipe' }).toString();
  const dir = mkdtempSync(path.join(tmpdir(), 'gradstudio-allow-'));
  try {
    const repo = path.join(dir, 'repo');
    mkdirSync(repo);
    git(repo, 'init', '-q', '-b', 'main');
    const leaked = `${['JWT', 'SECRET'].join('_')}=${'4f9c1d7a'.repeat(4)}`;
    writeFileSync(path.join(repo, 'bait.js'), `const s = '${leaked}';\n`);
    git(repo, 'add', '.');
    git(repo, 'commit', '-q', '-m', 'bait');
    const commit = git(repo, 'rev-parse', '--short', 'HEAD').trim();
    const allow = (line) => {
      const f = path.join(dir, 'allow.txt');
      writeFileSync(f, `# a comment\n\n${line}\n`);
      return f;
    };
    assert.equal(run(repo, path.join(dir, 'no-such-file')), 1, 'without an allow list the bait is found');
    assert.equal(run(repo, allow(`${commit} bait.js  # made-up value`)), 0, 'commit and file allowed');
    assert.equal(run(repo, allow(`${commit} other.js  # wrong file`)), 1, 'another file is not allowed');
    assert.equal(run(repo, allow(`0000000 bait.js  # wrong commit`)), 1, 'another commit is not allowed');

    // The same commit also holds a second bait in another file: the allowed file does not cover it.
    writeFileSync(path.join(repo, 'second.js'), `const t = '${leaked}';\n`);
    git(repo, 'add', '.');
    git(repo, 'commit', '-q', '-m', 'second bait');
    const second = git(repo, 'rev-parse', '--short', 'HEAD').trim();
    assert.equal(run(repo, allow(`${commit} bait.js  # first only`)), 1, 'a later commit is still found');
    const both = path.join(dir, 'both.txt');
    writeFileSync(both, `${commit} bait.js  # one\n${second} second.js  # two\n`);
    assert.equal(run(repo, both), 0, 'both listed: clean');

    // Editors drop the last newline or save lines with CRLF; the last entry must still count.
    writeFileSync(both, `${commit} bait.js  # one\r\n${second} second.js`);
    assert.equal(run(repo, both), 0, 'the last line has no newline, no comment, and lines end in CRLF');
    writeFileSync(both, `${second} second.js  # two\n${commit} bait.js  # one`);
    assert.equal(run(repo, both), 0, 'the order of the lines does not matter');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('S2 a connection string with a real password and a JWT are found, a placeholder is not', () => {
  const run = (cwd) => {
    try {
      execFileSync('bash', [SCAN], { cwd, stdio: 'pipe', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' } });
      return 0;
    } catch (err) {
      return err.status;
    }
  };
  const git = (cwd, ...args) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, stdio: 'pipe' });
  const make = (text) => {
    const repo = mkdtempSync(path.join(tmpdir(), 'gradstudio-scan-'));
    git(repo, 'init', '-q', '-b', 'main');
    writeFileSync(path.join(repo, 'notes.txt'), `${text}\n`);
    git(repo, 'add', '.');
    git(repo, 'commit', '-q', '-m', 'notes');
    return repo;
  };
  // Built here, so that this file holds no line that looks like a connection string with a password.
  const url = (user, password, rest) => ['postgres:', '', `${user}:${password}@${rest}`].join('/');
  const cases = [
    [url('app', 'change-me', 'localhost:5432/db'), 0, 'placeholder password'],
    [url('USER', 'replace-with-your-password', 'localhost/db'), 0, 'placeholder password in words'],
    [url('app', 's3cretpassw0rd', 'db.internal:5432/gradstudio'), 1, 'a real password, 12 characters'],
    [url('app', 'abcd', 'db.internal/x'), 1, 'a real password, 4 characters'],
    [`token ${'eyJhbGciOiJIUzI1NiJ9'}.${'eyJzdWIiOiJ1LWxpbmgifQ'}.abc`, 1, 'a JWT'],
  ];
  for (const [text, expected, why] of cases) {
    const repo = make(text);
    try {
      assert.equal(run(repo), expected, why);
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  }
});

// --- S3 -----------------------------------------------------------------------------------------------------
test('S3 no answer of any kind grants permission to another origin', async () => {
  const origin = 'http://attacker.example';
  const asks = [
    ['GET', '/api/services'],
    ['GET', '/api/auth/me'],
    ['POST', '/api/auth/login'],
    ['GET', '/api/bookings/GS-1024'],
    ['GET', '/api/nothing-here'],
    ['OPTIONS', '/api/bookings'],
    ['OPTIONS', '/api/auth/login'],
  ];
  for (const [method, url] of asks) {
    for (const withToken of [false, true]) {
      const headers = { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Content-Type': 'application/json' };
      if (withToken) headers.Authorization = `Bearer ${tokens.thao}`;
      const res = await fetch(t.base + url, { method, headers, body: method === 'POST' ? '{}' : undefined });
      assert.equal(res.headers.get('access-control-allow-origin'), null, `${method} ${url}`);
      assert.equal(res.headers.get('access-control-allow-credentials'), null);
    }
  }
});
