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

test('balls replayed right after a reconnect are collected as the "missed" balls; later ones are not', () => {
  let s = reducer(initial, snap());
  s = reducer(s, { type: 'ball', ball: ball(1), at: 0 });
  s = reducer(s, { type: 'resume', from: 1, at: 10_000 });
  s = reducer(s, { type: 'ball', ball: ball(2), at: 10_100 });
  s = reducer(s, { type: 'ball', ball: ball(3), at: 10_200 });
  s = reducer(s, { type: 'ball', ball: ball(4), at: 13_500 });
  assert.deepEqual(s.resume.balls.map((b) => b.seq), [2, 3]);
  assert.equal(s.resume.from, 1);
  assert.equal(reducer(s, { type: 'resume_clear' }).resume, null);
});

test('batter and bowler figures follow each ball like the server scorecard', () => {
  let s = reducer(initial, snap());
  const b = (seq, o) => ball(seq, { batter: 'A', bowler: 'X', runs: 0, extras: 0, extraType: null, legal: true, wicket: false, ...o });
  for (const x of [b(1, { runs: 4, totalRuns: 4 }), b(2, { runs: 6, totalRuns: 6 }), b(3, { extraType: 'wd', extras: 1, totalRuns: 1, legal: false }),
    b(4, { wicket: true, wicketKind: 'bowled', dismissed: 'A', totalRuns: 0 })]) s = reducer(s, { type: 'ball', ball: x, at: 0 });
  const p = s.players[1];
  assert.deepEqual([p.batters.A.runs, p.batters.A.balls, p.batters.A.fours, p.batters.A.sixes, p.batters.A.out], [10, 3, 1, 1, 'bowled']);
  assert.deepEqual([p.bowlers.X.legalBalls, p.bowlers.X.runs, p.bowlers.X.wickets], [3, 11, 1]);
  assert.equal(p.overRuns[0], 11);
});
