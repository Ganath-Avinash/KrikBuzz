import { Router } from 'express';
import { HttpError, wrap } from '../util/errors.js';
import { getMatch } from '../matches/repo.js';
import { validEndpoint } from './service.js';
import { RateLimiter } from '../chat/rateLimit.js';
import { clientIp } from '../util/clientIp.js';

// Wicket alerts need no login: a push subscription is a device, not an account.
export function pushRoutes({ pool, push }) {
  const r = Router();
  const limiter = new RateLimiter({ limit: 10, windowMs: 60_000 });
  setInterval(() => limiter.sweep(), 60_000).unref();
  const guard = (req) => { if (!limiter.hit(clientIp(req)).ok) throw new HttpError(429, 'Too many requests'); };

  r.get('/key', (_req, res) => {
    if (!push.enabled) return res.status(404).json({ error: 'Push notifications are not enabled' });
    res.json({ publicKey: push.publicKey });
  });

  r.post('/subscribe', wrap(async (req, res) => {
    guard(req);
    if (!push.enabled) throw new HttpError(404, 'Push notifications are not enabled');
    const { subscription: s, matchId } = req.body ?? {};
    if (!s || typeof s.endpoint !== 'string' || !validEndpoint(s.endpoint) || typeof s.keys?.p256dh !== 'string' || typeof s.keys?.auth !== 'string'
      || s.keys.p256dh.length > 200 || s.keys.auth.length > 100) throw new HttpError(400, 'Invalid push subscription');
    if (matchId != null) {
      if (typeof matchId !== 'string' || !(await getMatch(pool, matchId))) throw new HttpError(404, 'Match not found');
    }
    if (!(await push.subscribe(s, matchId))) throw new HttpError(503, 'Too many subscribers right now');
    res.status(201).json({ ok: true });
  }));

  r.post('/unsubscribe', wrap(async (req, res) => {
    guard(req);
    const { endpoint } = req.body ?? {};
    if (typeof endpoint !== 'string' || endpoint.length > 600) throw new HttpError(400, 'Invalid endpoint');
    await push.unsubscribe(endpoint);
    res.json({ ok: true });
  }));
  return r;
}
