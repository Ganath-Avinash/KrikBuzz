import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { startTestServer } from '../helpers.js';

let t, fan;
before(async () => {
  t = await startTestServer();
  fan = (await t.api('POST', '/api/auth/signup', { body: { email: 'sec@test.dev', password: 'password123', name: 'Sec' } })).body;
});
after(async () => { await t.close(); });

test('cursors that overflow the database column give 400, never 500 (REST and WS)', async () => {
  for (const q of ['1e30', '99999999999999', '-1', '1.5', 'abc', '0x10']) {
    assert.equal((await t.api('GET', `/api/matches/demo/balls?since=${q}`)).status, 400, `since=${q}`);
    assert.equal((await t.api('GET', `/api/matches/demo/chat?after=${q}`)).status, 400, `after=${q}`);
  }
  const code = await new Promise((resolve) => {
    const ws = new WebSocket(t.wsUrl('matchId=demo&since=1e30'));
    ws.onclose = (e) => resolve(e.code);
  });
  assert.equal(code, 4400);
});

test('NUL bytes in any text field give 400, never 500', async () => {
  const bad = 'x\u0000y';
  assert.equal((await t.api('POST', '/api/auth/signup', { body: { email: 'n@test.dev', password: 'password123', name: bad } })).status, 400);
  assert.equal((await t.api('POST', '/api/auth/signup', { body: { email: `n${bad}@test.dev`, password: 'password123', name: 'N' } })).status, 400);
  assert.equal((await t.api('POST', '/api/matches/demo/chat', { token: fan.token, body: { text: bad } })).status, 400);
  assert.equal((await t.api('POST', '/api/matches/demo/ask', { body: { question: bad } })).status, 400);
});

test('hardening headers are set and nothing leaks the framework', async () => {
  const res = await fetch(`${t.base}/api/health`);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('x-powered-by'), null);
});

test('tokens: alg=none, wrong secret, forged admin role and deleted users are all rejected', async () => {
  const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: 1, role: 'admin' })).toString('base64url')}.`;
  assert.equal((await t.api('GET', '/api/auth/me', { token: none })).status, 401);
  const wrong = jwt.sign({ sub: 1, role: 'admin' }, 'not-the-secret');
  assert.equal((await t.api('GET', '/api/auth/me', { token: wrong })).status, 401);
  const hs512 = jwt.sign({ sub: fan.user.id, role: 'admin' }, 'test-secret', { algorithm: 'HS512' });
  assert.equal((await t.api('GET', '/api/auth/me', { token: hs512 })).status, 401);
  // A validly signed token that CLAIMS admin is still just a fan: the role comes from the database.
  const claim = jwt.sign({ sub: fan.user.id, role: 'admin' }, 'test-secret');
  assert.equal((await t.api('POST', '/api/matches/demo/simulate', { token: claim })).status, 403);
  await t.pool.query('DELETE FROM users WHERE id=$1', [fan.user.id]);
  assert.equal((await t.api('GET', '/api/auth/me', { token: fan.token })).status, 401);
});

test('login brute force: repeated failures for one account get 429, other accounts and valid logins are unaffected', async () => {
  await t.api('POST', '/api/auth/signup', { body: { email: 'victim@test.dev', password: 'password123', name: 'V' } });
  let last;
  for (let i = 0; i < 11; i++) last = await t.api('POST', '/api/auth/login', { body: { email: 'victim@test.dev', password: `wrong-${i}` } });
  assert.equal(last.status, 429);
  // even the right password is refused while the account+IP is locked: that is the point of the lock
  assert.equal((await t.api('POST', '/api/auth/login', { body: { email: 'victim@test.dev', password: 'password123' } })).status, 429);
  // a different account from the same address still works
  const ok = await t.api('POST', '/api/auth/login', { body: { email: 'admin@test.dev', password: 'admin-pass-123' } });
  assert.equal(ok.status, 200);
});

test('successful logins never count against the limit', async () => {
  await t.api('POST', '/api/auth/signup', { body: { email: 'busy@test.dev', password: 'password123', name: 'B' } });
  for (let i = 0; i < 15; i++) {
    assert.equal((await t.api('POST', '/api/auth/login', { body: { email: 'busy@test.dev', password: 'password123' } })).status, 200);
  }
});

test('simulate is throttled so a shared admin login cannot flood the demo match', async () => {
  const admin = (await t.api('POST', '/api/auth/login', { body: { email: 'admin@test.dev', password: 'admin-pass-123' } })).body.token;
  const codes = [];
  for (let i = 0; i < 12; i++) codes.push((await t.api('POST', '/api/matches/demo/simulate', { token: admin, body: { balls: 1 } })).status);
  assert.deepEqual(codes.slice(0, 10), Array(10).fill(200));
  assert.equal(codes[10], 429);
});

test('malformed bodies never crash a route', async () => {
  for (const body of ['"str"', '[1,2]', 'null', '123']) {
    for (const path of ['/api/auth/login', '/api/auth/signup', '/api/matches/demo/ask']) {
      const res = await fetch(t.base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
      assert.ok([400, 401].includes(res.status), `${path} ${body} -> ${res.status}`);
    }
  }
  const res = await fetch(`${t.base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad' });
  assert.equal(res.status, 400);
  const big = await fetch(`${t.base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'a@b.co', password: 'x'.repeat(20_000) }) });
  assert.equal(big.status, 413);
});

test('limits key on CF-Connecting-IP when present (Render sits behind Cloudflare)', async () => {
  await t.api('POST', '/api/auth/signup', { body: { email: 'cf@test.dev', password: 'password123', name: 'CF' } });
  const login = (ip, password) => fetch(`${t.base}/api/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
    body: JSON.stringify({ email: 'cf@test.dev', password }),
  }).then((r) => r.status);
  for (let i = 0; i < 10; i++) assert.equal(await login('203.0.113.7', `bad${i}`), 401);
  assert.equal(await login('203.0.113.7', 'bad-again'), 429);
  assert.equal(await login('203.0.113.8', 'password123'), 200); // another visitor is unaffected
  assert.equal(await login('not-an-ip', 'password123'), 200); // junk header falls back to req.ip
});

test('a flood of wrong passwords from one address never locks the account for anyone else', async () => {
  await t.api('POST', '/api/auth/signup', { body: { email: 'target@test.dev', password: 'password123', name: 'T' } });
  const login = (ip, password) => fetch(`${t.base}/api/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
    body: JSON.stringify({ email: 'target@test.dev', password }),
  }).then((r) => r.status);
  for (let i = 0; i < 40; i++) await login(`198.51.100.${i + 1}`, 'wrong'); // 40 different attackers, one failure each
  for (let i = 0; i < 11; i++) await login('198.51.100.200', 'wrong'); // one noisy attacker gets locked
  assert.equal(await login('198.51.100.200', 'wrong'), 429);
  assert.equal(await login('192.0.2.50', 'password123'), 200); // the real owner, elsewhere, still gets in
});
