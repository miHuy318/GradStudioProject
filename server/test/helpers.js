import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import pg from 'pg';

// A key that only the tests use. The app under test reads JWT_SECRET from the environment like
// the real server does; if the machine has none, the tests make one up for this run.
if (!process.env.JWT_SECRET) process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
export const SECRET = process.env.JWT_SECRET;

// The demo accounts of BACKEND.md section 3.
export const ACCOUNTS = {
  linh: { email: 'linh@gradstudio.test', password: 'linh-demo', id: 'u-linh', role: 'customer' },
  customer2: { email: 'khoa@gradstudio.test', password: 'khoa-demo', id: 'u-khoa', role: 'customer' },
  thao: { email: 'thao@gradstudio.test', password: 'thao-demo', id: 'u-thao', role: 'admin' },
  mai: { email: 'mai@gradstudio.test', password: 'mai-demo', id: 'u-mai', role: 'staff' },
  tuan: { email: 'tuan@gradstudio.test', password: 'tuan-demo', id: 'u-tuan', role: 'staff' },
  staff3: { email: 'phuong@gradstudio.test', password: 'phuong-demo', id: 'u-phuong', role: 'staff' },
  superadmin: {
    email: 'superadmin@gradstudio.test',
    password: 'superadmin-demo',
    id: 'u-superadmin',
    role: 'superadmin',
  },
};

export function testPool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set: the tests need an empty database to use.');
  return new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
}

// Starts the seed exactly as `npm run seed` does (the same function), on the test database.
export async function resetDatabase(pool) {
  const { seed } = await import('../src/db/seed.js');
  await seed(pool);
}

// Every table with a fingerprint of its rows; password hashes are salted, so they are left out
// (their correctness is tested on its own).
export async function snapshotDatabase(pool) {
  const tables = (
    await pool.query(
      "select table_name from information_schema.tables where table_schema = 'public' order by table_name",
    )
  ).rows.map((r) => r.table_name);
  const out = {};
  for (const name of tables) {
    const cols = (
      await pool.query(
        "select column_name from information_schema.columns where table_schema = 'public' and table_name = $1 and column_name <> 'password_hash' order by ordinal_position",
        [name],
      )
    ).rows.map((r) => `"${r.column_name}"`);
    const r = await pool.query(
      `select count(*)::int as n, coalesce(md5(string_agg(t::text, ',' order by t::text)), '') as hash from (select ${cols.join(', ')} from "${name}") t`,
    );
    out[name] = r.rows[0];
  }
  return out;
}

// Starts the app on a free port and returns a small client for real HTTP requests.
//   const t = await startApp({ pool });  const r = await t.request('POST', '/api/auth/login', { body });
//   await t.close();
export async function startApp(deps = {}) {
  const { createApp } = await import('../src/app.js');
  const app = createApp(deps);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://localhost:${server.address().port}`;

  async function request(method, path, { token, body, raw, headers = {} } = {}) {
    const h = { ...headers };
    if (token) h.Authorization = `Bearer ${token}`;
    let payload;
    if (raw !== undefined) {
      payload = raw;
      h['Content-Type'] = h['Content-Type'] || 'application/json';
    } else if (body !== undefined) {
      payload = JSON.stringify(body);
      h['Content-Type'] = 'application/json';
    }
    const res = await fetch(base + path, { method, headers: h, body: payload });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* not JSON */
    }
    return { status: res.status, headers: res.headers, text, json };
  }

  // Signs in as one of the demo accounts and returns the token.
  async function login(name) {
    const a = ACCOUNTS[name];
    const r = await request('POST', '/api/auth/login', { body: { email: a.email, password: a.password } });
    if (r.status !== 200) throw new Error(`sign-in as ${name} answered ${r.status}: ${r.text}`);
    return r.json.token;
  }

  return { base, request, login, close: () => new Promise((resolve) => server.close(resolve)) };
}

// Tokens for the sign-in checks.
export const sign = (payload, secret = SECRET, options = {}) =>
  jwt.sign(payload, secret, { algorithm: 'HS256', ...options });

export const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
// --- the payment gateway, as the tests play it -------------------------------------------------
// Settings the app is started with in the payment tests: { vnpay: VNPAY }. The signing below is
// written out here on purpose, so the tests do not depend on the server's own code.
import { createHmac } from 'node:crypto';

export const VNPAY = {
  tmnCode: 'TESTCODE',
  hashSecret: 'test-hash-secret-0123456789abcdef',
  url: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
  returnUrl: 'http://localhost:4173/thanh-toan/ket-qua',
};

const enc = (v) => encodeURIComponent(v).replace(/%20/g, '+');

// vnp_SecureHash of a set of vnp_ parameters: sort by name, join name=value, HMAC-SHA512.
export function vnpHash(params, secret = VNPAY.hashSecret) {
  const text = Object.keys(params)
    .sort()
    .map((k) => `${k}=${enc(params[k])}`)
    .join('&');
  return createHmac('sha512', secret).update(Buffer.from(text, 'utf-8')).digest('hex');
}

// What VNPay sends back to the return page, as a query string. `amount` is in VND (the gateway
// writes it times 100). `code` is vnp_ResponseCode: 00 paid, 24 the customer cancelled.
export function gatewayReturn({
  txnRef,
  amount,
  code = '00',
  status = '00',
  tmnCode = VNPAY.tmnCode,
  secret = VNPAY.hashSecret,
  amountField,
}) {
  const params = {
    vnp_Amount: String(amountField ?? amount * 100),
    vnp_BankCode: 'NCB',
    vnp_OrderInfo: 'Thanh toan booking',
    vnp_ResponseCode: code,
    vnp_TmnCode: tmnCode,
    vnp_TransactionNo: '14000001',
    vnp_TransactionStatus: status,
    vnp_TxnRef: txnRef,
  };
  const text = Object.keys(params)
    .sort()
    .map((k) => `${k}=${enc(params[k])}`)
    .join('&');
  return `${text}&vnp_SecureHash=${vnpHash(params, secret)}`;
}
