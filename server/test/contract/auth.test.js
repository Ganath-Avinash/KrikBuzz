import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from '../helpers.js';

let t;
before(async () => { t = await startTestServer(); });
after(async () => { await t.close(); });

test('GET /api/health -> {status:"ok"}', async () => {
  const r = await t.api('GET', '/api/health');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { status: 'ok' });
});

test('signup returns token + user (role fan) and never the password hash', async () => {
  const r = await t.api('POST', '/api/auth/signup', { body: { email: 'Fan@Test.dev', password: 'password123', name: 'Fan One' } });
  assert.equal(r.status, 201);
  assert.ok(r.body.token);
  assert.equal(r.body.user.email, 'fan@test.dev');
  assert.equal(r.body.user.role, 'fan');
  assert.equal(r.body.user.password_hash, undefined);
});

test('signup cannot self-assign admin', async () => {
  const r = await t.api('POST', '/api/auth/signup', { body: { email: 'sneaky@test.dev', password: 'password123', name: 'S', role: 'admin' } });
  assert.equal(r.body.user.role, 'fan');
});

test('duplicate email -> 409; invalid input -> 400', async () => {
  const dup = await t.api('POST', '/api/auth/signup', { body: { email: 'fan@test.dev', password: 'password123', name: 'X' } });
  assert.equal(dup.status, 409);
  assert.equal((await t.api('POST', '/api/auth/signup', { body: { email: 'nope', password: 'password123', name: 'X' } })).status, 400);
  assert.equal((await t.api('POST', '/api/auth/signup', { body: { email: 'a@b.co', password: 'short', name: 'X' } })).status, 400);
});

test('login ok, wrong password 401, unknown email 401', async () => {
  const ok = await t.api('POST', '/api/auth/login', { body: { email: 'fan@test.dev', password: 'password123' } });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);
  assert.equal((await t.api('POST', '/api/auth/login', { body: { email: 'fan@test.dev', password: 'bad-password' } })).status, 401);
  assert.equal((await t.api('POST', '/api/auth/login', { body: { email: 'ghost@test.dev', password: 'password123' } })).status, 401);
});

test('roles enforced on the server: none=401, fan=403, admin=200', async () => {
  assert.equal((await t.api('GET', '/api/admin/ping')).status, 401);
  const fan = await t.api('POST', '/api/auth/login', { body: { email: 'fan@test.dev', password: 'password123' } });
  assert.equal((await t.api('GET', '/api/admin/ping', { token: fan.body.token })).status, 403);
  const admin = await t.api('POST', '/api/auth/login', { body: { email: 'admin@test.dev', password: 'admin-pass-123' } });
  assert.equal(admin.body.user.role, 'admin');
  assert.equal((await t.api('GET', '/api/admin/ping', { token: admin.body.token })).status, 200);
});

test('forged / garbage tokens are rejected', async () => {
  assert.equal((await t.api('GET', '/api/auth/me', { token: 'abc.def.ghi' })).status, 401);
});

test('the admin password follows the environment on the next boot', async () => {
  const { seedAdmin } = await import('../../src/auth/routes.js');
  await seedAdmin(t.pool, { adminEmail: 'admin@test.dev', adminPassword: 'a-new-password-1' });
  assert.equal((await t.api('POST', '/api/auth/login', { body: { email: 'admin@test.dev', password: 'a-new-password-1' } })).status, 200);
  assert.equal((await t.api('POST', '/api/auth/login', { body: { email: 'admin@test.dev', password: 'admin-pass-123' } })).status, 401);
  await seedAdmin(t.pool, { adminEmail: 'admin@test.dev', adminPassword: 'admin-pass-123' });
});
