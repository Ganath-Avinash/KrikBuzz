const MAX_BALLS = 60;

export const initial = { status: 'loading', error: null, match: null, cycle: 0, innings: {}, balls: [], commentary: {}, lastSeq: 0,
  conn: 'connecting', leaderboard: [], overResults: {}, chat: [], overTick: 0, players: {}, resume: null };

function fromScorecard(sc) {
  const out = {};
  for (const i of sc.innings) out[i.innings] = { runs: i.runs, wickets: i.wickets, overs: i.overs, runRate: i.runRate, legalBalls: i.legalBalls, target: i.target };
  return out;
}

const RESUME_WINDOW_MS = 2500; // balls that arrive this soon after a reconnect are the replayed ("missed") ones

function playersFromScorecard(sc) {
  const out = {};
  for (const i of sc.innings) {
    out[i.innings] = {
      batters: Object.fromEntries((i.batters ?? []).map((b) => [b.name, b])),
      bowlers: Object.fromEntries((i.bowlers ?? []).map((w) => [w.name, w])),
      overRuns: { ...(i.overRuns ?? {}) },
    };
  }
  return out;
}

// Mirrors server/src/matches/scorecard.js so batter and bowler figures stay live between snapshots.
export function applyBall(players, b) {
  const cur = players[b.innings] ?? { batters: {}, bowlers: {}, overRuns: {} };
  const bat = { name: b.batter, runs: 0, balls: 0, fours: 0, sixes: 0, out: null, ...cur.batters[b.batter] };
  bat.runs += b.runs;
  if (b.extraType !== 'wd') bat.balls += 1;
  if (b.runs === 4) bat.fours += 1;
  if (b.runs === 6) bat.sixes += 1;
  const batters = { ...cur.batters, [b.batter]: bat };
  if (b.wicket && b.dismissed) batters[b.dismissed] = { name: b.dismissed, runs: 0, balls: 0, fours: 0, sixes: 0, ...batters[b.dismissed], out: b.wicketKind };
  const bow = { name: b.bowler, legalBalls: 0, runs: 0, wickets: 0, ...cur.bowlers[b.bowler] };
  if (b.legal) bow.legalBalls += 1;
  if (b.extraType !== 'b' && b.extraType !== 'lb') bow.runs += b.totalRuns;
  if (b.wicket && b.wicketKind !== 'run out') bow.wickets += 1;
  return { ...players, [b.innings]: { batters, bowlers: { ...cur.bowlers, [b.bowler]: bow }, overRuns: { ...cur.overRuns, [b.over]: (cur.overRuns[b.over] || 0) + b.totalRuns } } };
}

export function reducer(s, a) {
  switch (a.type) {
    case 'error': return { ...s, status: 'error', error: a.error };
    case 'snapshot': {
      const { match, scorecard, recent } = a.data;
      const commentary = {};
      for (const b of recent) if (b.commentary) commentary[b.seq] = b.commentary;
      return { ...s, status: 'ready', error: null, match, cycle: match.cycle, innings: fromScorecard(scorecard), players: playersFromScorecard(scorecard), balls: recent.slice().reverse(), commentary,
        lastSeq: Math.max(s.lastSeq, match.lastSeq), overTick: s.overTick + 1 };
    }
    case 'ball': {
      const b = a.ball;
      if (b.seq <= s.lastSeq) return s; // duplicate or stale: replay is idempotent on the client too
      const reset = b.cycle !== s.cycle && s.cycle !== 0;
      const prevInn = reset ? {} : s.innings;
      const innings = { ...prevInn, [b.innings]: { ...b.score, target: b.target ?? prevInn[b.innings]?.target ?? null } };
      const balls = [b, ...(reset ? [] : s.balls)].slice(0, MAX_BALLS);
      const newOver = !s.balls[0] || s.balls[0].over !== b.over || s.balls[0].innings !== b.innings || reset;
      const missed = s.resume && (a.at ?? 0) - s.resume.at < RESUME_WINDOW_MS ? { ...s.resume, balls: [...s.resume.balls, b] } : s.resume;
      return { ...s, cycle: b.cycle, innings, balls, lastSeq: b.seq, players: applyBall(reset ? {} : s.players, b), resume: missed, overTick: newOver ? s.overTick + 1 : s.overTick,
        commentary: b.commentary ? { ...s.commentary, [b.seq]: b.commentary } : s.commentary };
    }
    case 'commentary': return { ...s, commentary: { ...s.commentary, [a.msg.seq]: a.msg.text } };
    case 'leaderboard': return { ...s, leaderboard: a.leaderboard };
    case 'over_result': return { ...s, overResults: { ...s.overResults, [`${a.msg.innings}-${a.msg.over}`]: a.msg }, overTick: s.overTick + 1 };
    case 'chat_history': return { ...s, chat: a.messages };
    case 'chat': return s.chat.some((m) => m.id === a.msg.id) ? s : { ...s, chat: [...s.chat, a.msg].slice(-100) };
    case 'resume': return { ...s, resume: { from: a.from, at: a.at, balls: [] } };
    case 'resume_clear': return { ...s, resume: null };
    case 'conn': return { ...s, conn: a.conn };
    default: return s;
  }
}

