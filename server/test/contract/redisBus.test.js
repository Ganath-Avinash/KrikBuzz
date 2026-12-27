import test from 'node:test';
import assert from 'node:assert/strict';
import { RedisBus } from '../../src/realtime/bus.js';

// Needs a real Redis: REDIS_URL_TEST=redis://localhost:6379 npm test. Skipped otherwise.
const URL = process.env.REDIS_URL_TEST;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('RedisBus: a message published on one instance reaches subscribers on every instance, once', { skip: !URL && 'REDIS_URL_TEST not set' }, async () => {
  const { default: Redis } = await import('ioredis');
  const prefix = `t${Date.now()}:`;
  const a = new RedisBus(URL, { Redis, prefix }); const b = new RedisBus(URL, { Redis, prefix });
  try {
    const onA = []; const onB = []; const other = [];
    a.subscribe('match:demo', (m) => onA.push(m)); const unsubB = b.subscribe('match:demo', (m) => onB.push(m)); b.subscribe('match:other', (m) => other.push(m));
    await wait(200);
    a.publish('match:demo', { type: 'ball', seq: 1 });
    await wait(200);
    assert.deepEqual(onA, [{ type: 'ball', seq: 1 }]); // the publisher's own instance gets it exactly once
    assert.deepEqual(onB, [{ type: 'ball', seq: 1 }]); // and so does the other instance
    assert.deepEqual(other, []);
    unsubB(); a.publish('match:demo', { type: 'ball', seq: 2 }); await wait(200);
    assert.equal(onB.length, 1); assert.equal(onA.length, 2);
  } finally { await a.close(); await b.close(); }
});
