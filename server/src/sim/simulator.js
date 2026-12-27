import { advance, nextDelivery, stateFromBalls } from './ballGenerator.js';
import { toBallDTO } from '../matches/dto.js';
import { cycleBalls } from '../matches/repo.js';

// Drives a match: one delivery per tick, stored with a gap-free seq, then handed to listeners.
// Order matters: INSERT + COMMIT first, publish second. Anything that misses a publish
// (crash, dropped socket) recovers through replay, because the DB is the source of truth.
export class Simulator {
  constructor({ pool, rng = Math.random, ballMs = 3000 }) {
    this.pool = pool;
    this.rng = rng;
    this.ballMs = ballMs;
    this.listeners = [];
    this.timers = new Map();
    this.queues = new Map(); // one chain per match: serialises its steps so seq stays gap-free
  }

  onBall(fn) { this.listeners.push(fn); }

  step(matchId) {
    const run = (this.queues.get(matchId) ?? Promise.resolve()).then(() => this.#step(matchId));
    this.queues.set(matchId, run.catch(() => {}));
    return run;
  }

  async #step(matchId) {
    const client = await this.pool.connect();
    let dto, saved;
    try {
      await client.query('BEGIN');
      const m = (await client.query('SELECT * FROM matches WHERE id=$1 FOR UPDATE', [matchId])).rows[0];
      if (!m) throw new Error(`unknown match ${matchId}`);
      // Rebuild state from stored balls each step: tiny (<=120 rows) and immune to drift/restarts.
      const state = stateFromBalls(await cycleBalls(client, matchId, m.cycle), m);
      const d = nextDelivery(state, m, this.rng);
      const res = advance(state, d, m);
      const seq = (await client.query('SELECT COALESCE(max(seq),0)+1 AS s FROM balls WHERE match_id=$1', [matchId])).rows[0].s;
      saved = (await client.query(
        `INSERT INTO balls(match_id,seq,cycle,innings,over,ball_in_over,batter,bowler,runs_bat,extras,extra_type,is_legal,
                           wicket,wicket_kind,dismissed,innings_end,inn_runs,inn_wickets,inn_legal,target)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) RETURNING *`,
        [matchId, seq, m.cycle, state.innings, state.over, res.after.ballInOver, d.batter, d.bowler, d.runs_bat, d.extras,
         d.extra_type, d.is_legal, d.wicket, d.wicket_kind, d.dismissed, res.inningsEnd,
         res.after.runs, res.after.wickets, res.after.legal, state.target])).rows[0];
      if (res.inningsEnd && state.innings === 2) {
        await client.query('UPDATE matches SET cycle = cycle + 1 WHERE id=$1', [matchId]); // next loop of this match
        // Extra matches only keep the loop that just finished, so they cannot fill the database. `demo` keeps everything.
        if (matchId !== 'demo') await client.query('DELETE FROM balls WHERE match_id=$1 AND cycle < $2', [matchId, m.cycle]);
      }
      await client.query('COMMIT');
      dto = toBallDTO(saved);
    } catch (e) {
      await client.query('ROLLBACK').catch(() => {});
      throw e;
    } finally {
      client.release();
    }
    for (const fn of this.listeners) {
      try { fn(dto, saved); } catch (e) { console.error('ball listener failed', e); }
    }
    return dto;
  }

  // Start the always-on loop for one match. setTimeout chain, not setInterval, so a slow DB
  // call can never cause overlapping ticks.
  start(matchId, ballMs = this.ballMs) {
    if (this.timers.has(matchId)) return;
    const tick = async () => {
      const started = Date.now();
      try { await this.step(matchId); } catch (e) { console.error('simulator step failed', e.message); }
      if (!this.timers.has(matchId)) return;
      this.timers.set(matchId, setTimeout(tick, Math.max(0, ballMs - (Date.now() - started))));
    };
    this.timers.set(matchId, setTimeout(tick, 0));
  }

  stop(matchId) {
    if (matchId) { clearTimeout(this.timers.get(matchId)); this.timers.delete(matchId); return; }
    for (const id of [...this.timers.keys()]) this.stop(id);
  }
}
