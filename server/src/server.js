import { createApp } from './app.js';
import { readAppNow, readCorsOrigin, readJwtSecret, readPort, readReminderIntervalMs, readSmtp } from './config.js';
import { createPool } from './db/pool.js';
import { createMailer, sendDueReminders } from './reminders/send.js';
import { startScheduler } from './reminders/scheduler.js';
import { createClock } from './time.js';

let app;
let pool;
try {
  const jwtSecret = readJwtSecret(); // stops here, before anything else, when it is missing
  pool = createPool();
  app = createApp({ pool, jwtSecret, corsOrigin: readCorsOrigin() });
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const port = readPort();
// app.listen(port) with no host listens on every interface.
app.listen(port, () => {
  console.log(`GradStudio API on port ${port}`);
});

// R9: the reminders that are due are e-mailed by this scheduler, every REMINDER_INTERVAL_SECONDS
// (60), and by `npm run reminders` when run by hand. Without SMTP_HOST nothing is sent.
const smtp = readSmtp();
if (smtp) {
  const transport = createMailer(smtp);
  const now = createClock(readAppNow());
  startScheduler({
    run: () => sendDueReminders({ pool, transport, from: smtp.from, now: now() }),
    intervalMs: readReminderIntervalMs(),
    onError: (err) => console.error(`Reminders: ${err.message}`),
  });
} else {
  console.error('SMTP_HOST is not set: reminder e-mails are not sent.');
}
