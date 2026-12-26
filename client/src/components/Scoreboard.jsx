import { Chip, Skeleton } from './Bits.jsx';

const battingTeam = (match, innings) => (innings === 1 ? match.teamA : match.teamB);

// Not-out batters and the current bowler, from the live-updated players map.
export function OnField({ state, current }) {
  const pl = state.players[current];
  const last = state.balls[0];
  if (!pl || !last) return null;
  const batters = Object.values(pl.batters).filter((b) => !b.out).slice(-2).reverse();
  const bow = pl.bowlers[last.bowler];
  return (
    <dl className="onfield">
      <div><dt>Batting</dt><dd>{batters.map((b, i) => (
        <span key={b.name}>{i > 0 && ', '}{b.name}{b.name === last.batter && <abbr className="strike" title="on strike">*</abbr>} <b>{b.runs}</b> <small>({b.balls})</small></span>
      ))}</dd></div>
      {bow && <div><dt>Bowling</dt><dd>{bow.name} <b>{Math.floor(bow.legalBalls / 6)}.{bow.legalBalls % 6}-{bow.runs}-{bow.wickets}</b></dd></div>}
    </dl>
  );
}

// The scorebug: big on the match centre, compact in the landing hero and phone mockup. Same live data either way.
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
      <p className="eyebrow" id={headingId}>
        <span className={`status ${state.conn === 'live' ? 'ok' : 'warn'}`}><i aria-hidden="true" />{state.conn === 'live' ? 'Live' : state.conn === 'reconnecting' ? 'Reconnecting' : 'Connecting'}</span>
        <span>{match.title}</span></p>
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
          {need !== null && <p className="chase" role="status">{need === 0 ? 'Target reached' : `Need ${need} from ${left} ball${left === 1 ? "" : "s"}`}</p>}
          {other && current === 2 && <p className="muted sm-text">{battingTeam(match, 1)} {other.runs}/{other.wickets} ({other.overs} ov)</p>}
          {thisOver.length > 0 && (
            <div className="over-row">
              <span className="eyebrow">Over {first.over + 1}</span>
              <ol className="chips" aria-label={`Balls so far in over ${first.over + 1}`}>
                {thisOver.map((b) => <li key={b.seq}><Chip ball={b} /></li>)}
              </ol>
            </div>
          )}
          {!compact && <OnField state={state} current={current} />}
        </>
      ) : <p className="muted">Waiting for the first ball…</p>}
    </section>
  );
}
