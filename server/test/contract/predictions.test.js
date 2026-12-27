import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { startTestServer } from '../helpers.js';
import { bucketOf, pointsFor } from '../../src/predictions/scoring.js';

let t, admin;
const users = {};
before(async () => {
  t = await startTestServer();
  admin = (await t.api('POST', '/api/auth/login', { body: { email: 'admin@test.dev', password: 'admin-pass-123' } })).body.token;
  for (const n of ['a', 'b', 'c']) {
    const r = await t.api('POST', '/api/auth/signup', { body: { email: `${n}@test.dev`, password: 'password123', name: `Fan ${n.toUpperCase()}` } });
    users[n] = r.body.token;
  }
});
after(async () => { await t.close(); });

const predict = (who, body) => t.api('POST', '/api/matches/demo/predictions', { token: users[who], body });
const simulate = (n = 1) => t.api('POST', '/api/matches/demo/simulate', { token: admin, body: { balls: n } });

test('validation and auth', async () => {
  assert.equal((await t.api('POST', '/api/matches/demo/predictions', { body: { innings: 1, over: 0, bucket: '0-5' } })).status, 401);
  assert.equal((await predict('a', { innings: 1, over: 0, bucket: '7-9' })).status, 400);
  assert.equal((await predict('a', { innings: 3, over: 0, bucket: '0-5' })).status, 400);
  assert.equal((await predict('a', { innings: 1, over: 'x', bucket: '0-5' })).status, 400);
  assert.equal((await predict('a', { innings: 1, over: 99, bucket: '0-5' })).status, 400);
});

test('one prediction per fan per over; duplicates -> 409; only the next over is open', async () => {
  assert.equal((await predict('a', { innings: 1, over: 0, bucket: '0-5' })).status, 201);
  assert.equal((await predict('a', { innings: 1, over: 0, bucket: '11+' })).status, 409);
  assert.equal((await predict('a', { innings: 1, over: 1, bucket: '6-10' })).status, 423);
  assert.equal((await predict('a', { innings: 2, over: 0, bucket: '6-10' })).status, 423);
});

test('concurrent duplicate submissions create exactly one prediction', async () => {
  const rs = await Promise.all(Array.from({ length: 6 }, () => predict('b', { innings: 1, over: 0, bucket: '6-10' })));
  assert.equal(rs.filter((r) => r.status === 201).length, 1);
  assert.equal(rs.filter((r) => r.status === 409).length, 5);
});

test('scoring: 10 / 3 / 0 after the over, leaderboard ordered, over_result + leaderboard pushed over WS', async () => {
  // Over 0 predictions: a=0-5 (already placed), b=6-10 (already placed), c takes the third bucket.
  assert.equal((await predict('c', { innings: 1, over: 0, bucket: '11+' })).status, 201);

  const msgs = [];
  const ws = new WebSocket(t.wsUrl('matchId=demo'));
  ws.on('message', (d) => msgs.push(JSON.parse(d)));
  await new Promise((r) => ws.on('open', r));

  // Bowl until over 0 is complete (6 legal balls).
  for (let i = 0; i < 20; i++) {
    const b = (await simulate(1)).body.balls[0];
    if (b.over > 0 || (b.legal && b.ball === 6)) break;
  }
  await new Promise((r) => setTimeout(r, 300));

  const balls = (await t.api('GET', '/api/matches/demo/balls')).body.balls.filter((b) => b.innings === 1 && b.over === 0);
  const actual = bucketOf(balls.reduce((s, b) => s + b.totalRuns, 0));

  const lb = (await t.api('GET', '/api/matches/demo/leaderboard', { token: users.a })).body;
  const byName = Object.fromEntries(lb.leaderboard.map((e) => [e.name, e]));
  assert.equal(byName['Fan A'].points, pointsFor('0-5', actual));
  assert.equal(byName['Fan C'].points, pointsFor('11+', actual));
  assert.equal(byName['Fan B'].points, pointsFor('6-10', actual));
  const pts = lb.leaderboard.map((e) => e.points);
  assert.deepEqual(pts, [...pts].sort((x, y) => y - x));
  assert.deepEqual(lb.leaderboard.map((e) => e.rank), [1, 2, 3]);
  assert.ok(lb.me);

  assert.ok(msgs.some((m) => m.type === 'over_result' && m.over === 0 && m.bucket === actual));
  assert.ok(msgs.some((m) => m.type === 'leaderboard'));
  ws.close();
});

test('locked once the over has started (423); scoring is idempotent', async () => {
  const r = await predict('c', { innings: 1, over: 0, bucket: '0-5' });
  assert.equal(r.status, 423);
  const before = (await t.api('GET', '/api/matches/demo/leaderboard')).body.leaderboard;
  const { scoreOverIfComplete } = await import('../../src/predictions/service.js');
  const balls = (await t.api('GET', '/api/matches/demo/balls')).body.balls;
  const last = balls.find((b) => b.legal && b.ball === 6 && b.over === 0);
  assert.equal(await scoreOverIfComplete(t.pool, last), null); // second scoring is a no-op
  assert.deepEqual((await t.api('GET', '/api/matches/demo/leaderboard')).body.leaderboard, before);
});

test('mine returns the open over and my picks; unscored picks are pending (null points)', async () => {
  // Over 0 is done, so over 1 is now the next one.
  assert.equal((await predict('a', { innings: 1, over: 1, bucket: '6-10' })).status, 201);
  const r = await t.api('GET', '/api/matches/demo/predictions/mine', { token: users.a });
  assert.equal(r.status, 200);
  assert.ok(r.body.open && Number.isInteger(r.body.open.over));
  assert.ok(r.body.predictions.some((p) => p.over === 1 && p.points === null));
});

test('while an over is being bowled only the one after it is open, including the first over of the chase', async () => {
  await simulate(1); // over 1 is now under way
  assert.equal((await predict('c', { innings: 1, over: 1, bucket: '0-5' })).status, 423);
  assert.equal((await predict('c', { innings: 1, over: 3, bucket: '0-5' })).status, 423);
  assert.equal((await predict('c', { innings: 1, over: 2, bucket: '0-5' })).status, 201);
  await t.pool.query("UPDATE matches SET total_overs=2 WHERE id='demo'"); // make over 1 the last one
  assert.equal((await predict('b', { innings: 2, over: 0, bucket: '6-10' })).status, 201);
});
