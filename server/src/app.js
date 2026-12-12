import express from 'express';
import { authenticate } from './auth.js';
import { readJwtSecret } from './config.js';
import { cors } from './cors.js';
import { errorHandler, notFoundHandler } from './errors.js';
import { adminRoutes } from './routes/admins.js';
import { authRoutes } from './routes/auth.js';

// Builds the Express app. `deps` carries what routes need: the database pool, the JWT key and the
// allowed CORS origin. Tests pass their own; the server passes values read from the environment.
export function createApp(deps = {}) {
  const secret = deps.jwtSecret ?? readJwtSecret();
  const { pool } = deps;
  const auth = authenticate(secret);

  const app = express();
  app.disable('x-powered-by');
  app.locals.deps = deps;
  app.use(cors(deps.corsOrigin));
  app.use(express.json());

  app.use('/api/auth', authRoutes({ pool, secret, authenticate: auth }));
  app.use('/api/admins', adminRoutes({ pool, authenticate: auth }));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}