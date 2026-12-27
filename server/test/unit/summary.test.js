import test from 'node:test';
import assert from 'node:assert/strict';
import { createSummaries, inningsFacts, isGroundedSummary, templateText } from '../../src/ai/summary.js';

const match = { id: 'm', cycle: 1, team_a: 'Krik Kings', team_b: 'Buzz Blazers', total_overs: 1 };
const ball = (o) => ({ cycle: 1, innings: 1, over: 0, batter: 'Aarav Nair', bowler: 'Zaid Ansari', runs_bat: 0, extras: 0, extra_type: null, is_legal: true, wicket: false, wicket_kind: null, dismissed: null, innings_end: false, target: null, ...o });
const first = [ball({ runs_bat: 4 }), ball({ runs_bat: 6 }), ball({ wicket: true, wicket_kind: 'bowled', dismissed: 'Aarav Nair' }), ball({ batter: 'Dev Malhotra', runs_bat: 1, innings_end: true })];

test('no summary while the innings is still being played', () => {
  assert.equal(inningsFacts(first.slice(0, 3), match, 1), null);
});

test('three highlights come straight from the balls', () => {
  const f = inningsFacts(first, match, 1);
  assert.equal(templateText(f), 'Krik Kings made 11/1 in 0.4 overs. Buzz Blazers need 12 to win.');
  assert.deepEqual(f.highlights, [
    'Aarav Nair top scored with 10 off 3 balls (1 four, 1 six).',
    'Zaid Ansari of Buzz Blazers took 1 wicket for 11 in 0.4 overs.',
    'Over 1 was the biggest, with 11 runs.',
  ]);
});

test('a finished chase names the winner', () => {
  const chase = [ball({ innings: 2, runs_bat: 6, target: 5, innings_end: true, batter: 'Rahul Verma', bowler: 'Neil Fernandes' })];
  assert.equal(inningsFacts([...first, ...chase], match, 2).result, 'Buzz Blazers won by 10 wickets.');
});

test('an AI line with an invented number is rejected', () => {
  const f = inningsFacts(first, match, 1);
  assert.equal(isGroundedSummary('Krik Kings reached 11 for 1, leaving Buzz Blazers 12 to get.', f), true);
  assert.equal(isGroundedSummary('Krik Kings smashed 50 runs in a huge innings.', f), false);
});

test('an AI summary may mention the target of a chase', () => {
  const chase = [ball({ innings: 2, runs_bat: 6, target: 5, innings_end: true, batter: 'Rahul Verma', bowler: 'Neil Fernandes' })];
  const f = inningsFacts([...first, ...chase], match, 2);
  assert.equal(isGroundedSummary(`Buzz Blazers chased down ${f.target} with Rahul Verma hitting 6.`, f), true);
});

test('a failed AI call is retried after a minute, at most three times', async () => {
  let calls = 0, clock = 0;
  const pool = { query: async () => ({ rows: first }) };
  const groq = { complete: async () => (++calls < 2 ? null : 'Krik Kings reached 11 for 1, leaving Buzz Blazers 12 to get.') };
  const summaries = createSummaries({ pool, groq, now: () => clock });
  assert.equal((await summaries(match))[0].source, 'template');
  assert.equal((await summaries(match))[0].source, 'template'); // too soon to ask again
  clock = 60_001;
  assert.equal((await summaries(match))[0].source, 'ai');
  clock = 500_000;
  await summaries(match);
  assert.equal(calls, 2); // a good answer is kept

  calls = 0; clock = 0;
  const down = createSummaries({ pool, groq: { complete: async () => { calls += 1; return null; } }, now: () => clock });
  for (let i = 0; i < 6; i++) { await down(match); clock += 60_001; }
  assert.equal(calls, 3);
});
