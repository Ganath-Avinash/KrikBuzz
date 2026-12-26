import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../../src/auth/password.js';

test('hash verifies the right password and rejects the wrong one', async () => {
  const h = await hashPassword('s3cret-pass');
  assert.ok(h.startsWith('scrypt$'));
  assert.equal(await verifyPassword('s3cret-pass', h), true);
  assert.equal(await verifyPassword('wrong', h), false);
});

test('same password hashes differently (salted)', async () => {
  assert.notEqual(await hashPassword('abcdefgh'), await hashPassword('abcdefgh'));
});

test('malformed stored hash never verifies', async () => {
  assert.equal(await verifyPassword('x', 'garbage'), false);
});
