import test from 'node:test';
import assert from 'node:assert/strict';
import { createLineBank, isUsableLine, KINDS, kindOf } from '../../src/ai/lineBank.js';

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
  assert.equal(isUsableLine('dot', '{batter} is beaten by {fielder}'), false);
  assert.equal(isUsableLine('dot', 'A quiet ball with no name in it'), false);
  assert.equal(isUsableLine('w-run out', '{dismissed} is run out by {bowler}'), false);
});

test('keeps only valid lines, stores them and fills in names from the ball', async () => {
  const saved = [];
  const pool = { query: async (_q, v) => { if (v) saved.push(v); return { rows: [] }; } };
  const groq = { enabled: true, complete: async () => '{"lines":["{bowler} beats {batter} all ends up.","{batter} hits a six","99 not out {batter}"]}' };
  const bank = createLineBank({ pool, groq });
  assert.equal(bank.lineFor(ball()), null);
  await bank.fill('dot');
  assert.equal(saved.length, 1);
  assert.equal(bank.lineFor(ball()), 'Zaid Ansari beats Aarav Nair all ends up.');
});
