import { Router } from 'express';
import { HttpError, wrap } from '../util/errors.js';
import { getMatch } from '../matches/repo.js';
import { matchChannel } from '../realtime/bus.js';
import { parseSeq } from '../util/validate.js';

const MAX_LEN = 280;

const toDTO = (r) => ({ id: Number(r.id), matchId: r.match_id, userId: r.user_id, name: r.name, text: r.text, createdAt: r.created_at.toISOString?.() ?? r.created_at });

export function chatRoutes({ pool, auth, bus, limiter, moderate }) {
  const r = Router();
  const needMatch = async (id) => { const m = await getMatch(pool, id); if (!m) throw new HttpError(404, 'Match not found'); return m; };

  r.get('/:id/chat', wrap(async (req, res) => {
    await needMatch(req.params.id);
    const after = parseSeq(req.query.after, 'after');
    const rows = (await pool.query(
      `SELECT * FROM (
         SELECT c.*, u.name FROM chat_messages c JOIN users u ON u.id=c.user_id
          WHERE c.match_id=$1 AND c.id > $2 ORDER BY c.id DESC LIMIT 50) t ORDER BY id ASC`,
      [req.params.id, after])).rows;
    res.json({ messages: rows.map(toDTO) });
  }));

  r.post('/:id/chat', auth.requireAuth, wrap(async (req, res) => {
    await needMatch(req.params.id);
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) throw new HttpError(400, 'text is required');
    if (text.length > MAX_LEN) throw new HttpError(400, `text must be at most ${MAX_LEN} characters`);

    // 1) rate limit first: cheap, and stops a spammer from burning LLM calls. Counts every attempt.
    const rl = limiter.hit(`${req.user.id}`);
    if (!rl.ok) {
      res.set('Retry-After', String(Math.ceil(rl.retryAfterMs / 1000)));
      throw new HttpError(429, 'Slow down: at most 5 messages per 10 seconds', { retryAfterMs: rl.retryAfterMs });
    }

    // 2) moderation
    const verdict = await moderate(text);
    await pool.query(
      'INSERT INTO moderation_log(match_id,user_id,text,verdict,reason,source) VALUES ($1,$2,$3,$4,$5,$6)',
      [req.params.id, req.user.id, text, verdict.allowed ? 'allow' : 'block', verdict.reason, verdict.source]);
    if (!verdict.allowed) throw new HttpError(422, 'Message blocked by moderation', { reason: verdict.reason });

    // 3) store, then fan out to the room
    const row = (await pool.query(
      'INSERT INTO chat_messages(match_id,user_id,text) VALUES ($1,$2,$3) RETURNING *', [req.params.id, req.user.id, text])).rows[0];
    const message = toDTO({ ...row, name: req.user.name });
    bus.publish(matchChannel(req.params.id), { type: 'chat', ...message });
    res.status(201).json({ message });
  }));

  return r;
}
