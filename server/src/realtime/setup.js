import { InProcessBus } from './bus.js';
import { Hub } from './hub.js';
import { attachWebSocket } from './wsServer.js';
import { leaderboard, scoreOverIfComplete } from '../predictions/service.js';

// One call wires: simulator -> bus -> hub -> sockets. Used by index.js and the tests.
export function setupRealtime(server, { pool, simulator, bus = new InProcessBus() }) {
  const hub = new Hub({ pool, bus });
  simulator.onBall((dto) => hub.publish(dto.matchId, dto));
  // After each stored ball: if it closed an over, score predictions and push the new standings.
  simulator.onBall(async (dto) => {
    try {
      const result = await scoreOverIfComplete(pool, dto);
      if (!result) return;
      hub.publish(dto.matchId, { type: 'over_result', ...result });
      hub.publish(dto.matchId, { type: 'leaderboard', matchId: dto.matchId, leaderboard: await leaderboard(pool, dto.matchId, 20) });
    } catch (e) { console.error('over scoring failed', e.message); }
  });
  const ws = attachWebSocket(server, hub);
  return { hub, bus, ws };
}
