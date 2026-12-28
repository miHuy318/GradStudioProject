import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { requireRole } from '../auth.js';
import { HttpError } from '../errors.js';
import { toIso } from '../time.js';
import { checkBody, text } from '../validate.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// "Hạnh" -> "hanh", "Nguyễn Văn A" -> "nguyen-van-a": the account id is u-<that>.
const slug = (name) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30) || 'admin';

const view = (r) => ({ id: r.id, name: r.name, email: r.email, createdAt: toIso(r.created_at) });

export function adminRoutes({ pool, authenticate, clock }) {
  const router = Router();
  const superadminOnly = requireRole('Chỉ superadmin mới quản lý tài khoản admin.', 'superadmin');

  router.get('/', authenticate, superadminOnly, async (req, res) => {
    const { rows } = await pool.query(
      "select id, name, email, created_at from users where role = 'admin' order by created_at, id",
    );
    res.json(rows.map(view));
  });

  // G11: the role is always admin, and the id and the date are made by the server.
  router.post('/', authenticate, superadminOnly, async (req, res) => {
    const emailCheck = text({ label: 'e-mail', max: 254, pattern: EMAIL, patternMessage: 'E-mail chưa đúng dạng.' });
    const nameCheck = text({ label: 'họ tên', max: 100 });
    const body = checkBody(req.body, {
      name: nameCheck,
      email: (v) => emailCheck(typeof v === 'string' ? v.trim() : v),
      password: (v) => {
        if (v === undefined || v === null || v === '') return 'Nhập mật khẩu từ 8 ký tự.';
        return typeof v === 'string' && v.length >= 8 && v.length <= 100 ? null : 'Mật khẩu từ 8 đến 100 ký tự.';
      },
    });
    const name = body.name.trim();
    const email = body.email.trim().toLowerCase();
    const hash = await bcrypt.hash(body.password, 10);
    const base = slug(name);

    for (let n = 1; n <= 50; n += 1) {
      const id = n === 1 ? `u-${base}` : `u-${base}-${n}`;
      try {
        const { rows } = await pool.query(
          "insert into users (id, name, role, email, password_hash, created_at) values ($1, $2, 'admin', $3, $4, $5) on conflict (id) do nothing returning id, name, email, created_at",
          [id, name, email, hash, clock().toISOString()],
        );
        if (rows[0]) return res.status(201).json(view(rows[0]));
      } catch (err) {
        if (err.code === '23505') throw new HttpError(409, 'already_exists', 'E-mail này đã có tài khoản.');
        throw err;
      }
    }
    throw new HttpError(409, 'already_exists', 'Không tạo được mã cho tên này, hãy đổi tên.');
  });

  return router;
}
