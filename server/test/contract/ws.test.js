import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { startTestServer } from '../helpers.js';

let t, admin;
before(async () => {
  t = await startTestServer();
  admin = (await t.api('POST', '/api/auth/login', { body: { email: 'admin@test.dev', password: 'admin-pass-123' } })).body.token;
});
after(async () => { await t.close(); });

// Test client: collects ball messages with receive timestamps.
function connect(qs) {
  const ws = new WebSocket(t.wsUrl(qs));
  const balls = [];
  const closed = new Promise((r) => ws.on('close', (code) => r(code)));
  ws.on('message', (d) => { const m = JSON.parse(d); if (m.type === 'ball') balls.push({ ...m, at: Date.now() }); });
  const open = new Promise((r, j) => { ws.on('open', r); ws.on('error', j); });
  return { ws, balls, open, closed };
}
const waitFor = async (cond, ms = 3000) => { const end = Date.now() + ms; while (!cond()) { if (Date.now() > end) throw new Error('timeout'); await new Promise((r) => setTimeout(r, 10)); } };
const simulate = (n) => t.api('POST', '/api/matches/demo/simulate', { token: admin, body: { balls: n } });

test('replay-then-live: since=0 delivers stored balls in order, then live ones', async () => {
  await simulate(8);
  const c = connect('matchId=demo&since=0');
  await c.open;
  await waitFor(() => c.balls.length >= 8);
  await simulate(2);
  await waitFor(() => c.balls.length >= 10);
  assert.deepEqual(c.balls.map((b) => b.seq), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  c.ws.close();
});

test('50 clients each receive every ball within 1 second', async () => {
  const clients = Array.from({ length: 50 }, () => connect('matchId=demo'));
  await Promise.all(clients.map((c) => c.open));
  await new Promise((r) => setTimeout(r, 100));
  const startSeq = (await t.api('GET', '/api/matches/demo/balls')).body.balls.at(-1).seq;
  const published = [];
  t.simulator.onBall((dto) => published.push({ seq: dto.seq, at: Date.now() }));
  await simulate(5);
  await waitFor(() => clients.every((c) => c.balls.length >= 5));
  for (const c of clients) {
    assert.deepEqual(c.balls.map((b) => b.seq), [1, 2, 3, 4, 5].map((i) => startSeq + i));
    for (const b of c.balls) {
      const p = published.find((x) => x.seq === b.seq);
      assert.ok(b.at - p.at < 1000, `ball ${b.seq} took ${b.at - p.at}ms`);
    }
  }
  clients.forEach((c) => c.ws.close());
});

test('reconnect with last seq gets exactly the missed balls, in order, no duplicates, then live', async () => {
  const first = connect('matchId=demo');
  await first.open;
  await simulate(3);
  await waitFor(() => first.balls.length >= 3);
  const last = first.balls.at(-1).seq;
  first.ws.terminate(); // network drop
  await first.closed;
  await simulate(6); // missed while offline

  // Reconnect while more balls are being produced concurrently: the hardest ordering case.
  const second = connect(`matchId=demo&since=${last}`);
  const burst = simulate(4);
  await second.open;
  await burst;
  await waitFor(() => second.balls.length >= 10);
  const seqs = second.balls.map((b) => b.seq);
  assert.equal(seqs[0], last + 1);
  seqs.forEach((s, i) => assert.equal(s, last + 1 + i), `seqs ${seqs}`);
  second.ws.close();
});

test('unknown match closes with 4404; missing/invalid params with 4400', async () => {
  assert.equal(await connect('matchId=nope&since=0').closed, 4404);
  assert.equal(await connect('since=0').closed, 4400);
  assert.equal(await connect('matchId=demo&since=abc').closed, 4400);
});

test('hub frees the room when the last client leaves', async () => {
  const c = connect('matchId=demo');
  await c.open;
  await waitFor(() => t.hub.connectionCount === 1);
  c.ws.close();
  await waitFor(() => t.hub.connectionCount === 0);
  assert.equal(t.hub.rooms.size, 0);
});
