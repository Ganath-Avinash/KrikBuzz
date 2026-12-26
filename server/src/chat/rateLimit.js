// Sliding-window limiter: at most `limit` hits per `windowMs` per key. In-memory (per instance);
// for multiple instances the same interface can be backed by Redis INCR/EXPIRE.
export class RateLimiter {
  constructor({ limit = 5, windowMs = 10_000, now = Date.now } = {}) {
    this.limit = limit; this.windowMs = windowMs; this.now = now;
    this.hits = new Map();
  }

  hit(key) {
    const t = this.now();
    const arr = (this.hits.get(key) ?? []).filter((x) => t - x < this.windowMs);
    if (arr.length >= this.limit) {
      this.hits.set(key, arr);
      return { ok: false, retryAfterMs: this.windowMs - (t - arr[0]) };
    }
    arr.push(t);
    this.hits.set(key, arr);
    return { ok: true, retryAfterMs: 0 };
  }

  sweep() { const t = this.now(); for (const [k, a] of this.hits) if (!a.some((x) => t - x < this.windowMs)) this.hits.delete(k); }
}
