import { MATCH_ID } from '../config.js';

const battingTeam = (match, innings) => (innings === 1 ? match.teamA : match.teamB);

export default function Scoreboard({ state }) {
  const { match, innings, balls } = state;
  const current = balls[0]?.innings ?? Math.max(...Object.keys(innings).map(Number), 1);
  const cur = innings[current];
  const other = innings[current === 2 ? 1 : 2];
  const need = current === 2 && cur?.target ? Math.max(0, cur.target - cur.runs) : null;
  const left = cur ? match.totalOvers * 6 - (cur.legalBalls ?? 0) : 0;

  return (
    <section className="card scoreboard" aria-labelledby="sb-title">
      <p className="eyebrow" id="sb-title">{match.title}</p>
      {cur ? (
        <>
          <p className="team">{battingTeam(match, current)} <span className="muted">batting</span></p>
          <p className="score" aria-label={`${cur.runs} runs for ${cur.wickets} wickets`}>
            <span className="runs">{cur.runs}</span><span className="slash">/</span><span className="wkts">{cur.wickets}</span>
          </p>
          <dl className="stats">
            <div><dt>Overs</dt><dd>{cur.overs}<span className="muted"> / {match.totalOvers}</span></dd></div>
            <div><dt>Run rate</dt><dd>{cur.runRate.toFixed(2)}</dd></div>
            {cur.target ? <div><dt>Target</dt><dd>{cur.target}</dd></div> : null}
          </dl>
          {need !== null && (
            <p className="chase" role="status">{need === 0 ? 'Target reached!' : `Need ${need} runs from ${left} balls`}</p>
          )}
          {other && current === 2 && (
            <p className="muted small">{battingTeam(match, 1)} scored {other.runs}/{other.wickets} ({other.overs} ov)</p>
          )}
        </>
      ) : (
        <p className="muted">Waiting for the first ball…</p>
      )}
    </section>
  );
}
