// Plays the gateway for local work: prints the query string VNPay would send back to the return
// page, signed with VNP_HASH_SECRET from .env.
//   node --env-file=.env scripts/vnpay-sign.mjs <payment id> <amount in VND> [code]
// e.g. node --env-file=.env scripts/vnpay-sign.mjs p-3001 540000        (paid)
//      node --env-file=.env scripts/vnpay-sign.mjs p-3001 540000 24     (customer cancelled)
// Send the output as {"query": "..."} to POST /api/payments/result.
import { createHmac } from 'node:crypto';

const [id, amount, code = '00'] = process.argv.slice(2);
const { VNP_TMN_CODE: tmn, VNP_HASH_SECRET: secret } = process.env;
if (!id || !/^\d+$/.test(amount ?? '') || !tmn || !secret) {
  console.error(
    'Usage: node --env-file=.env scripts/vnpay-sign.mjs <payment id, e.g. p-3001> <amount in VND> [response code]',
  );
  process.exit(1);
}
const enc = (v) => encodeURIComponent(v).replace(/%20/g, '+');
const params = {
  vnp_Amount: String(Number(amount) * 100),
  vnp_ResponseCode: code,
  vnp_TmnCode: tmn,
  vnp_TransactionNo: '14000001',
  vnp_TransactionStatus: code === '00' ? '00' : '02',
  vnp_TxnRef: id.replace('-', ''),
};
const text = Object.keys(params)
  .sort()
  .map((k) => `${k}=${enc(params[k])}`)
  .join('&');
console.log(`${text}&vnp_SecureHash=${createHmac('sha512', secret).update(text).digest('hex')}`);
