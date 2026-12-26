import { Chip, Skeleton } from './Bits.jsx';

const battingTeam = (match, innings) => (innings === 1 ? match.teamA : match.teamB);

// The scorebug: used big on the match centre and compact in the landing hero. Same live data either way.
export default function Scoreboard({ state, compact = false, headingId = 'sb-title' }) {
  const { match, innings, balls, status } = state;
  if (status !== 'ready') return <section className="bug card"><Skeleton lines={3} label="Loading the live score" /></section>;
  const current = balls[0]?.innings ?? Math.max(...Object.keys(innings).map(Number), 1);
  const cur = innings[current];
  const other = innings[current === 2 ? 1 : 2];
  const need = current === 2 && cur?.target ? Math.max(0, cur.target - cur.runs) : null;
  const left = cur ? match.totalOvers * 6 - (cur.legalBalls ?? 0) : 0;
  const first = balls[0];
  const thisOver = first ? balls.filter((b) => b.over === first.over && b.innings === first.innings && b.cycle === first.cycle).reverse() : [];

  return (
    <section className={`bug card ${compact ? 'compact' : ''}`} aria-labelledby={headingId}>
      <p className="eyebrow" id={headingId}><span className="dot" aria-hidden="true" />{match.title}</p>
      {cur ? (
        <>
          <p className="bug-team">{battingTeam(match, current)} <span className="muted">batting · innings {current}</span></p>
          <p className="score" aria-label={`${cur.runs} runs for ${cur.wickets} wickets`}>
            <span className="runs">{cur.runs}</span><span className="slash">/</span><span className="wkts">{cur.wickets}</span>
          </p>
          <dl className="stats">
            <div><dt>Overs</dt><dd>{cur.overs}<span className="muted"> / {match.totalOvers}</span></dd></div>
            <div><dt>Run rate</dt><dd>{cur.runRate.toFixed(2)}</dd></div>
            {cur.target ? <div><dt>Target</dt><dd>{cur.target}</dd></div> : null}
          </dl>
          {need !== null && <p className="chase" role="status">{need === 0 ? 'Target reached' : `Need ${need} from ${left} balls`}</p>}
          {other && current === 2 && <p className="muted sm-text">{battingTeam(match, 1)} {other.runs}/{other.wickets} ({other.overs} ov)</p>}
          {thisOver.length > 0 && (
            <div className="over-row">
              <span className="eyebrow">Over {first.over + 1}</span>
              <ol className="chips" aria-label={`Balls so far in over ${first.over + 1}`}>
                {thisOver.map((b) => <li key={b.seq}><Chip ball={b} /></li>)}
              </ol>
            </div>
          )}
        </>
      ) : <p className="muted">Waiting for the first ball…</p>}
    </section>
  );
}
