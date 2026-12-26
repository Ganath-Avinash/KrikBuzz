import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { startTestServer } from '../helpers.js';

let t;
const tok = {};
before(async () => {
  t = await startTestServer();
  for (const n of ['a', 'b', 'c']) tok[n] = (await t.api('POST', '/api/auth/signup', { body: { email: `${n}@t.dev`, password: 'password123', name: `Fan ${n}` } })).body.token;
});
after(async () => { await t.close(); });
const chat = (who, text) => t.api('POST', '/api/matches/demo/chat', { token: tok[who], body: { text } });

test('auth + validation', async () => {
  assert.equal((await t.api('POST', '/api/matches/demo/chat', { body: { text: 'hi' } })).status, 401);
  assert.equal((await chat('a', '   ')).status, 400);
  assert.equal((await chat('a', 'x'.repeat(281))).status, 400);
  assert.equal((await t.api('POST', '/api/matches/nope/chat', { token: tok.a, body: { text: 'hi' } })).status, 404);
});

test('a clean message is stored and fanned out in real time to everyone in the match', async () => {
  const got = [];
  const ws = new WebSocket(t.wsUrl('matchId=demo'));
  ws.on('message', (d) => { const m = JSON.parse(d); if (m.type === 'chat') got.push(m); });
  await new Promise((r) => ws.on('open', r));
  const r = await chat('b', 'What a delivery!');
  assert.equal(r.status, 201);
  assert.equal(r.body.message.name, 'Fan b');
  await new Promise((r2) => setTimeout(r2, 150));
  assert.equal(got.length, 1);
  assert.equal(got[0].text, 'What a delivery!');
  ws.close();
  const hist = await t.api('GET', '/api/matches/demo/chat');
  assert.ok(hist.body.messages.some((m) => m.text === 'What a delivery!'));
});

test('abusive text -> 422 and is NOT stored or broadcast', async () => {
  const r = await chat('c', 'you are a stupid idiot');
  assert.equal(r.status, 422);
  const hist = (await t.api('GET', '/api/matches/demo/chat')).body.messages;
  assert.ok(!hist.some((m) => /idiot/.test(m.text)));
  const log = await t.pool.query("SELECT verdict FROM moderation_log WHERE text LIKE '%idiot%'");
  assert.equal(log.rows[0].verdict, 'block');
});

test('rate limit: 5 messages per 10 seconds, the 6th gets 429 with Retry-After', async () => {
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await chat('a', `message ${i}`)).status);
  assert.deepEqual(codes, [201, 201, 201, 201, 201, 429]);
  const res = await fetch(`${t.base}/api/matches/demo/chat`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${tok.a}` }, body: JSON.stringify({ text: 'again' }) });
  assert.equal(res.status, 429);
  assert.ok(Number(res.headers.get('retry-after')) >= 1);
  assert.equal((await chat('b', 'other users are unaffected')).status, 201);
});
