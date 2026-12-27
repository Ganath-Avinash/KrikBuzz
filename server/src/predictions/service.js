import { bucketOf, pointsFor } from './scoring.js';
import { HttpError } from '../util/errors.js';

export const openOverFor = async (db, match) => {
  // The next over that has not started yet in the current cycle.
  const { rows } = await db.query(
    `SELECT innings, over, bool_or(true) AS any FROM balls WHERE match_id=$1 AND cycle=$2
      GROUP BY innings, over ORDER BY innings DESC, over DESC LIMIT 1`, [match.id, match.cycle]);
  if (!rows.length) return { innings: 1, over: 0 };
  const last = rows[0];
  const ended = (await db.query(`SELECT 1 FROM balls WHERE match_id=$1 AND cycle=$2 AND innings=$3 AND innings_end`, [match.id, match.cycle, last.innings])).rowCount > 0;
  if (ended) return last.innings === 1 ? { innings: 2, over: 0 } : null;
  const next = last.over + 1;
  if (next < match.total_overs) return { innings: last.innings, over: next };
  // During the last over of the first innings, the next over is the first one of the chase.
  return last.innings === 1 ? { innings: 2, over: 0 } : null;
};

// Creates a prediction. The match row is locked FOR SHARE: the simulator holds FOR UPDATE while
// inserting a ball, so "has this over started?" cannot change between our check and our insert.
export async function createPrediction(pool, match, user, { innings, over, bucket }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const m = (await client.query('SELECT * FROM matches WHERE id=$1 FOR SHARE', [match.id])).rows[0];
    if (over >= m.total_overs) throw new HttpError(400, `over must be between 0 and ${m.total_overs - 1}`);
    const started = await client.query(
      'SELECT 1 FROM balls WHERE match_id=$1 AND cycle=$2 AND innings=$3 AND over=$4 LIMIT 1', [m.id, m.cycle, innings, over]);
    const inningsDone = (await client.query(
      'SELECT 1 FROM balls WHERE match_id=$1 AND cycle=$2 AND innings=$3 AND innings_end LIMIT 1', [m.id, m.cycle, innings])).rowCount > 0;
    if (started.rowCount || inningsDone) throw new HttpError(423, 'Predictions for this over are locked (the over has started)', { locked: true });
    // Only the very next over is open: not the one being bowled, and nothing further ahead.
    const open = await openOverFor(client, m);
    if (!open || open.innings !== innings || open.over !== over) {
      throw new HttpError(423, 'Only the next over is open for predictions', { locked: true });
    }
    try {
      const { rows } = await client.query(
        `INSERT INTO predictions(user_id,match_id,cycle,innings,over,bucket) VALUES ($1,$2,$3,$4,$5,$6)
         RETURNING id, match_id AS "matchId", cycle, innings, over, bucket, points, created_at AS "createdAt"`,
        [user.id, m.id, m.cycle, innings, over, bucket]);
      await client.query('COMMIT');
      return rows[0];
    } catch (e) {
      if (e.code === '23505') throw new HttpError(409, 'You already predicted this over');
      throw e;
    }
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export async function myPredictions(db, matchId, cycle, userId) {
  return (await db.query(
    `SELECT innings, over, bucket, points, cycle FROM predictions
      WHERE match_id=$1 AND user_id=$2 AND cycle=$3 ORDER BY innings, over`, [matchId, userId, cycle])).rows;
}

export async function leaderboard(db, matchId, limit = 50) {
  const { rows } = await db.query(
    `SELECT u.id AS "userId", u.name, COALESCE(SUM(p.points),0)::int AS points,
            COUNT(p.points) FILTER (WHERE p.points = 10)::int AS correct,
            COUNT(p.points)::int AS scored
       FROM predictions p JOIN users u ON u.id = p.user_id
      WHERE p.match_id=$1
      GROUP BY u.id, u.name
      ORDER BY points DESC, correct DESC, MIN(p.created_at) ASC, u.id ASC
      LIMIT $2`, [matchId, limit]);
  return rows.map((r, i) => ({ rank: i + 1, ...r }));
}

// Called after a ball is stored. If that ball completed an over (6th legal ball) or ended the
// innings mid-over, score the over exactly once. Returns the result or null.
export async function scoreOverIfComplete(pool, ball) {
  const complete = (ball.legal && ball.ball === 6) || ball.inningsEnd;
  if (!complete) return null;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT COALESCE(SUM(runs_bat + extras),0)::int AS runs FROM balls
        WHERE match_id=$1 AND cycle=$2 AND innings=$3 AND over=$4`, [ball.matchId, ball.cycle, ball.innings, ball.over]);
    const runs = rows[0].runs;
    const bucket = bucketOf(runs);
    const ins = await client.query(
      `INSERT INTO over_results(match_id,cycle,innings,over,runs,bucket) VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT DO NOTHING`, [ball.matchId, ball.cycle, ball.innings, ball.over, runs, bucket]);
    if (!ins.rowCount) { await client.query('ROLLBACK'); return null; } // already scored
    const preds = (await client.query(
      `SELECT id, bucket FROM predictions WHERE match_id=$1 AND cycle=$2 AND innings=$3 AND over=$4 AND points IS NULL`,
      [ball.matchId, ball.cycle, ball.innings, ball.over])).rows;
    for (const p of preds) await client.query('UPDATE predictions SET points=$1 WHERE id=$2', [pointsFor(p.bucket, bucket), p.id]);
    await client.query('COMMIT');
    return { matchId: ball.matchId, cycle: ball.cycle, innings: ball.innings, over: ball.over, runs, bucket, scoredPredictions: preds.length };
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
