import { ballsSince, getMatch } from '../matches/repo.js';
import { toBallDTO } from '../matches/dto.js';
import { matchChannel } from './bus.js';

const MAX_BUFFERED_BYTES = 1_000_000; // a client this far behind is dropped; it reconnects with `since`
const REPLAY_PAGE = 1000;

// Room-based fan-out. One bus subscription per active match (not per socket); each message is
// serialised ONCE and the same string is written to every socket.
export class Hub {
  constructor({ pool, bus }) {
    this.pool = pool;
    this.bus = bus;
    this.rooms = new Map(); // matchId -> { clients:Set<Client>, unsub }
  }

  get connectionCount() { let n = 0; for (const r of this.rooms.values()) n += r.clients.size; return n; }

  watching(matchId) { return this.rooms.has(matchId); }

  publish(matchId, message) { this.bus.publish(matchChannel(matchId), message); }

  #room(matchId) {
    let room = this.rooms.get(matchId);
    if (!room) {
      room = { clients: new Set(), unsub: null };
      room.unsub = this.bus.subscribe(matchChannel(matchId), (msg) => this.#fanout(room, msg));
      this.rooms.set(matchId, room);
    }
    return room;
  }

  #fanout(room, msg) {
    const data = JSON.stringify(msg); // once, not per client
    for (const c of room.clients) {
      if (c.mode === 'replaying') c.buffer.push(msg); // hold live messages until replay is done
      else this.#send(c, msg, data);
    }
  }

  #send(c, msg, data = JSON.stringify(msg)) {
    if (msg.type === 'ball') {
      if (msg.seq <= c.lastSeq) return; // already delivered during replay
      c.lastSeq = msg.seq;
    }
    if (c.ws.readyState !== 1) return;
    if (c.ws.bufferedAmount > MAX_BUFFERED_BYTES) { c.ws.terminate(); return; }
    c.ws.send(data);
  }

  // The reconnect protocol:
  //  1. join the room in "replaying" mode  -> live balls are buffered, not lost
  //  2. read & send every ball with seq > since, in order, from the database
  //  3. drain the buffer (skipping seq <= lastSeq, so no duplicates) and flip to "live" in the SAME tick
  // Because 1 happens before 2, a ball committed during the replay lands in the buffer; because
  // 3 is synchronous, nothing can slip in between the drain and the flip.
  async attach(ws, matchId, since) {
    const match = await getMatch(this.pool, matchId);
    if (!match) { ws.close(4404, 'unknown match'); return null; }

    // No `since` means "live only": skip replay and accept every ball from now on.
    const client = { ws, matchId, mode: since === null ? 'live' : 'replaying', buffer: [], lastSeq: since ?? 0 };
    const room = this.#room(matchId);
    room.clients.add(client);
    ws.on('close', () => this.#detach(client));
    ws.on('error', () => ws.terminate());

    if (since === null) return client;
    try {
      for (;;) {
        const rows = await ballsSince(this.pool, matchId, client.lastSeq, REPLAY_PAGE);
        for (const row of rows) this.#send(client, toBallDTO(row));
        if (rows.length < REPLAY_PAGE) break;
      }
    } catch (e) {
      console.error('replay failed', e.message);
      ws.close(1011, 'replay failed');
      return client;
    }
    const buffered = client.buffer;
    client.buffer = [];
    client.mode = 'live';
    for (const msg of buffered) this.#send(client, msg);
    return client;
  }

  #detach(client) {
    const room = this.rooms.get(client.matchId);
    if (!room) return;
    room.clients.delete(client);
    if (room.clients.size === 0) { room.unsub(); this.rooms.delete(client.matchId); }
  }

  closeAll() {
    for (const room of this.rooms.values()) for (const c of room.clients) c.ws.terminate();
  }
}
