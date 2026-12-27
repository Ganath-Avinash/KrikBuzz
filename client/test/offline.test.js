import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSnapshot, saveSnapshot } from '../src/offline.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const data = { match: { id: 'demo' }, scorecard: { innings: [] }, recent: [] };

test('a saved snapshot comes back with its save time', () => {
  const s = mem(); saveSnapshot('demo', data, s, 1234);
  assert.deepEqual(loadSnapshot('demo', s), { savedAt: 1234, data });
});
test('missing, corrupt or incomplete copies load as null', () => {
  const s = mem(); assert.equal(loadSnapshot('demo', s), null);
  s.setItem('krikbuzz.snap.demo', '{nope'); assert.equal(loadSnapshot('demo', s), null);
  s.setItem('krikbuzz.snap.demo', JSON.stringify({ savedAt: 1, data: { match: {} } })); assert.equal(loadSnapshot('demo', s), null);
});
test('a full or blocked store does not throw', () => {
  assert.doesNotThrow(() => saveSnapshot('demo', data, { setItem() { throw new Error('quota'); } }));
});
