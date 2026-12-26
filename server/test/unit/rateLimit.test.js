import test from 'node:test';
import assert from 'node:assert/strict';
import { RateLimiter } from '../../src/chat/rateLimit.js';

test('allows 5 hits per 10s, rejects the 6th, recovers after the window', () => {
  let t = 0;
  const rl = new RateLimiter({ limit: 5, windowMs: 10_000, now: () => t });
  for (let i = 0; i < 5; i++) { t += 100; assert.equal(rl.hit('u1').ok, true); }
  const blocked = rl.hit('u1');
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfterMs > 0 && blocked.retryAfterMs <= 10_000);
  t += 9_300; // t=9800: the first hit (t=100) is 9.7s old, still inside the window
  assert.equal(rl.hit('u1').ok, false);
  t += 600;   // first hit has aged out
  assert.equal(rl.hit('u1').ok, true);
});

test('limits are per user', () => {
  const rl = new RateLimiter({ limit: 1, windowMs: 10_000, now: () => 0 });
  assert.equal(rl.hit('a').ok, true);
  assert.equal(rl.hit('a').ok, false);
  assert.equal(rl.hit('b').ok, true);
});
