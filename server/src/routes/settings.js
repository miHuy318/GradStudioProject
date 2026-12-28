import { Router } from 'express';
import { requireRole } from '../auth.js';
import { withTransaction } from '../db/tx.js';
import { isTime, toMinutes } from '../time.js';
import { checkBody } from '../validate.js';

const UNKNOWN = 'Trường này không được dùng.';

async function read(db) {
  const { rows } = await db.query("select key, value from settings where key in ('openingHours', 'reminderLeadHours')");
  const v = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    openingHours: { open: v.openingHours.open, close: v.openingHours.close },
    reminderLeadHours: Number(v.reminderLeadHours),
  };
}

// Opening hours are two HH:MM times, close after open. Answers null, or the dotted fields that are wrong.
function checkHours(v) {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return 'Nhập giờ mở cửa và đóng cửa.';
  const fields = {};
  for (const k of Object.keys(v)) if (k !== 'open' && k !== 'close') fields[`openingHours.${k}`] = UNKNOWN;
  for (const k of ['open', 'close']) if (!isTime(v[k])) fields[`openingHours.${k}`] = 'Nhập giờ theo dạng HH:MM.';
  if (!fields['openingHours.open'] && !fields['openingHours.close'] && toMinutes(v.close) <= toMinutes(v.open)) {
    fields['openingHours.close'] = 'Giờ đóng cửa phải sau giờ mở cửa.';
  }
  return Object.keys(fields).length ? fields : null;
}

export function settingsRoutes({ pool, authenticate }) {
  const router = Router();
  const superadminOnly = requireRole('Chỉ superadmin mới xem và đổi cài đặt của studio.', 'superadmin');

  router.get('/', authenticate, superadminOnly, async (req, res) => {
    res.json(await read(pool));
  });

  router.put('/', authenticate, superadminOnly, async (req, res) => {
    const body = checkBody(req.body, {
      openingHours: checkHours,
      reminderLeadHours: (v) => (Number.isInteger(v) && v >= 1 && v <= 168 ? null : 'Nhập số giờ nguyên từ 1 đến 168.'),
    });
    const saved = await withTransaction(pool, async (db) => {
      await db.query("update settings set value = $1 where key = 'openingHours'", [
        JSON.stringify({ open: body.openingHours.open, close: body.openingHours.close }),
      ]);
      await db.query("update settings set value = $1 where key = 'reminderLeadHours'", [
        JSON.stringify(body.reminderLeadHours),
      ]);
      return read(db);
    });
    res.json(saved);
  });

  return router;
}
