import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { signToken } from '../auth.js';
import { HttpError, unauthenticated } from '../errors.js';
import { checkBody, text } from '../validate.js';

// Compared against when the e-mail is unknown, so that both failures take the same time.
const decoy = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 10);

const loginSpec = {
  email: text({
    label: 'e-mail',
    max: 254,
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    patternMessage: 'E-mail chưa đúng dạng.',
  }),
  password: text({ label: 'mật khẩu', max: 100 }),
};

export function authRoutes({ pool, secret, authenticate }) {
  const router = Router();

  router.post('/login', async (req, res) => {
    const { email, password } = checkBody(req.body, loginSpec);
    const { rows } = await pool.query('select id, name, role, password_hash from users where email = $1', [
      email.trim().toLowerCase(),
    ]);
    const user = rows[0];
    const ok = await bcrypt.compare(password, user?.password_hash ?? decoy);
    if (!user || !user.password_hash || !ok) {
      throw new HttpError(401, 'invalid_credentials', 'E-mail hoặc mật khẩu chưa đúng.');
    }
    res.json({ token: signToken(user, secret), user: { id: user.id, name: user.name, role: user.role } });
  });

  router.get('/me', authenticate, async (req, res) => {
    const { rows } = await pool.query('select id, name from users where id = $1', [req.auth.id]);
    if (!rows[0]) throw unauthenticated();
    res.json({ user: { id: rows[0].id, name: rows[0].name, role: req.auth.role } });
  });

  return router;
}
