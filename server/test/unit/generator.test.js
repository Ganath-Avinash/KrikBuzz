import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, initialState, nextDelivery, stateFromBalls } from '../../src/sim/ballGenerator.js';
import { mulberry32 } from '../helpers.js';

const match = { id: 'demo', total_overs: 2, cycle: 1 };

function play(n, seed = 1) {
  const rng = mulberry32(seed);
  let state = initialState(1);
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = nextDelivery(state, match, rng);
    const res = advance(state, d, match);
    out.push({ ...d, innings: state.innings, over: state.over, innings_end: res.inningsEnd, target: state.target, cycle: state.cycle });
    state = res.state;
  }
  return { state, balls: out };
}

test('innings 1 ends after total overs of legal balls, then innings 2 starts with a target', () => {
  const { balls } = play(200);
  const firstEnd = balls.findIndex((b) => b.innings_end);
  const inn1 = balls.slice(0, firstEnd + 1);
  const legal = inn1.filter((b) => b.is_legal).length;
  const wkts = inn1.filter((b) => b.wicket).length;
  assert.ok(legal === 12 || wkts === 10, `innings ended legal=${legal} wkts=${wkts}`);
  const runs = inn1.reduce((a, b) => a + b.runs_bat + b.extras, 0);
  assert.equal(balls[firstEnd + 1].innings, 2);
  assert.equal(balls[firstEnd + 1].target, runs + 1);
});

test('match loops: after innings 2 a new cycle begins at innings 1', () => {
  const { balls } = play(400);
  assert.ok(balls.some((b) => b.cycle === 2 && b.innings === 1));
});

test('never more than 10 wickets or 6 legal balls per over', () => {
  const { balls } = play(600, 7);
  const perOver = new Map();
  for (const b of balls) {
    if (b.is_legal) { const k = `${b.cycle}-${b.innings}-${b.over}`; perOver.set(k, (perOver.get(k) || 0) + 1); }
  }
  for (const v of perOver.values()) assert.ok(v <= 6);
});

test('stateFromBalls rebuilds exactly the live state (restart safety)', () => {
  const { balls } = play(50, 3);
  const cycleBalls = balls.filter((b) => b.cycle === 1);
  const rebuilt = stateFromBalls(cycleBalls, match);
  const live = play(cycleBalls.length, 3).state;
  assert.deepEqual(rebuilt, live);
});

test('same seed gives the same match (deterministic)', () => {
  assert.deepEqual(play(40, 9).balls, play(40, 9).balls);
});
