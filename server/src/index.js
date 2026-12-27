import http from 'node:http';
import { loadConfig } from './config.js';
import { createPool } from './db/pool.js';
import { migrate } from './db/migrate.js';
import { seedAdmin, seedDemoFan } from './auth/routes.js';
import { createApp } from './app.js';
import { setupRealtime } from './realtime/setup.js';
import { createBus } from './realtime/bus.js';
import { createGroq } from './ai/groq.js';
import { createLineBank } from './ai/lineBank.js';
import { Simulator } from './sim/simulator.js';
import { seedMatches } from './matches/repo.js';
import { CATALOG } from './matches/catalog.js';

const config = loadConfig();
const pool = createPool(config.databaseUrl);
await migrate(pool);
await seedAdmin(pool, config);
await seedDemoFan(pool, config);
await seedMatches(pool);

const simulator = new Simulator({ pool, ballMs: config.ballMs });
const bus = await createBus(config.redisUrl);
if (config.redisUrl) console.log(`Live feed shared through Redis (simulator ${config.simulate ? 'runs here' : 'runs on another instance'})`);
const groq = createGroq({ apiKey: config.groqApiKey, model: config.groqModel });
// Separate model, so per-ball commentary cannot use up the quota that moderation and Ask need.
const commentaryGroq = createGroq({ apiKey: config.groqApiKey, model: config.groqCommentaryModel });
const bank = createLineBank({ pool, groq }); // bigger model: these lines are written once and reused
const { app, push } = createApp({ pool, config, simulator, bus, groq });
const server = http.createServer(app);
const realtime = setupRealtime(server, { pool, simulator, bus, groq: commentaryGroq, bank, commentaryMode: config.commentaryMode, push });
bank.start().catch((e) => console.error('line bank failed to start', e.message)); // not awaited: templates cover until it fills
server.listen(config.port, () => console.log(`Krikbuzz API listening on :${config.port}`));
if (config.simulate) for (const m of CATALOG) simulator.start(m.id, config.ballMs * m.pace); // always live, each loops forever

const shutdown = () => { simulator.stop(); bus.close?.(); bank.stop(); realtime.ws.close(); server.close(() => pool.end().then(() => process.exit(0))); setTimeout(() => process.exit(0), 3000).unref(); };
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
