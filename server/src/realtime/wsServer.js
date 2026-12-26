import { WebSocketServer } from 'ws';
import { MAX_SEQ } from '../util/validate.js';

const HEARTBEAT_MS = 25_000;

// Attaches a WebSocket endpoint at /ws to an existing HTTP server.
export function attachWebSocket(server, hub) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048 });

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname !== '/ws') { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => onConnection(ws, url, hub));
  });

  // Keep-alive: hosts like Render drop idle sockets, and half-dead mobile connections linger.
  const timer = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) { ws.terminate(); continue; }
      ws.isAlive = false;
      ws.ping();
    }
  }, HEARTBEAT_MS);
  wss.on('close', () => clearInterval(timer));
  return { wss, close: () => { clearInterval(timer); hub.closeAll(); wss.close(); } };
}

function onConnection(ws, url, hub) {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', (data) => { // the only client message we accept is an application-level ping
    try { if (JSON.parse(data).type === 'ping') ws.send('{"type":"pong"}'); } catch { /* ignore junk */ }
  });

  const matchId = url.searchParams.get('matchId');
  const sinceRaw = url.searchParams.get('since');
  const since = sinceRaw === null || sinceRaw === '' ? null : Number(sinceRaw);
  if (!matchId) return ws.close(4400, 'matchId required');
  if (since !== null && (!Number.isInteger(since) || since < 0 || since > MAX_SEQ)) return ws.close(4400, 'bad since');

  hub.attach(ws, matchId, since).catch((e) => { console.error(e); ws.close(1011); });
}
