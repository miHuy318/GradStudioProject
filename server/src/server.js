import { createApp } from './app.js';
import { readPort } from './config.js';
import { createPool } from './db/pool.js';

const pool = createPool();
const app = createApp({ pool });
const port = readPort();

// app.listen(port) with no host listens on every interface.
app.listen(port, () => {
  console.log(`GradStudio API listening on port ${port}`);
});