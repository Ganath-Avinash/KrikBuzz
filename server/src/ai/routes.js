import { Router } from 'express';
import { HttpError, wrap } from '../util/errors.js';
import { getMatch } from '../matches/repo.js';
import { RateLimiter } from '../chat/rateLimit.js';
import { clientIp } from '../util/clientIp.js';
import { createAsk } from './ask.js';

export function askRoutes({ pool, auth, groq }) {
  const r = Router();
  const ask = createAsk({ pool, groq });
  const limiter = new RateLimiter({ limit: 30, windowMs: 60_000 });
  setInterval(() => limiter.sweep(), 60_000).unref();

  r.post('/:id/ask', auth.optionalAuth, wrap(async (req, res) => {
    if (!(await getMatch(pool, req.params.id))) throw new HttpError(404, 'Match not found');
    const q = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!q) throw new HttpError(400, 'question is required');
    if (q.length > 300) throw new HttpError(400, 'question must be at most 300 characters');
    const rl = limiter.hit(req.user ? `u${req.user.id}` : `ip${clientIp(req)}`);
    if (!rl.ok) { res.set('Retry-After', String(Math.ceil(rl.retryAfterMs / 1000))); throw new HttpError(429, 'Too many questions, try again shortly'); }
    const { answer } = await ask(req.params.id, q);
    res.json({ answer });
  }));
  return r;
}
