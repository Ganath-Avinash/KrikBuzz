// Pure ball generator + state machine for the simulated matches. No DB, no timers.
// `advance` is the single source of truth for how a delivery changes the match state, so the
// simulator can rebuild its state after a restart by folding the stored balls through it.

import { catalogFor } from '../matches/catalog.js';

// Default squads (the demo match). Other matches carry their own in the catalog.
export const TEAMS = {
  1: ['Aarav Nair', 'Vihaan Rao', 'Kabir Sethi', 'Rohan Iyer', 'Ishaan Menon', 'Dev Malhotra', 'Arjun Pillai', 'Siddharth Bose', 'Yash Kulkarni', 'Neil Fernandes', 'Tanish Reddy'],
  2: ['Rahul Verma', 'Karthik Subbu', 'Manav Joshi', 'Aditya Shetty', 'Pranav Desai', 'Harsh Vora', 'Nikhil Chawla', 'Varun Gill', 'Sameer Khan', 'Omkar Patil', 'Zaid Ansari'],
};

export const BOWLERS_PER_TEAM = 5; // squad slots 6..10 bowl, rotating by over

export const squadFor = (battingInnings, matchId) => (catalogFor(matchId)?.squads ?? TEAMS)[battingInnings];
export const bowlingSquadFor = (battingInnings, matchId) => squadFor(battingInnings === 1 ? 2 : 1, matchId);
export const bowlerFor = (battingInnings, over, matchId) => {
  const sq = bowlingSquadFor(battingInnings, matchId);
  return sq[sq.length - 1 - (over % BOWLERS_PER_TEAM)];
};

export const initialState = (cycle = 1) => ({
  cycle, innings: 1, runs: 0, wickets: 0, legal: 0, over: 0, overLegal: 0,
  striker: 0, nonStriker: 1, next: 2, target: null, innings1Runs: 0,
});

// Outcome table, evaluated in order against a uniform random number.
const OUTCOMES = [
  { p: 0.04, kind: 'wide' },
  { p: 0.02, kind: 'noball' },
  { p: 0.06, kind: 'wicket' },
  { p: 0.01, kind: 'bye' },
  { p: 0.01, kind: 'legbye' },
  { p: 0.34, kind: 'runs', runs: 0 },
  { p: 0.29, kind: 'runs', runs: 1 },
  { p: 0.07, kind: 'runs', runs: 2 },
  { p: 0.01, kind: 'runs', runs: 3 },
  { p: 0.10, kind: 'runs', runs: 4 },
  { p: 0.05, kind: 'runs', runs: 6 },
];
const WICKET_KINDS = ['bowled', 'caught', 'caught', 'lbw', 'run out', 'stumped'];

// Sample the next delivery from the current state. `rng` returns [0,1).
export function nextDelivery(state, match, rng) {
  const squad = squadFor(state.innings, match.id);
  const batter = squad[state.striker];
  const bowler = bowlerFor(state.innings, state.over, match.id);
  const base = { batter, bowler, runs_bat: 0, extras: 0, extra_type: null, is_legal: true, wicket: false, wicket_kind: null, dismissed: null };

  let r = rng();
  let o = OUTCOMES[OUTCOMES.length - 1];
  for (const c of OUTCOMES) { if (r < c.p) { o = c; break; } r -= c.p; }

  switch (o.kind) {
    case 'wide': return { ...base, extras: 1, extra_type: 'wd', is_legal: false };
    case 'noball': return { ...base, extras: 1, extra_type: 'nb', is_legal: false, runs_bat: rng() < 0.5 ? 0 : [1, 4, 6][Math.floor(rng() * 3)] };
    case 'bye': return { ...base, extras: 1 + Math.floor(rng() * 2), extra_type: 'b' };
    case 'legbye': return { ...base, extras: 1, extra_type: 'lb' };
    case 'wicket': {
      const kind = WICKET_KINDS[Math.floor(rng() * WICKET_KINDS.length)];
      const nonStrikerOut = kind === 'run out' && rng() < 0.4;
      return { ...base, wicket: true, wicket_kind: kind, dismissed: nonStrikerOut ? squad[state.nonStriker] : batter };
    }
    default: return { ...base, runs_bat: o.runs };
  }
}

// Apply a delivery to the state. Returns { state, inningsEnd, ... } where `state` is ready for the
// next ball (already rolled into innings 2 or the next cycle when an innings ended).
export function advance(state, d, match) {
  const s = { ...state };
  const total = d.runs_bat + d.extras;
  s.runs += total;
  if (d.wicket) s.wickets += 1;
  if (d.is_legal) { s.legal += 1; s.overLegal += 1; }

  // Strike changes with odd runs actually run (bat runs, plus byes/leg-byes; not the penalty run on wd/nb).
  const run = d.runs_bat + (d.extra_type === 'b' || d.extra_type === 'lb' ? d.extras : 0) + (d.extra_type === 'wd' ? d.extras - 1 : 0);
  if (d.wicket) {
    const squad = squadFor(s.innings, match.id);
    const slot = d.dismissed === squad[s.nonStriker] ? 'nonStriker' : 'striker';
    s[slot] = s.next;
    s.next += 1;
  } else if (run % 2 === 1) {
    [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
  }
  if (d.is_legal && s.overLegal === 6) {
    s.over += 1; s.overLegal = 0;
    [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
  }

  const maxLegal = match.total_overs * 6;
  const allOut = s.wickets >= 10;
  const chased = s.innings === 2 && s.runs >= s.target;
  const inningsEnd = allOut || s.legal >= maxLegal || chased;
  const out = { ...s };
  if (inningsEnd) {
    if (s.innings === 1) {
      Object.assign(out, { innings: 2, runs: 0, wickets: 0, legal: 0, over: 0, overLegal: 0, striker: 0, nonStriker: 1, next: 2, target: s.runs + 1, innings1Runs: s.runs });
    } else {
      Object.assign(out, initialState(s.cycle + 1));
    }
  }
  return { state: out, inningsEnd, after: { runs: s.runs, wickets: s.wickets, legal: s.legal, over: state.over, ballInOver: s.overLegal === 0 && d.is_legal ? 6 : s.overLegal } };
}

// Rebuild state from stored balls of the current cycle (restart safety).
export function stateFromBalls(balls, match) {
  let state = initialState(match.cycle);
  for (const b of balls) state = advance(state, b, match).state;
  return state;
}
