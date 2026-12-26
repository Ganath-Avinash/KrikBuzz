import pg from 'pg';

export function createPool(databaseUrl) {
  const ssl = /render\.com|sslmode=require/.test(databaseUrl) ? { rejectUnauthorized: false } : undefined;
  return new pg.Pool({ connectionString: databaseUrl, max: 10, ssl });
}
