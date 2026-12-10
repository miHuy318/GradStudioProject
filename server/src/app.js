import express from 'express';

// Builds the Express app. `deps` carries what routes need (the database pool, the clock).
// Routes, middleware and the error handler are added slice by slice, each after its test.
export function createApp(deps = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());
  app.locals.deps = deps;
  return app;
}