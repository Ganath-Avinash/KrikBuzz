import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

// Runs each *.sql file once, in filename order, tracked in schema_migrations.
export async function migrate(pool) {
  await pool.query('SELECT pg_advisory_lock(727001)'); // safe if two instances boot together
  try {
    await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
    const done = new Set((await pool.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      if (done.has(f)) continue;
      await pool.query('BEGIN');
      try {
        await pool.query(fs.readFileSync(path.join(dir, f), 'utf8'));
        await pool.query('INSERT INTO schema_migrations(name) VALUES ($1)', [f]);
        await pool.query('COMMIT');
      } catch (e) {
        await pool.query('ROLLBACK');
        throw e;
      }
    }
  } finally {
    await pool.query('SELECT pg_advisory_unlock(727001)');
  }
}
