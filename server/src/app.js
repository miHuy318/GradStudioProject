import express from 'express';
import { authenticate } from './auth.js';
import { readAppNow, readJwtSecret, readUploadDir, readVnpay } from './config.js';
import { cors } from './cors.js';
import { errorHandler, notFoundHandler } from './errors.js';
import { adminRoutes } from './routes/admins.js';
import { authRoutes } from './routes/auth.js';
import { bookingRoutes } from './routes/bookings.js';
import { catalogueRoutes } from './routes/catalogue.js';
import { conversationRoutes } from './routes/conversations.js';
import { galleryRoutes } from './routes/gallery.js';
import { jobRoutes } from './routes/jobs.js';
import { paymentRoutes } from './routes/payments.js';
import { scheduleRoutes } from './routes/schedule.js';
import { settingsRoutes } from './routes/settings.js';
import { createClock } from './time.js';

// Builds the Express app. `deps` carries what routes need: the database pool, the JWT key and the
// allowed CORS origin, and optionally the clock. Tests pass their own; the server passes values read from the environment.
export function createApp(deps = {}) {
  const secret = deps.jwtSecret ?? readJwtSecret();
  const { pool } = deps;
  const auth = authenticate(secret);
  const vnpay = 'vnpay' in deps ? deps.vnpay : readVnpay(); // null: no gateway settings, payments answer 503
  const clock = deps.clock ?? createClock(readAppNow());

  const app = express();
  app.disable('x-powered-by');
  app.locals.deps = deps;
  app.use(cors(deps.corsOrigin));
  app.use(express.json());

  app.use('/api/auth', authRoutes({ pool, secret, authenticate: auth }));
  app.use('/api', catalogueRoutes({ pool }));
  app.use('/api/conversations', conversationRoutes({ pool, authenticate: auth, clock }));
  app.use('/api/bookings', bookingRoutes({ pool, authenticate: auth }));
  app.use('/api/bookings', galleryRoutes({ pool, authenticate: auth, uploadDir: deps.uploadDir ?? readUploadDir() }));
  app.use('/api', paymentRoutes({ pool, authenticate: auth, vnpay }));
  app.use('/api/jobs', jobRoutes({ pool, authenticate: auth }));
  app.use('/api', scheduleRoutes({ pool, authenticate: auth }));
  app.use('/api/admins', adminRoutes({ pool, authenticate: auth, clock }));
  app.use('/api/settings', settingsRoutes({ pool, authenticate: auth }));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
