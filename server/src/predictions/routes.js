import { Router } from 'express';
import { HttpError, wrap } from '../util/errors.js';
import { getMatch } from '../matches/repo.js';
import { BUCKETS } from './scoring.js';
import { createPrediction, leaderboard, myPredictions, openOverFor } from './service.js';

export function predictionRoutes({ pool, auth }) {
  const r = Router({ mergeParams: true });
  const needMatch = async (id) => { const m = await getMatch(pool, id); if (!m) throw new HttpError(404, 'Match not found'); return m; };

  r.post('/:id/predictions', auth.requireAuth, wrap(async (req, res) => {
    const m = await needMatch(req.params.id);
    const { innings, over, bucket } = req.body || {};
    if (!Number.isInteger(innings) || ![1, 2].includes(innings)) throw new HttpError(400, 'innings must be 1 or 2');
    if (!Number.isInteger(over) || over < 0) throw new HttpError(400, 'over must be a non-negative integer');
    if (!BUCKETS.includes(bucket)) throw new HttpError(400, `bucket must be one of ${BUCKETS.join(', ')}`);
    res.status(201).json({ prediction: await createPrediction(pool, m, req.user, { innings, over, bucket }) });
  }));

  // What can I predict now, and what have I predicted this cycle?
  r.get('/:id/predictions/mine', auth.requireAuth, wrap(async (req, res) => {
    const m = await needMatch(req.params.id);
    res.json({ open: await openOverFor(pool, m), predictions: await myPredictions(pool, m.id, m.cycle, req.user.id) });
  }));

  r.get('/:id/leaderboard', auth.optionalAuth, wrap(async (req, res) => {
    await needMatch(req.params.id);
    const board = await leaderboard(pool, req.params.id);
    const me = req.user ? board.find((e) => e.userId === req.user.id) ?? null : null;
    res.json({ leaderboard: board, me });
  }));

  return r;
}
