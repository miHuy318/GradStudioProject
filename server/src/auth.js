import jwt from 'jsonwebtoken';
import { forbidden, unauthenticated } from './errors.js';

const TOKEN_LIFETIME = '8h';

export function signToken(user, secret) {
  return jwt.sign({ sub: user.id, role: user.role }, secret, { algorithm: 'HS256', expiresIn: TOKEN_LIFETIME });
}

// Puts req.auth = { id, role } from a verified token. The role comes from the token only.
export function authenticate(secret) {
  return (req, res, next) => {
    const match = /^Bearer (\S+)$/.exec(req.get('authorization') ?? '');
    if (!match) return next(unauthenticated());
    try {
      const claims = jwt.verify(match[1], secret, { algorithms: ['HS256'] });
      if (typeof claims.sub !== 'string' || typeof claims.role !== 'string') return next(unauthenticated());
      req.auth = { id: claims.sub, role: claims.role };
      next();
    } catch {
      next(unauthenticated());
    }
  };
}

export function requireRole(message, ...roles) {
  return (req, res, next) => (roles.includes(req.auth.role) ? next() : next(forbidden(message)));
}
