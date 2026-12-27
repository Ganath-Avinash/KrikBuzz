// One plain sentence about where a match stands, from innings totals only.
export function matchStatus(match, innings) {
  const first = innings.find((i) => i.innings === 1);
  const second = innings.find((i) => i.innings === 2);
  if (second?.target) {
    const need = second.target - second.runs;
    const left = match.totalOvers * 6 - second.legalBalls;
    if (need <= 0) return `${match.teamB} win by ${10 - second.wickets} wicket${10 - second.wickets === 1 ? '' : 's'}`;
    if (left <= 0 || second.wickets >= 10) return need === 1 ? 'Match tied' : `${match.teamA} win by ${need - 1} run${need === 2 ? '' : 's'}`;
    return `${match.teamB} need ${need} from ${left} ball${left === 1 ? '' : 's'}`;
  }
  if (!first) return 'First ball coming up';
  const left = match.totalOvers * 6 - first.legalBalls;
  if (left <= 0 || first.wickets >= 10) return `${match.teamB} need ${first.runs + 1} to win`;
  return `${match.teamA} batting, ${left} ball${left === 1 ? '' : 's'} left`;
}

// The score to show next to a team: innings 1 belongs to team A, innings 2 to team B.
export const sideScore = (innings, side) => innings.find((i) => i.innings === side) ?? null;

export const battingSide = (innings) => (innings.length ? Math.max(...innings.map((i) => i.innings)) : null);

export const inningsList = (byNumber) => Object.entries(byNumber).map(([n, v]) => ({ ...v, innings: Number(n) }));
