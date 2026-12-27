// All SQL for matches/balls lives here so routes and the simulator stay thin.

import { CATALOG } from './catalog.js';

export const BALL_COLS = `b.*`;

export async function getMatch(db, id) {
  return (await db.query('SELECT * FROM matches WHERE id=$1', [id])).rows[0] || null;
}

export async function listMatches(db) {
  return (await db.query(
    `SELECT m.*, COALESCE((SELECT max(seq) FROM balls WHERE match_id=m.id),0) AS last_seq
       FROM matches m ORDER BY m.created_at`)).rows;
}

// What a match card needs: the current loop's score per innings and the last six balls of every match.
export async function liveSummaries(db) {
  const [scores, recent] = await Promise.all([
    db.query(
      `SELECT DISTINCT ON (b.match_id, b.innings) b.match_id, b.innings, b.inn_runs, b.inn_wickets, b.inn_legal, b.target
         FROM balls b JOIN matches m ON m.id=b.match_id AND m.cycle=b.cycle
        ORDER BY b.match_id, b.innings, b.seq DESC`),
    db.query(
      `SELECT r.* FROM matches m CROSS JOIN LATERAL (
         SELECT match_id, seq, runs_bat, extras, extra_type, wicket FROM balls
          WHERE match_id=m.id AND cycle=m.cycle ORDER BY seq DESC LIMIT 6) r
        ORDER BY r.match_id, r.seq`),
  ]);
  const out = new Map();
  const of = (id) => out.get(id) ?? out.set(id, { innings: [], recent: [] }).get(id);
  for (const row of scores.rows) of(row.match_id).innings.push(row);
  for (const row of recent.rows) of(row.match_id).recent.push(row);
  return out;
}

export async function lastSeq(db, matchId) {
  return (await db.query('SELECT COALESCE(max(seq),0) AS s FROM balls WHERE match_id=$1', [matchId])).rows[0].s;
}

// Every ball with seq > since, in order. Capped so one request cannot pull an unbounded table.
export async function ballsSince(db, matchId, since, limit = 5000) {
  return (await db.query(
    `SELECT b.*, c.text AS commentary
       FROM balls b LEFT JOIN commentary c ON c.ball_id = b.id
      WHERE b.match_id=$1 AND b.seq > $2 ORDER BY b.seq ASC LIMIT $3`, [matchId, since, limit])).rows;
}

export async function cycleBalls(db, matchId, cycle) {
  return (await db.query(
    `SELECT b.*, c.text AS commentary
       FROM balls b LEFT JOIN commentary c ON c.ball_id = b.id
      WHERE b.match_id=$1 AND b.cycle=$2 ORDER BY b.seq ASC`, [matchId, cycle])).rows;
}

export async function recentBalls(db, matchId, n = 12) {
  const rows = (await db.query(
    `SELECT b.*, c.text AS commentary
       FROM balls b LEFT JOIN commentary c ON c.ball_id = b.id
      WHERE b.match_id=$1 ORDER BY b.seq DESC LIMIT $2`, [matchId, n])).rows;
  return rows.reverse();
}

async function insertMatch(pool, m) {
  await pool.query(
    `INSERT INTO matches(id,title,team_a,team_b,total_overs) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING`,
    [m.id, m.title, m.teamA, m.teamB, m.totalOvers]);
}

export const seedDemoMatch = (pool) => insertMatch(pool, CATALOG[0]);

export async function seedMatches(pool) {
  for (const m of CATALOG) await insertMatch(pool, m);
}
