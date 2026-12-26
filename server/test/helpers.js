import http from 'node:http';
import { loadConfig } from '../src/config.js';
import { createPool } from '../src/db/pool.js';
import { migrate } from '../src/db/migrate.js';
import { seedAdmin } from '../src/auth/routes.js';
import { createApp } from '../src/app.js';
import { Simulator } from '../src/sim/simulator.js';
import { createGroq } from '../src/ai/groq.js';
import { InProcessBus } from '../src/realtime/bus.js';
import { setupRealtime } from '../src/realtime/setup.js';
import { seedDemoMatch } from '../src/matches/repo.js';

// Small seeded PRNG so simulated matches are reproducible in tests.
export function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const TEST_DB = process.env.TEST_DATABASE_URL || 'postgres://krik:krik@localhost:5432/krikbuzz_test';

// Boots the real app on a random port against a clean test database.
export async function startTestServer({ groq = null } = {}) {
  const config = loadConfig({
    databaseUrl: TEST_DB, jwtSecret: 'test-secret',
    adminEmail: 'admin@test.dev', adminPassword: 'admin-pass-123', groqApiKey: '',
  });
  const pool = createPool(TEST_DB);
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrate(pool);
  await seedAdmin(pool, config);
  await seedDemoMatch(pool);
  const simulator = new Simulator({ pool, rng: mulberry32(42), ballMs: 20 });
  const ctx = { pool, config, simulator, bus: new InProcessBus(), groq: groq ?? createGroq({ apiKey: '' }) };
  const built = createApp(ctx);
  const server = http.createServer(built.app);
  const realtime = setupRealtime(server, ctx);
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const api = async (method, path, { body, token } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  const close = async () => { simulator.stop(); realtime.ws.close(); server.closeAllConnections?.(); await new Promise((r) => server.close(r)); await pool.end(); };
  const wsUrl = (qs) => `ws://127.0.0.1:${server.address().port}/ws?${qs}`;
  return { ...ctx, ...built, ...realtime, server, base, api, wsUrl, close };
}
