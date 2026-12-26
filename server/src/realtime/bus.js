import { EventEmitter } from 'node:events';

// Pub/sub seam between "something happened" (a ball was stored, a chat message passed moderation)
// and "tell every socket in the room". Today: in-process. To scale across instances (G1), add a
// RedisBus with the same three methods; Hub and the publishers do not change.
export class InProcessBus {
  constructor() { this.ee = new EventEmitter(); this.ee.setMaxListeners(0); }
  publish(channel, message) { this.ee.emit(channel, message); }
  subscribe(channel, fn) { this.ee.on(channel, fn); return () => this.ee.off(channel, fn); }
}

export const matchChannel = (matchId) => `match:${matchId}`;
