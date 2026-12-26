// Pure scoring logic. No DB, no clock, so it is trivially unit-testable.

export const oversText = (legalBalls) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
export const runRate = (runs, legalBalls) => (legalBalls ? Math.round((runs * 6 / legalBalls) * 100) / 100 : 0);

export const ballTotal = (b) => b.runs_bat + b.extras;

// Fold one delivery into running innings totals.
export function applyToTotals(t, b) {
  return {
    runs: t.runs + ballTotal(b),
    wickets: t.wickets + (b.wicket ? 1 : 0),
    legalBalls: t.legalBalls + (b.is_legal ? 1 : 0),
  };
}

export const scoreView = (runs, wickets, legalBalls) => ({
  runs, wickets, legalBalls, overs: oversText(legalBalls), runRate: runRate(runs, legalBalls),
});

// Full scorecard for one match cycle from its ordered balls.
export function buildScorecard(balls, match) {
  const innings = {};
  for (const b of balls) {
    const inn = (innings[b.innings] ??= {
      innings: b.innings, runs: 0, wickets: 0, legalBalls: 0, extras: 0, target: null,
      batters: new Map(), bowlers: new Map(), overRuns: new Map(), ended: false,
    });
    inn.runs += ballTotal(b);
    inn.extras += b.extras;
    inn.wickets += b.wicket ? 1 : 0;
    inn.legalBalls += b.is_legal ? 1 : 0;
    inn.target = b.target ?? inn.target;
    inn.ended = inn.ended || b.innings_end;
    inn.overRuns.set(b.over, (inn.overRuns.get(b.over) || 0) + ballTotal(b));

    // Batter credit: runs off the bat; balls faced exclude wides.
    const bat = inn.batters.get(b.batter) ?? { name: b.batter, runs: 0, balls: 0, fours: 0, sixes: 0, out: null };
    bat.runs += b.runs_bat;
    if (b.extra_type !== 'wd') bat.balls += 1; // every delivery except a wide is faced
    if (b.runs_bat === 4) bat.fours += 1;
    if (b.runs_bat === 6) bat.sixes += 1;
    inn.batters.set(b.batter, bat);
    if (b.wicket && b.dismissed) {
      const d = inn.batters.get(b.dismissed) ?? { name: b.dismissed, runs: 0, balls: 0, fours: 0, sixes: 0, out: null };
      d.out = b.wicket_kind;
      inn.batters.set(b.dismissed, d);
    }

    // Bowler: runs conceded exclude byes/leg-byes; wickets exclude run-outs.
    const bow = inn.bowlers.get(b.bowler) ?? { name: b.bowler, legalBalls: 0, runs: 0, wickets: 0 };
    bow.legalBalls += b.is_legal ? 1 : 0;
    bow.runs += b.extra_type === 'b' || b.extra_type === 'lb' ? 0 : ballTotal(b);
    if (b.wicket && b.wicket_kind !== 'run out') bow.wickets += 1;
    inn.bowlers.set(b.bowler, bow);
  }

  const teamBatting = (n) => (n === 1 ? match.team_a : match.team_b);
  const list = Object.values(innings).sort((a, b) => a.innings - b.innings).map((i) => ({
    innings: i.innings,
    battingTeam: teamBatting(i.innings),
    ...scoreView(i.runs, i.wickets, i.legalBalls),
    extras: i.extras,
    target: i.target,
    ended: i.ended,
    batters: [...i.batters.values()],
    bowlers: [...i.bowlers.values()].map((w) => ({ ...w, overs: oversText(w.legalBalls), economy: runRate(w.runs, w.legalBalls) })),
    overRuns: Object.fromEntries(i.overRuns),
  }));
  return { matchId: match.id, cycle: match.cycle, innings: list };
}
