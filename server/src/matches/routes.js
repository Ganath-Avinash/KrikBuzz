import { Router } from 'express';
import { HttpError, wrap } from '../util/errors.js';
import { ballsSince, cycleBalls, getMatch, lastSeq, listMatches, recentBalls } from './repo.js';
import { buildScorecard } from './scorecard.js';
import { toBallDTO, toMatchDTO } from './dto.js';
import { openOverFor } from '../predictions/service.js';

export function matchRoutes({ pool, auth, simulator }) {
  const r = Router();

  r.get('/', wrap(async (_req, res) => {
    const rows = await listMatches(pool);
    res.json({ matches: rows.map((m) => toMatchDTO(m, m.last_seq)) });
  }));

  const needMatch = async (id) => {
    const m = await getMatch(pool, id);
    if (!m) throw new HttpError(404, 'Match not found');
    return m;
  };

  // Snapshot for first paint: match info, full scorecard of the current cycle, latest balls.
  r.get('/:id', wrap(async (req, res) => {
    const m = await needMatch(req.params.id);
    const [balls, recent, seq] = await Promise.all([cycleBalls(pool, m.id, m.cycle), recentBalls(pool, m.id), lastSeq(pool, m.id)]);
    res.json({ match: toMatchDTO(m, seq), scorecard: buildScorecard(balls, m), recent: recent.map(toBallDTO), openOver: await openOverFor(pool, m) });
  }));

  // Replay: every ball strictly after `since`, in seq order.
  r.get('/:id/balls', wrap(async (req, res) => {
    await needMatch(req.params.id);
    const raw = req.query.since ?? '0';
    const since = Number(raw);
    if (!Number.isInteger(since) || since < 0) throw new HttpError(400, '`since` must be a non-negative integer');
    const rows = await ballsSince(pool, req.params.id, since);
    res.json({ balls: rows.map(toBallDTO) });
  }));

  // Admin only: force N deliveries now (default 1, max 30). Goes through the same pipeline as the loop.
  r.post('/:id/simulate', ...auth.requireRole('admin'), wrap(async (req, res) => {
    await needMatch(req.params.id);
    const n = req.body?.balls === undefined ? 1 : Number(req.body.balls);
    if (!Number.isInteger(n) || n < 1 || n > 30) throw new HttpError(400, '`balls` must be an integer from 1 to 30');
    const balls = [];
    for (let i = 0; i < n; i++) balls.push(await simulator.step(req.params.id));
    res.json({ balls });
  }));

  return r;
}
