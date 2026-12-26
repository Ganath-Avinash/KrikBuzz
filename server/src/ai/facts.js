import { buildScorecard } from '../matches/scorecard.js';
import { cycleBalls, getMatch } from '../matches/repo.js';
import { leaderboard } from '../predictions/service.js';

// Everything "Ask the match" is allowed to know, read straight from the database.
export async function loadFacts(pool, matchId) {
  const match = await getMatch(pool, matchId);
  const balls = await cycleBalls(pool, matchId, match.cycle);
  const sc = buildScorecard(balls, match);
  const last = balls.at(-1) ?? null;
  const board = await leaderboard(pool, matchId, 5);

  // Runs per completed/ongoing over of the current innings (for "last over" questions).
  const current = sc.innings.at(-1) ?? null;
  let lastOver = null;
  if (current) {
    const overs = Object.keys(current.overRuns).map(Number).sort((a, b) => a - b);
    const latest = overs.at(-1);
    const done = last && last.is_legal && last.ball_in_over === 6 && last.over === latest;
    const useOver = done || overs.length < 2 ? latest : overs.at(-2);
    lastOver = { over: useOver + 1, runs: current.overRuns[useOver], complete: useOver !== latest || done };
  }
  return { match, scorecard: sc, last, current, lastOver, leaderboard: board, ballCount: balls.length };
}
