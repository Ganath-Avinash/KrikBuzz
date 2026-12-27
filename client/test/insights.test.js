import test from 'node:test';
import assert from 'node:assert/strict';
import { keyMoments, overSeries, predictionStats, takeaways } from '../src/insights.js';

const state = {
  match: { teamA: 'Krik Kings', teamB: 'Buzz Blazers', totalOvers: 10 },
  innings: { 1: { runs: 30, wickets: 1, overs: '3.0', runRate: 10, legalBalls: 18, target: null } },
  players: { 1: {
    batters: { A: { name: 'A', runs: 22, balls: 10, fours: 2, sixes: 2, out: null }, B: { name: 'B', runs: 8, balls: 8, fours: 0, sixes: 0, out: null } },
    bowlers: { X: { name: 'X', legalBalls: 12, runs: 20, wickets: 1 }, Y: { name: 'Y', legalBalls: 6, runs: 10, wickets: 0 } },
    overRuns: { 0: 8, 1: 12, 2: 10 },
  } },
  balls: [
    { seq: 3, innings: 1, over: 2, ball: 4, batter: 'A', bowler: 'Y', runs: 6, wicket: false, score: { runs: 30, wickets: 1 } },
    { seq: 2, innings: 1, over: 2, ball: 3, batter: 'B', bowler: 'Y', runs: 0, wicket: false, score: { runs: 24, wickets: 1 } },
    { seq: 1, innings: 1, over: 0, ball: 2, batter: 'C', bowler: 'X', runs: 0, wicket: true, dismissed: 'C', wicketKind: 'bowled', score: { runs: 5, wickets: 1 } },
  ],
};

test('takeaways only state facts held in the scorecard', () => {
  const t = takeaways(state);
  assert.match(t[0], /Krik Kings are 30\/1 after 3\.0 overs, scoring at 10\.00/);
  assert.ok(t.some((s) => s === 'A leads the batting with 22 off 10.'));
  assert.ok(t.some((s) => s === '2 fours and 2 sixes so far this innings.'));
  assert.ok(t.some((s) => s === 'X has 1 wicket for 20 in 2.0 overs.'));
});

test('chase line gives the required rate from real numbers', () => {
  const s = { ...state, balls: [{ ...state.balls[0], innings: 2 }], innings: { 2: { runs: 50, wickets: 2, overs: '6.0', runRate: 8.33, legalBalls: 36, target: 92 } }, players: { 2: state.players[1] } };
  assert.ok(takeaways(s).some((x) => x.includes('need 42 from 24 balls, a required rate of 10.50 against 8.33')));
});

test('over chart and key moments', () => {
  assert.deepEqual(overSeries(state), [{ over: 1, runs: 8 }, { over: 2, runs: 12 }, { over: 3, runs: 10 }]);
  assert.deepEqual(keyMoments(state).map((m) => [m.at, m.kind]), [['2.4', 'six'], ['0.2', 'wicket']]);
});

test('prediction stats and milestones', () => {
  const p = [{ points: 10 }, { points: 10 }, { points: 3 }, { points: null }];
  const s = predictionStats(p);
  assert.deepEqual([s.scored, s.hits, s.near, s.accuracy], [3, 2, 1, 67]);
  assert.equal(s.milestones.find((m) => m.id === 'streak').done, true);
  assert.equal(predictionStats([]).accuracy, null);
});

import { youtubeEmbed } from '../src/config.js';
test('only YouTube links become embeds', () => {
  const want = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1&playsinline=1&mute=1&enablejsapi=1';
  assert.equal(youtubeEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), want);
  assert.equal(youtubeEmbed('https://youtu.be/dQw4w9WgXcQ'), want);
  assert.equal(youtubeEmbed('https://www.youtube.com/live/dQw4w9WgXcQ'), want);
  const from = (n) => want.replace('&mute=1', `&start=${n}&mute=1`);
  assert.equal(youtubeEmbed('https://youtu.be/dQw4w9WgXcQ?t=120'), from(120));
  assert.equal(youtubeEmbed('https://youtu.be/dQw4w9WgXcQ?t=90s', { autoplay: true }), `${from(90)}&autoplay=1`);
  assert.equal(youtubeEmbed('https://evil.example/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(youtubeEmbed('javascript:alert(1)'), null);
  assert.equal(youtubeEmbed(''), null);
});
