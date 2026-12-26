import { InProcessBus } from './bus.js';
import { Hub } from './hub.js';
import { attachWebSocket } from './wsServer.js';

// One call wires: simulator -> bus -> hub -> sockets. Used by index.js and the tests.
export function setupRealtime(server, { pool, simulator, bus = new InProcessBus() }) {
  const hub = new Hub({ pool, bus });
  simulator.onBall((dto) => hub.publish(dto.matchId, dto));
  const ws = attachWebSocket(server, hub);
  return { hub, bus, ws };
}
