import test from 'node:test';
import assert from 'node:assert/strict';
import { isGrounded, templateCommentary } from '../../src/ai/commentary.js';

const ball = (o = {}) => ({
  seq: 7, over: 2, ball: 3, batter: 'Aarav Nair', bowler: 'Zaid Ansari', runs: 4, extras: 0, extraType: null,
  wicket: false, wicketKind: null, dismissed: null, score: { runs: 30, wickets: 1, overs: '2.3' }, ...o,
});

test('grounded: accepts a line using only ball facts', () => {
  assert.equal(isGrounded('FOUR! Aarav Nair finds the gap off Zaid Ansari.', ball()), true);
  assert.equal(isGrounded('Four runs, taking it to 30/1 after 2.3.', ball()), true);
});

test('grounded: rejects invented numbers, names, multi-line, hashtags and over-long text', () => {
  assert.equal(isGrounded('Aarav Nair hits his 50th boundary of the season.', ball()), false);
  assert.equal(isGrounded('Virat Kohli would have hit that harder.', ball()), false);
  assert.equal(isGrounded('Nice shot\nsecond line', ball()), false);
  assert.equal(isGrounded('Great shot #cricket', ball()), false);
  assert.equal(isGrounded('x'.repeat(200), ball()), false);
  assert.equal(isGrounded(null, ball()), false);
});

test('template commentary exists for every kind of delivery and passes its own guardrail', () => {
  const cases = [
    ball({ runs: 0 }), ball({ runs: 1 }), ball({ runs: 2 }), ball({ runs: 4 }), ball({ runs: 6 }),
    ball({ runs: 0, extras: 1, extraType: 'wd' }), ball({ runs: 0, extras: 1, extraType: 'nb' }), ball({ runs: 4, extras: 1, extraType: 'nb' }),
    ball({ runs: 0, extras: 2, extraType: 'b' }), ball({ runs: 0, extras: 1, extraType: 'lb' }),
    ball({ runs: 0, wicket: true, wicketKind: 'bowled', dismissed: 'Aarav Nair' }),
    ball({ runs: 0, wicket: true, wicketKind: 'run out', dismissed: 'Vihaan Rao' }),
  ];
  for (const seq of [1, 2]) for (const c of cases) {
    const t = templateCommentary({ ...c, seq });
    assert.ok(t && t.length < 160, t);
  }
});
