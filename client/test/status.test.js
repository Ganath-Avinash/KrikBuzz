import test from 'node:test';
import assert from 'node:assert/strict';
import { battingSide, matchStatus } from '../src/matchStatus.js';

const m = { teamA: 'A', teamB: 'B', totalOvers: 5 };
const one = (runs, legalBalls, wickets = 0) => ({ innings: 1, runs, wickets, legalBalls });
const two = (runs, legalBalls, wickets = 0) => ({ innings: 2, runs, wickets, legalBalls, target: 41 });

test('first innings, the break, and the chase', () => {
  assert.equal(matchStatus(m, []), 'First ball coming up');
  assert.equal(matchStatus(m, [one(10, 29)]), 'A batting, 1 ball left');
  assert.equal(matchStatus(m, [one(40, 30)]), 'B need 41 to win');
  assert.equal(matchStatus(m, [one(40, 30), two(20, 12)]), 'B need 21 from 18 balls');
  assert.equal(battingSide([one(40, 30), two(20, 12)]), 2);
});

test('results', () => {
  assert.equal(matchStatus(m, [two(41, 20, 9)]), 'B win by 1 wicket');
  assert.equal(matchStatus(m, [two(40, 30)]), 'Match tied');
  assert.equal(matchStatus(m, [two(39, 30)]), 'A win by 1 run');
  assert.equal(matchStatus(m, [two(30, 25, 10)]), 'A win by 10 runs');
});
