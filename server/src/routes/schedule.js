import { Router } from 'express';
import { requireRole } from '../auth.js';
import {
  checkSchedule,
  loadContext,
  normalizeSlots,
  validateBookingId,
  validateDate,
  validateSlots,
} from '../schedule.js';
import { checkBody } from '../validate.js';

export function scheduleRoutes({ pool, authenticate }) {
  const router = Router();

  router.get(
    '/resources',
    authenticate,
    requireRole('Chỉ quản lý studio mới xem nhân sự và phòng.', 'admin'),
    async (req, res) => {
      const ctx = await loadContext(pool);
      res.json({
        staff: [...ctx.staff.values()].map((s) => ({ id: s.id, name: s.name, skill: s.skill })),
        rooms: [...ctx.rooms.values()].map((r) => ({ id: r.id, name: r.name })),
      });
    },
  );

  router.post(
    '/schedule/check',
    authenticate,
    requireRole('Chỉ quản lý studio mới kiểm tra lịch.', 'admin'),
    async (req, res) => {
      const ctx = await loadContext(pool);
      const body = checkBody(req.body, {
        date: validateDate,
        slots: (v) => validateSlots(v, ctx),
        ignoreBookingId: validateBookingId,
      });
      const result = await checkSchedule(pool, ctx, {
        date: body.date,
        slots: normalizeSlots(body.slots),
        ignoreBookingId: body.ignoreBookingId,
      });
      res.json(result);
    },
  );

  return router;
}
