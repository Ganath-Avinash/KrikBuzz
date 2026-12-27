import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from '../helpers.js';

let t, admin, fan;
before(async () => {
  t = await startTestServer();
  admin = (await t.api('POST', '/api/auth/login', { body: { email: 'admin@test.dev', password: 'admin-pass-123' } })).body.token;
  fan = (await t.api('POST', '/api/auth/signup', { body: { email: 'f@test.dev', password: 'password123', name: 'F' } })).body.token;
});
after(async () => { await t.close(); });

test('GET /api/matches lists the demo match', async () => {
  const r = await t.api('GET', '/api/matches');
  assert.equal(r.status, 200);
  assert.ok(r.body.matches.some((m) => m.id === 'demo' && m.status === 'live'));
});

test('simulate is admin only: 401 / 403 / 200', async () => {
  assert.equal((await t.api('POST', '/api/matches/demo/simulate')).status, 401);
  assert.equal((await t.api('POST', '/api/matches/demo/simulate', { token: fan })).status, 403);
  const ok = await t.api('POST', '/api/matches/demo/simulate', { token: admin, body: { balls: 3 } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.balls.length, 3);
});

test('simulate validates input and match id', async () => {
  assert.equal((await t.api('POST', '/api/matches/demo/simulate', { token: admin, body: { balls: 999 } })).status, 400);
  assert.equal((await t.api('POST', '/api/matches/nope/simulate', { token: admin })).status, 404);
});

test('balls have strictly increasing, gap-free seq and the ball message shape', async () => {
  await t.api('POST', '/api/matches/demo/simulate', { token: admin, body: { balls: 30 } });
  const { status, body } = await t.api('GET', '/api/matches/demo/balls?since=0');
  assert.equal(status, 200);
  const seqs = body.balls.map((b) => b.seq);
  assert.ok(seqs.length >= 33);
  seqs.forEach((s, i) => assert.equal(s, i + 1));
  const b = body.balls[0];
  for (const k of ['type', 'seq', 'innings', 'over', 'ball', 'batter', 'bowler', 'runs', 'extras', 'legal', 'wicket', 'score']) assert.ok(k in b, k);
  assert.equal(b.type, 'ball');
});

test('since=N returns exactly the balls after N', async () => {
  const all = (await t.api('GET', '/api/matches/demo/balls')).body.balls;
  const r = await t.api('GET', '/api/matches/demo/balls?since=10');
  assert.deepEqual(r.body.balls.map((b) => b.seq), all.slice(10).map((b) => b.seq));
  assert.deepEqual((await t.api('GET', `/api/matches/demo/balls?since=${all.length}`)).body.balls, []);
});

test('bad since -> 400, unknown match -> 404', async () => {
  assert.equal((await t.api('GET', '/api/matches/demo/balls?since=abc')).status, 400);
  assert.equal((await t.api('GET', '/api/matches/demo/balls?since=-1')).status, 400);
  assert.equal((await t.api('GET', '/api/matches/nope/balls')).status, 404);
});

test('scoreboard is correct to the ball: matches a recount from raw balls', async () => {
  const snap = (await t.api('GET', '/api/matches/demo')).body;
  const balls = (await t.api('GET', '/api/matches/demo/balls')).body.balls.filter((b) => b.cycle === snap.match.cycle);
  for (const inn of snap.scorecard.innings) {
    const bs = balls.filter((b) => b.innings === inn.innings);
    assert.equal(inn.runs, bs.reduce((a, b) => a + b.totalRuns, 0));
    assert.equal(inn.wickets, bs.filter((b) => b.wicket).length);
    assert.equal(inn.legalBalls, bs.filter((b) => b.legal).length);
    assert.equal(inn.overs, `${Math.floor(inn.legalBalls / 6)}.${inn.legalBalls % 6}`);
    assert.equal(bs.at(-1).score.runs, inn.runs);
  }
});

test('the background loop keeps producing balls without gaps', async () => {
  const before = (await t.api('GET', '/api/matches/demo/balls')).body.balls.length;
  t.simulator.start('demo');
  await new Promise((r) => setTimeout(r, 400));
  t.simulator.stop('demo');
  await new Promise((r) => setTimeout(r, 100));
  const after = (await t.api('GET', '/api/matches/demo/balls')).body.balls;
  assert.ok(after.length > before + 5);
  after.forEach((b, i) => assert.equal(b.seq, i + 1));
});

test('extra matches: the list carries a live summary, and finished loops are pruned except for demo', async () => {
  const { seedMatches } = await import('../../src/matches/repo.js');
  await seedMatches(t.pool);
  const id = 'monsoon-thar';
  let n = 0;
  const cycle = async () => (await t.pool.query('SELECT cycle FROM matches WHERE id=$1', [id])).rows[0].cycle;
  while ((await cycle()) < 3 && n++ < 400) await t.simulator.step(id);
  await t.simulator.step(id);
  const loops = (await t.pool.query('SELECT DISTINCT cycle FROM balls WHERE match_id=$1 ORDER BY cycle', [id])).rows.map((r) => r.cycle);
  assert.deepEqual(loops, [2, 3]);
  const r = await t.api('GET', '/api/matches');
  assert.equal(r.status, 200);
  assert.equal(r.body.matches.length, 4);
  const m = r.body.matches.find((x) => x.id === id);
  assert.equal(m.competition, 'Blast 5');
  assert.equal(m.live.innings[0].innings, 1);
  assert.equal(m.live.recent.length, 1);
});

test('innings summary appears once an innings has ended, with three highlights', async () => {
  const { seedMatches } = await import('../../src/matches/repo.js');
  await seedMatches(t.pool);
  const id = 'coastal-valley';
  assert.deepEqual((await t.api('GET', `/api/matches/${id}/summary`)).body, { summaries: [] });
  let ended = false;
  while (!ended) ended = (await t.simulator.step(id)).inningsEnd;
  const r = await t.api('GET', `/api/matches/${id}/summary`);
  assert.equal(r.status, 200);
  assert.equal(r.body.summaries.length, 1);
  assert.equal(r.body.summaries[0].highlights.length, 3);
  assert.equal(r.body.summaries[0].source, 'template'); // no LLM key in tests
  assert.equal((await t.api('GET', '/api/matches/nope/summary')).status, 404);
});
