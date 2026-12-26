import http from 'node:http';
import { loadConfig } from './config.js';
import { createPool } from './db/pool.js';
import { migrate } from './db/migrate.js';
import { seedAdmin } from './auth/routes.js';
import { createApp } from './app.js';
import { Simulator } from './sim/simulator.js';
import { seedDemoMatch } from './matches/repo.js';

const config = loadConfig();
const pool = createPool(config.databaseUrl);
await migrate(pool);
await seedAdmin(pool, config);
await seedDemoMatch(pool);

const simulator = new Simulator({ pool, ballMs: config.ballMs });
const { app } = createApp({ pool, config, simulator });
const server = http.createServer(app);
server.listen(config.port, () => console.log(`Krikbuzz API listening on :${config.port}`));
simulator.start('demo'); // always-live demo match, loops forever
