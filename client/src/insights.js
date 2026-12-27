// Match insights computed from stored ball data only. Nothing here is estimated or predicted:
// every sentence is a fact the scorecard already holds, so it can never invent a number.

const oversText = (legalBalls) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

export function currentInnings(state) {
  const keys = Object.keys(state.innings).map(Number);
  return state.balls[0]?.innings ?? (keys.length ? Math.max(...keys) : 1);
}

export function takeaways(state) {
  const n = currentInnings(state);
  const inn = state.innings[n];
  const pl = state.players[n];
  if (!inn || !pl) return [];
  const { match } = state;
  const out = [];
  const team = n === 1 ? match.teamA : match.teamB;
  out.push(`${team} are ${inn.runs}/${inn.wickets} after ${inn.overs} overs, scoring at ${inn.runRate.toFixed(2)} an over.`);

  if (n === 2 && inn.target) {
    const need = Math.max(0, inn.target - inn.runs);
    const left = match.totalOvers * 6 - (inn.legalBalls ?? 0);
    if (need === 0) out.push(`${team} have reached the target of ${inn.target}.`);
    else if (left > 0) out.push(`${team} need ${need} from ${left} ball${left === 1 ? '' : 's'}, a required rate of ${((need * 6) / left).toFixed(2)} against ${inn.runRate.toFixed(2)} so far.`);
  }

  const batters = Object.values(pl.batters);
  const top = batters.slice().sort((a, b) => b.runs - a.runs)[0];
  if (top && top.runs > 0) out.push(`${top.name} leads the batting with ${top.runs} off ${top.balls}.`);

  const fours = batters.reduce((s, b) => s + b.fours, 0);
  const sixes = batters.reduce((s, b) => s + b.sixes, 0);
  if (fours + sixes > 0) out.push(`${fours} four${fours === 1 ? '' : 's'} and ${sixes} six${sixes === 1 ? '' : 'es'} so far this innings.`);

  const bowlers = Object.values(pl.bowlers).filter((w) => w.legalBalls > 0);
  const best = bowlers.slice().sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
  if (best) out.push(`${best.name} has ${best.wickets} wicket${best.wickets === 1 ? '' : 's'} for ${best.runs} in ${oversText(best.legalBalls)} overs.`);
  return out;
}

// Runs per over for the chart. `overRuns` keys are 0-based over indexes.
export function overSeries(state) {
  const pl = state.players[currentInnings(state)];
  if (!pl) return [];
  return Object.entries(pl.overRuns).map(([o, runs]) => ({ over: Number(o) + 1, runs })).sort((a, b) => a.over - b.over);
}

// Wickets, sixes and fours from the recent balls the client holds, newest first.
export function keyMoments(state, limit = 8) {
  return state.balls.filter((b) => b.wicket || b.runs === 6 || b.runs === 4).slice(0, limit).map((b) => ({
    seq: b.seq,
    at: `${b.over}.${b.ball}`,
    kind: b.wicket ? 'wicket' : b.runs === 6 ? 'six' : 'four',
    text: b.wicket ? `${b.dismissed} ${b.wicketKind}, bowled by ${b.bowler}` : `${b.batter} hits ${b.runs === 6 ? 'a six' : 'a four'} off ${b.bowler}`,
    score: `${b.score.runs}/${b.score.wickets}`,
  }));
}

// Prediction accuracy and simple milestones, from the fan's own scored predictions.
export function predictionStats(predictions) {
  const scored = predictions.filter((p) => p.points !== null);
  const hits = scored.filter((p) => p.points === 10).length;
  const near = scored.filter((p) => p.points === 3).length;
  const accuracy = scored.length ? Math.round((hits / scored.length) * 100) : null;
  const milestones = [
    { id: 'first', label: 'First prediction', done: predictions.length >= 1 },
    { id: 'hit', label: 'First right bucket', done: hits >= 1 },
    { id: 'five', label: 'Five predictions', done: predictions.length >= 5 },
    { id: 'streak', label: 'Two right buckets in a row', done: scored.some((p, i) => i > 0 && p.points === 10 && scored[i - 1].points === 10) },
  ];
  return { scored: scored.length, hits, near, accuracy, milestones };
}
