import test from 'node:test';
import assert from 'node:assert/strict';
import { getPref, keyBytes } from '../src/push.js';

test('VAPID public keys decode from URL-safe base64', () => {
  const b = keyBytes('BAEC_w'); // 04 01 02 ff
  assert.deepEqual([...b], [4, 1, 2, 255]);
});
test('alert preference reads back, bad data is null', () => {
  const mem = (v) => ({ getItem: () => v });
  assert.deepEqual(getPref(mem('{"mode":"push","matchId":"demo"}')), { mode: 'push', matchId: 'demo' });
  assert.equal(getPref(mem('nope')), null);
  assert.equal(getPref(mem(null)), null);
});
