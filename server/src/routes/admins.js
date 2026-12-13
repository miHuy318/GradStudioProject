import { Router } from 'express';
import { requireRole } from '../auth.js';
import { toIso } from '../time.js';

export function adminRoutes({ pool, authenticate }) {
  const router = Router();
  const superadminOnly = requireRole('Chỉ superadmin mới quản lý tài khoản admin.', 'superadmin');

  router.get('/', authenticate, superadminOnly, async (req, res) => {
    const { rows } = await pool.query("select id, name, email, created_at from users where role = 'admin' order by created_at, id");
    res.json(rows.map((r) => ({ id: r.id, name: r.name, email: r.email, createdAt: toIso(r.created_at) })));
  });

  return router;
}