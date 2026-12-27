import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from '../../src/matches/catalog.js';
import { advance, initialState, nextDelivery, squadFor } from '../../src/sim/ballGenerator.js';

test('every fixture has a unique id, demo comes first, and every player name is used once', () => {
  assert.equal(CATALOG[0].id, 'demo');
  assert.equal(new Set(CATALOG.map((m) => m.id)).size, CATALOG.length);
  const names = CATALOG.flatMap((m) => [...squadFor(1, m.id), ...squadFor(2, m.id)]);
  assert.equal(names.length, CATALOG.length * 22);
  assert.equal(new Set(names).size, names.length);
});

test('a whole loop of an extra match uses only its own players and returns to innings 1', () => {
  const m = CATALOG.find((x) => x.id === 'monsoon-thar');
  const match = { id: m.id, total_overs: m.totalOvers, cycle: 1 };
  const all = new Set([...m.squads[1], ...m.squads[2]]);
  let seed = 7;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let state = initialState(1);
  for (let i = 0; i < 200 && state.cycle === 1; i++) {
    const d = nextDelivery(state, match, rng);
    assert.ok(all.has(d.batter) && all.has(d.bowler), `${d.batter} / ${d.bowler}`);
    state = advance(state, d, match).state;
  }
  assert.equal(state.cycle, 2);
});
