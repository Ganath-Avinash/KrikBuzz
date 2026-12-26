import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScorecard, oversText, runRate } from '../../src/matches/scorecard.js';

const match = { id: 'm', cycle: 1, team_a: 'A', team_b: 'B' };
let seq = 0;
const ball = (o = {}) => ({
  seq: ++seq, innings: 1, over: 0, batter: 'Bat1', bowler: 'Bowl1', runs_bat: 0, extras: 0, extra_type: null,
  is_legal: true, wicket: false, wicket_kind: null, dismissed: null, innings_end: false, target: null, ...o,
});

test('oversText counts legal balls only', () => {
  assert.equal(oversText(0), '0.0');
  assert.equal(oversText(5), '0.5');
  assert.equal(oversText(6), '1.0');
  assert.equal(oversText(23), '3.5');
});

test('runRate = runs*6/legal balls, 0 before the first ball', () => {
  assert.equal(runRate(0, 0), 0);
  assert.equal(runRate(30, 24), 7.5);
  assert.equal(runRate(7, 4), 10.5);
});

test('wides and no-balls add runs but not legal balls', () => {
  const sc = buildScorecard([
    ball({ runs_bat: 4 }),
    ball({ extras: 1, extra_type: 'wd', is_legal: false }),
    ball({ extras: 1, extra_type: 'nb', is_legal: false, runs_bat: 6 }),
    ball({ runs_bat: 1 }),
  ], match);
  const i = sc.innings[0];
  assert.equal(i.runs, 4 + 1 + 7 + 1);
  assert.equal(i.legalBalls, 2);
  assert.equal(i.overs, '0.2');
  assert.equal(i.runRate, 39); // 13 runs off 2 legal balls
  assert.equal(i.extras, 2);
});

test('wickets counted; byes do not count against the bowler; wides are not faced', () => {
  const sc = buildScorecard([
    ball({ extras: 2, extra_type: 'b' }),
    ball({ extras: 1, extra_type: 'wd', is_legal: false }),
    ball({ wicket: true, wicket_kind: 'bowled', dismissed: 'Bat1' }),
    ball({ wicket: true, wicket_kind: 'run out', dismissed: 'Bat1', bowler: 'Bowl2' }),
  ], match);
  const i = sc.innings[0];
  assert.equal(i.wickets, 2);
  const bowl1 = i.bowlers.find((b) => b.name === 'Bowl1');
  assert.equal(bowl1.runs, 1);        // the wide only; byes excluded
  assert.equal(bowl1.wickets, 1);
  assert.equal(i.bowlers.find((b) => b.name === 'Bowl2').wickets, 0); // run-out is not the bowler's
  assert.equal(i.batters[0].balls, 3); // wide not faced
});

test('two innings reported separately with batting teams', () => {
  const sc = buildScorecard([ball({ runs_bat: 6 }), ball({ innings: 2, runs_bat: 2, target: 7 })], match);
  assert.equal(sc.innings.length, 2);
  assert.equal(sc.innings[0].battingTeam, 'A');
  assert.equal(sc.innings[1].battingTeam, 'B');
  assert.equal(sc.innings[1].target, 7);
});
