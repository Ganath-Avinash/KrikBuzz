// All SQL for matches/balls lives here so routes and the simulator stay thin.

export const BALL_COLS = `b.*`;

export async function getMatch(db, id) {
  return (await db.query('SELECT * FROM matches WHERE id=$1', [id])).rows[0] || null;
}

export async function listMatches(db) {
  return (await db.query(
    `SELECT m.*, COALESCE((SELECT max(seq) FROM balls WHERE match_id=m.id),0) AS last_seq
       FROM matches m ORDER BY m.created_at`)).rows;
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

export async function seedDemoMatch(pool) {
  await pool.query(
    `INSERT INTO matches(id,title,team_a,team_b,total_overs) VALUES
     ('demo','Krik Kings vs Buzz Blazers (Live Demo)','Krik Kings','Buzz Blazers',10)
     ON CONFLICT (id) DO NOTHING`);
}
