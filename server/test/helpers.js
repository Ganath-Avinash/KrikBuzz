import http from 'node:http';
import { loadConfig } from '../src/config.js';
import { createPool } from '../src/db/pool.js';
import { migrate } from '../src/db/migrate.js';
import { seedAdmin } from '../src/auth/routes.js';
import { createApp } from '../src/app.js';

const TEST_DB = process.env.TEST_DATABASE_URL || 'postgres://krik:krik@localhost:5432/krikbuzz_test';

// Boots the real app on a random port against a clean test database.
export async function startTestServer() {
  const config = loadConfig({
    databaseUrl: TEST_DB, jwtSecret: 'test-secret',
    adminEmail: 'admin@test.dev', adminPassword: 'admin-pass-123', groqApiKey: '',
  });
  const pool = createPool(TEST_DB);
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrate(pool);
  await seedAdmin(pool, config);
  const ctx = { pool, config };
  const built = createApp(ctx);
  const server = http.createServer(built.app);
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
  const close = async () => { server.closeAllConnections?.(); await new Promise((r) => server.close(r)); await pool.end(); };
  return { ...ctx, ...built, server, base, api, close };
}
