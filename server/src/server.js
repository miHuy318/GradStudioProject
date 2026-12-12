import { createApp } from './app.js';
import { readCorsOrigin, readJwtSecret, readPort } from './config.js';
import { createPool } from './db/pool.js';

let app;
try {
  const jwtSecret = readJwtSecret(); // stops here, before anything else, when it is missing
  app = createApp({ pool: createPool(), jwtSecret, corsOrigin: readCorsOrigin() });
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const port = readPort();
// app.listen(port) with no host listens on every interface.
app.listen(port, () => {
  console.log(`GradStudio API on port ${port}`);
});