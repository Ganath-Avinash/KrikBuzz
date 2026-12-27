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

// Same three methods over Redis pub/sub, so several API instances share one live feed: a ball stored by the
// instance that runs the simulator reaches sockets on every instance. Everything goes through Redis, even for
// subscribers on the publishing instance, so a message is delivered exactly once per instance.
export class RedisBus {
  constructor(redisUrl, { Redis, prefix = 'krikbuzz:' } = {}) {
    this.prefix = prefix;
    this.handlers = new Map(); // channel -> Set<fn>
    this.Redis = Redis;
    this.pub = new Redis(redisUrl, { lazyConnect: false, maxRetriesPerRequest: 2 });
    this.sub = new Redis(redisUrl, { maxRetriesPerRequest: null }); // a subscriber connection must keep retrying
    for (const c of [this.pub, this.sub]) c.on('error', (e) => console.error('redis error', e.message));
    this.sub.on('message', (ch, raw) => {
      const set = this.handlers.get(ch.slice(prefix.length));
      if (!set) return;
      let msg; try { msg = JSON.parse(raw); } catch { return; }
      for (const fn of [...set]) fn(msg);
    });
  }

  publish(channel, message) { this.pub.publish(this.prefix + channel, JSON.stringify(message)).catch((e) => console.error('redis publish failed', e.message)); }

  subscribe(channel, fn) {
    let set = this.handlers.get(channel);
    if (!set) { set = new Set(); this.handlers.set(channel, set); this.sub.subscribe(this.prefix + channel).catch((e) => console.error('redis subscribe failed', e.message)); }
    set.add(fn);
    return () => {
      set.delete(fn);
      if (!set.size) { this.handlers.delete(channel); this.sub.unsubscribe(this.prefix + channel).catch(() => {}); }
    };
  }

  async close() { await Promise.allSettled([this.pub.quit(), this.sub.quit()]); }
}

// REDIS_URL set -> Redis bus; otherwise the in-process one. `Redis` is injectable so tests need no import side effects.
export async function createBus(redisUrl) {
  if (!redisUrl) return new InProcessBus();
  const { default: Redis } = await import('ioredis');
  return new RedisBus(redisUrl, { Redis });
}
