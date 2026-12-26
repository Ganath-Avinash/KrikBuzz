import http from 'node:http';
import { loadConfig } from './config.js';
import { createPool } from './db/pool.js';
import { migrate } from './db/migrate.js';
import { seedAdmin } from './auth/routes.js';
import { createApp } from './app.js';

const config = loadConfig();
const pool = createPool(config.databaseUrl);
await migrate(pool);
await seedAdmin(pool, config);

const { app } = createApp({ pool, config });
const server = http.createServer(app);
server.listen(config.port, () => console.log(`Krikbuzz API listening on :${config.port}`));
