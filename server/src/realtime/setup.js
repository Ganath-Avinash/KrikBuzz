import { InProcessBus } from './bus.js';
import { Hub } from './hub.js';
import { attachWebSocket } from './wsServer.js';
import { createCommentary } from '../ai/commentary.js';
import { leaderboard, scoreOverIfComplete } from '../predictions/service.js';

// One call wires: simulator -> bus -> hub -> sockets. Used by index.js and the tests.
export function setupRealtime(server, { pool, simulator, groq, bank, commentaryMode, push = null, bus = new InProcessBus() }) {
  const hub = new Hub({ pool, bus });
  simulator.onBall((dto) => hub.publish(dto.matchId, dto));
  // AI commentary: fire-and-forget after the ball is already on the wire, so it can never delay the feed.
  const commentary = createCommentary({ pool, groq, publish: (id, m) => hub.publish(id, m),
    bank, mode: commentaryMode, isWatched: (matchId) => hub.watching(matchId) }); // no LLM calls for a match nobody has open
  simulator.onBall((dto, row) => commentary.enqueue(dto, row));

  // Wicket alerts to browsers that subscribed (web push). Fire-and-forget, like commentary.
  if (push) simulator.onBall((dto) => { if (dto.wicket) push.notifyWicket(dto).catch((e) => console.error('push failed', e.message)); });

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
  return { hub, bus, ws, commentary };
}
