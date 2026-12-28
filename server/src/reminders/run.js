// `npm run reminders`: sends the reminder e-mails that are due now, once, and exits.
import { readAppNow, readSmtp } from '../config.js';
import { createPool } from '../db/pool.js';
import { createClock } from '../time.js';
import { createMailer, sendDueReminders } from './send.js';

const smtp = readSmtp();
if (!smtp) {
  console.error('SMTP_HOST is not set. Copy .env.example to .env and fill it in.');
  process.exit(1);
}
const pool = createPool();
try {
  const { sent, failed } = await sendDueReminders({
    pool,
    transport: createMailer(smtp),
    from: smtp.from,
    now: createClock(readAppNow())(),
  });
  console.log(`Reminders: ${sent} sent, ${failed} failed.`);
  process.exitCode = failed > 0 ? 1 : 0;
} catch (err) {
  console.error(`Reminders: ${err.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
