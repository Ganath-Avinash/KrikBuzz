import test from 'node:test';
import assert from 'node:assert/strict';
import { createPush, validEndpoint, wicketPayload } from '../../src/push/service.js';
import { createPool } from '../../src/db/pool.js';
import { migrate } from '../../src/db/migrate.js';
import { seedDemoMatch } from '../../src/matches/repo.js';

const DB = process.env.TEST_DATABASE_URL || 'postgres://krik:krik@localhost:5432/krikbuzz_test';
const sub = (n) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh: 'p', auth: 'a' } });
const wicket = { matchId: 'demo', wicket: true, dismissed: 'A Batter', wicketKind: 'bowled', bowler: 'B Bowler', batter: 'A Batter', score: { runs: 50, wickets: 2, overs: '6.1' } };

test('endpoints must be https URLs on a browser push service', () => {
  assert.ok(validEndpoint('https://fcm.googleapis.com/fcm/send/x'));
  assert.ok(validEndpoint('https://updates.push.services.mozilla.com/wpush/v2/x'));
  assert.ok(!validEndpoint('http://fcm.googleapis.com/x'));
  assert.ok(!validEndpoint('https://evil.example.com/x'));
  assert.ok(!validEndpoint('https://googleapis.com.evil.example/x'));
  assert.ok(!validEndpoint('https://storage.googleapis.com/some-public-bucket/x')); // any *.googleapis.com name is not a push service
  assert.ok(!validEndpoint('https://googleapis.com/x'));
  assert.ok(!validEndpoint('not a url'));
});

test('payload names the dismissed batter, how, and the score', () => {
  const p = wicketPayload(wicket, { team_a: 'Krik Kings', team_b: 'Buzz Blazers' });
  assert.match(p.title, /Krik Kings v Buzz Blazers/);
  assert.match(p.body, /A Batter bowled, bowler B Bowler\. 50\/2 after 6\.1 overs/);
  assert.equal(p.url, '/match/demo');
});

test('wicket push: sent to matching subscribers only, dead ones are removed, off without keys', async () => {
  const pool = createPool(DB);
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;'); await migrate(pool); await seedDemoMatch(pool);
  const sent = [];
  const send = async (s, body) => { if (s.endpoint.endsWith('/dead')) throw Object.assign(new Error('gone'), { statusCode: 410 }); sent.push([s.endpoint, JSON.parse(body)]); };
  const keys = { vapidPublicKey: 'pub', vapidPrivateKey: 'priv', vapidSubject: 'mailto:a@b.co' };

  const off = createPush({ pool, config: {}, send });
  assert.equal(off.enabled, false); assert.equal(await off.notifyWicket(wicket), 0);

  const push = createPush({ pool, config: keys, send });
  await push.subscribe(sub('all'), null); await push.subscribe(sub('demo'), 'demo'); await push.subscribe(sub('other'), 'other-match'); await push.subscribe(sub('dead'), 'demo');
  assert.equal(await push.notifyWicket({ ...wicket, wicket: false }), 0);
  assert.equal(await push.notifyWicket(wicket), 2);
  assert.deepEqual(sent.map((s) => s[0]).sort(), [sub('all').endpoint, sub('demo').endpoint]);
  assert.equal((await pool.query('SELECT count(*)::int n FROM push_subscriptions')).rows[0].n, 3); // 'dead' pruned
  await push.unsubscribe(sub('all').endpoint);
  assert.equal((await pool.query('SELECT count(*)::int n FROM push_subscriptions')).rows[0].n, 2);
  await pool.end();
});

import { startTestServer } from '../helpers.js';
test('API: key is 404 without VAPID keys; subscribe is refused when disabled', async () => {
  const t = await startTestServer();
  try {
    assert.equal((await t.api('GET', '/api/push/key')).status, 404);
    assert.equal((await t.api('POST', '/api/push/subscribe', { body: { subscription: sub('x') } })).status, 404);
  } finally { await t.close?.(); }
});

import express from 'express';
import { pushRoutes } from '../../src/push/routes.js';
import { errorHandler } from '../../src/util/errors.js';
test('API with push enabled: validates the subscription, stores it, removes it', async () => {
  const pool = createPool(DB);
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;'); await migrate(pool); await seedDemoMatch(pool);
  const push = createPush({ pool, config: { vapidPublicKey: 'PUBKEY', vapidPrivateKey: 'priv', vapidSubject: 'mailto:a@b.co' }, send: async () => {} });
  const app = express(); app.use(express.json()); app.use('/api/push', pushRoutes({ pool, push })); app.use(errorHandler);
  const srv = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  const call = async (path, body) => { const r = await fetch(`http://127.0.0.1:${srv.address().port}/api/push${path}`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
  try {
    assert.deepEqual(await call('/key'), { status: 200, body: { publicKey: 'PUBKEY' } });
    assert.equal((await call('/subscribe', { subscription: { endpoint: 'https://evil.example.com/x', keys: { p256dh: 'p', auth: 'a' } } })).status, 400);
    assert.equal((await call('/subscribe', { subscription: { endpoint: sub('1').endpoint } })).status, 400);
    assert.equal((await call('/subscribe', { subscription: sub('1'), matchId: 'nope' })).status, 404);
    assert.equal((await call('/subscribe', { subscription: sub('1'), matchId: 'demo' })).status, 201);
    assert.equal((await pool.query('SELECT count(*)::int n FROM push_subscriptions')).rows[0].n, 1);
    assert.equal((await call('/unsubscribe', { endpoint: sub('1').endpoint })).status, 200);
    assert.equal((await pool.query('SELECT count(*)::int n FROM push_subscriptions')).rows[0].n, 0);
  } finally { srv.close(); await pool.end(); }
});
