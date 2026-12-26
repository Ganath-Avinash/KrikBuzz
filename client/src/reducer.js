const MAX_BALLS = 60;

export const initial = { status: 'loading', error: null, match: null, cycle: 0, innings: {}, balls: [], commentary: {}, lastSeq: 0,
  conn: 'connecting', leaderboard: [], overResults: {}, chat: [], overTick: 0 };

function fromScorecard(sc) {
  const out = {};
  for (const i of sc.innings) out[i.innings] = { runs: i.runs, wickets: i.wickets, overs: i.overs, runRate: i.runRate, legalBalls: i.legalBalls, target: i.target };
  return out;
}

export function reducer(s, a) {
  switch (a.type) {
    case 'error': return { ...s, status: 'error', error: a.error };
    case 'snapshot': {
      const { match, scorecard, recent } = a.data;
      const commentary = {};
      for (const b of recent) if (b.commentary) commentary[b.seq] = b.commentary;
      return { ...s, status: 'ready', error: null, match, cycle: match.cycle, innings: fromScorecard(scorecard), balls: recent.slice().reverse(), commentary,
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
      return { ...s, cycle: b.cycle, innings, balls, lastSeq: b.seq, overTick: newOver ? s.overTick + 1 : s.overTick,
        commentary: b.commentary ? { ...s.commentary, [b.seq]: b.commentary } : s.commentary };
    }
    case 'commentary': return { ...s, commentary: { ...s.commentary, [a.msg.seq]: a.msg.text } };
    case 'leaderboard': return { ...s, leaderboard: a.leaderboard };
    case 'over_result': return { ...s, overResults: { ...s.overResults, [`${a.msg.innings}-${a.msg.over}`]: a.msg }, overTick: s.overTick + 1 };
    case 'chat_history': return { ...s, chat: a.messages };
    case 'chat': return s.chat.some((m) => m.id === a.msg.id) ? s : { ...s, chat: [...s.chat, a.msg].slice(-100) };
    case 'conn': return { ...s, conn: a.conn };
    default: return s;
  }
}

