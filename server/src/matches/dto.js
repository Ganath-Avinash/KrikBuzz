import { oversText, runRate } from './scorecard.js';
import { catalogFor } from './catalog.js';

// The one wire format for a delivery: used by REST replay AND the WebSocket "ball" message,
// so a client cannot tell (or care) which path a ball arrived on.
export function toBallDTO(row) {
  const total = row.runs_bat + row.extras;
  return {
    type: 'ball',
    seq: row.seq,
    matchId: row.match_id,
    cycle: row.cycle,
    innings: row.innings,
    over: row.over,                 // 0-based over index
    ball: row.ball_in_over,         // legal balls bowled in the over, including this one
    batter: row.batter,
    bowler: row.bowler,
    runs: row.runs_bat,
    extras: row.extras,
    extraType: row.extra_type,
    totalRuns: total,
    legal: row.is_legal,
    wicket: row.wicket,
    wicketKind: row.wicket_kind,
    dismissed: row.dismissed,
    inningsEnd: row.innings_end,
    target: row.target,
    score: {
      runs: row.inn_runs,
      wickets: row.inn_wickets,
      legalBalls: row.inn_legal,
      overs: oversText(row.inn_legal),
      runRate: runRate(row.inn_runs, row.inn_legal),
    },
    commentary: row.commentary ?? null,
    ts: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

export const toMatchDTO = (m, lastSeq = 0) => ({
  id: m.id, title: m.title, teamA: m.team_a, teamB: m.team_b,
  totalOvers: m.total_overs, status: m.status, cycle: m.cycle, lastSeq,
  competition: catalogFor(m.id)?.competition ?? null,
});

// Extra field on the match list so a card can show the score without loading every ball.
export const toLiveDTO = (summary) => ({
  innings: (summary?.innings ?? []).map((r) => ({
    innings: r.innings, runs: r.inn_runs, wickets: r.inn_wickets, legalBalls: r.inn_legal, overs: oversText(r.inn_legal), target: r.target,
  })),
  recent: (summary?.recent ?? []).map((r) => ({
    seq: r.seq, runs: r.runs_bat, totalRuns: r.runs_bat + r.extras, extraType: r.extra_type, wicket: r.wicket,
  })),
});
