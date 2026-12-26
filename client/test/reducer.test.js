import test from 'node:test';
import assert from 'node:assert/strict';
import { initial, reducer } from '../src/reducer.js';

const ball = (seq, o = {}) => ({ seq, cycle: 1, innings: 1, over: 0, ball: seq, totalRuns: 1, score: { runs: seq, wickets: 0, overs: `0.${seq}`, runRate: 6, legalBalls: seq }, target: null, commentary: null, ...o });
const snap = (lastSeq = 0) => ({ type: 'snapshot', data: { match: { cycle: 1, lastSeq }, scorecard: { innings: [] }, recent: [] } });

test('balls are applied once and in order; duplicates and stale balls are ignored', () => {
  let s = reducer(initial, snap());
  for (const q of [1, 2, 3, 2, 1, 3]) s = reducer(s, { type: 'ball', ball: ball(q) });
  assert.equal(s.lastSeq, 3);
  assert.deepEqual(s.balls.map((b) => b.seq), [3, 2, 1]);
});

test('after a snapshot the client resumes from the snapshot seq (no replay of older balls)', () => {
  let s = reducer(initial, snap(10));
  s = reducer(s, { type: 'ball', ball: ball(9) });
  assert.equal(s.balls.length, 0);
  s = reducer(s, { type: 'ball', ball: ball(11) });
  assert.equal(s.lastSeq, 11);
});

test('a new cycle clears the old match and commentary merges by seq', () => {
  let s = reducer(initial, snap());
  s = reducer(s, { type: 'ball', ball: ball(1) });
  s = reducer(s, { type: 'commentary', msg: { seq: 1, text: 'Nice.' } });
  assert.equal(s.commentary[1], 'Nice.');
  s = reducer(s, { type: 'ball', ball: ball(2, { cycle: 2 }) });
  assert.equal(s.balls.length, 1);
  assert.equal(s.cycle, 2);
});
