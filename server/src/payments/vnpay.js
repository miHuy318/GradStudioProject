import { createHmac, timingSafeEqual } from 'node:crypto';

// VNPay (sandbox) the simple way: every parameter is vnp_*, sorted by name, written as
// name=value with the value URL-encoded (a space is "+"), and signed with HMAC-SHA512 using the
// hash secret. The signature travels as vnp_SecureHash.
const encode = (v) => encodeURIComponent(v).replace(/%20/g, '+');
const queryOf = (params) =>
  Object.keys(params)
    .sort()
    .map((k) => `${k}=${encode(params[k])}`)
    .join('&');
const sign = (params, secret) =>
  createHmac('sha512', secret)
    .update(Buffer.from(queryOf(params), 'utf-8'))
    .digest('hex');

// yyyyMMddHHmmss in Vietnam time (UTC+7), the format VNPay asks for.
function stamp(date) {
  const x = new Date(date.getTime() + 7 * 3600 * 1000);
  return x.toISOString().slice(0, 19).replace(/[-T:]/g, '');
}

// The address the customer is sent to. `amount` is in VND; VNPay wants it times 100.
export function buildPaymentUrl(cfg, { txnRef, amount, createdAt, ip, orderInfo }) {
  const params = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: cfg.tmnCode,
    vnp_Amount: String(amount * 100),
    vnp_CreateDate: stamp(createdAt),
    vnp_CurrCode: 'VND',
    vnp_IpAddr: ip,
    vnp_Locale: 'vn',
    vnp_OrderInfo: orderInfo,
    vnp_OrderType: 'other',
    vnp_ReturnUrl: cfg.returnUrl,
    vnp_TxnRef: txnRef,
    vnp_ExpireDate: stamp(new Date(createdAt.getTime() + 15 * 60 * 1000)),
  };
  return `${cfg.url}?${queryOf(params)}&vnp_SecureHash=${sign(params, cfg.hashSecret)}`;
}

// Checks what VNPay sent back (the query string of the return page). Returns the vnp_ parameters
// when the signature is the gateway's and the terminal is ours; null for anything else: no
// signature, a wrong one, a parameter given twice, another terminal.
export function verifyReturn(cfg, rawQuery) {
  const params = {};
  let given = null;
  const seen = new Set();
  for (const [key, value] of new URLSearchParams(rawQuery.replace(/^\?/, ''))) {
    if (seen.has(key)) return null;
    seen.add(key);
    if (key === 'vnp_SecureHash') given = value.toLowerCase();
    else if (key.startsWith('vnp_') && key !== 'vnp_SecureHashType') params[key] = value;
  }
  if (!given) return null;
  const expected = sign(params, cfg.hashSecret);
  if (given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected))) return null;
  if (params.vnp_TmnCode !== cfg.tmnCode) return null;
  return params;
}

// Payment 'p-3001' travels as 'p3001' (VNPay keeps letters and digits in the reference).
export const toTxnRef = (paymentId) => paymentId.replace('-', '');
export const fromTxnRef = (ref) => (/^p\d{1,12}$/.test(ref ?? '') ? `p-${ref.slice(1)}` : null);
export const isPaid = (params) => params.vnp_ResponseCode === '00' && params.vnp_TransactionStatus === '00';
