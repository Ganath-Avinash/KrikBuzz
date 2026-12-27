import test from 'node:test';
import assert from 'node:assert/strict';
import { createLineBank, isUsableForBall, isUsableLine, outcomeFacts, KINDS, kindOf } from '../../src/ai/lineBank.js';

const ball = (o = {}) => ({ seq: 1, batter: 'Aarav Nair', bowler: 'Zaid Ansari', runs: 0, extraType: null, wicket: false, wicketKind: null, dismissed: null, ...o });

test('every simulated delivery maps to a known kind', () => {
  for (const runs of [0, 1, 2, 3, 4, 6]) assert.ok(KINDS[kindOf(ball({ runs }))]);
  for (const extraType of ['wd', 'nb', 'b', 'lb']) assert.ok(KINDS[kindOf(ball({ extraType }))]);
  for (const wicketKind of ['bowled', 'caught', 'lbw', 'run out', 'stumped']) assert.ok(KINDS[kindOf(ball({ wicket: true, wicketKind }))]);
});

test('rejects lines that invent facts or contradict the outcome', () => {
  assert.equal(isUsableLine('four', 'Cracking shot from {batter}, that is four!'), true);
  assert.equal(isUsableLine('dot', '{batter} cracks it for four!'), false);
  assert.equal(isUsableLine('six', '{batter} brings up 50 with a six'), false);
  assert.equal(isUsableLine('six', 'Virat Kohli would love that six from {batter}'), false);
  assert.equal(isUsableLine('run2', '{batter} swings and misses, {bowler} stays composed'), false);
  assert.equal(isUsableLine('nb', '{bowler} oversteps, a no\u2011ball, no run conceded.'), false);
  assert.equal(isUsableLine('dot', '{batter} treads carefully, {bowler} holds the run rate.'), false);
  assert.equal(isUsableLine('dot', '{batter} stands firm, {bowler} fails to score.'), false);
  assert.equal(isUsableLine('four', '{batter} sends it high, it clears the boundary for a four.'), false);
  assert.equal(isUsableLine('six', '{batter} cracks the ball, it clears the rope for six.'), true);
  assert.equal(isUsableLine('w-run out', '{dismissed} is run out, the bowler receives no wicket credit.'), false);
  assert.equal(isUsableLine('run1', '{batter} pads it away and jogs for one run.'), false);
  assert.equal(isUsableLine('dot', '{batter} is beaten by {fielder}'), false);
  assert.equal(isUsableLine('dot', 'A quiet ball with no name in it'), false);
  assert.equal(isUsableLine('w-run out', '{dismissed} is run out by {bowler}'), false);
});

test('keeps only valid lines, stores them and fills in names from the ball', async () => {
  const saved = [];
  const pool = { query: async (_q, v) => { if (v) saved.push(v); return { rows: [] }; } };
  const groq = { enabled: true, complete: async ({ user }) => (user.includes('"lines"') ? '{"keep":[1]}' : '{"lines":["{bowler} beats {batter} all ends up.","{batter} hits a six","99 not out {batter}","{batter} blocks like a door."]}') };
  const bank = createLineBank({ pool, groq });
  assert.equal(bank.lineFor(ball()), null);
  await bank.fill('dot');
  assert.equal(saved.length, 1);
  assert.equal(bank.lineFor(ball()), 'Zaid Ansari beats Aarav Nair all ends up.');
});

test('keeps nothing when the review call fails, and leaves scoring no-balls to the template', async () => {
  const pool = { query: async () => ({ rows: [] }) };
  const groq = { enabled: true, complete: async ({ user }) => (user.includes('"lines"') ? null : '{"lines":["{bowler} oversteps and that is a no-ball."]}') };
  const bank = createLineBank({ pool, groq });
  await bank.fill('nb');
  assert.equal(bank.lineFor(ball({ extraType: 'nb' })), null);
  groq.complete = async ({ user }) => (user.includes('"lines"') ? '{"keep":["1"]}' : '{"lines":["{bowler} oversteps and that is a no-ball."]}');
  await bank.fill('nb');
  assert.equal(bank.lineFor(ball({ extraType: 'nb' })), 'Zaid Ansari oversteps and that is a no-ball.');
  assert.equal(bank.lineFor(ball({ extraType: 'nb', runs: 4 })), null);
});

test('fresh lines cannot claim fielders, scores or the end of an over or innings (all seen live)', () => {
  const caught = ball({ wicket: true, wicketKind: 'caught', dismissed: 'Aarav Nair' });
  assert.equal(isUsableForBall(caught, 'Aarav Nair is caught by Zaid Ansari, ending the innings at 61/4 after 7.5 overs.'), false);
  assert.equal(isUsableForBall(caught, 'Caught by the bowler, Aarav Nair is out.'), false);
  assert.equal(isUsableForBall(caught, 'Aarav Nair is out caught, and Zaid Ansari has the wicket.'), true);
  const runOut = ball({ wicket: true, wicketKind: 'run out', dismissed: 'Kabir Sethi' });
  assert.equal(isUsableForBall(runOut, 'Run out of Kabir Sethi by Zaid Ansari.'), false);
  assert.equal(isUsableForBall(runOut, 'Kabir Sethi is run out and has to go.'), true);
  assert.deepEqual(outcomeFacts(runOut), { outcome: 'Kabir Sethi was run out (do not credit the bowler)', dismissed: 'Kabir Sethi' });
  assert.equal(isUsableForBall(ball({ runs: 6 }), 'Aarav Nair smashes a six off Zaid Ansari.'), true);
});
