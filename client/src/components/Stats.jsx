import { OverChart } from './Charts.jsx';
import { Chip, Empty } from './Bits.jsx';
import { currentInnings, keyMoments, overSeries, takeaways } from '../insights.js';

// Everything here is calculated from stored ball data; nothing is estimated.
export default function Stats({ state }) {
  const n = currentInnings(state);
  const points = takeaways(state);
  const series = overSeries(state);
  const moments = keyMoments(state);
  return (
    <>
      <section className="card" aria-labelledby="oc-h">
        <h2 className="h" id="oc-h">Runs per over, innings {n}</h2>
        <OverChart data={series} label={`Runs per over, innings ${n}`} />
      </section>
      <section className="card" aria-labelledby="tk-h">
        <h2 className="h" id="tk-h">Key takeaways</h2>
        {points.length === 0 ? <Empty title="Waiting for the first ball" /> : <ul className="takeaways">{points.map((t, i) => <li key={i}>{t}</li>)}</ul>}
        <p className="muted sm-text">Written from the scorecard, so every number can be checked against it.</p>
      </section>
      <section className="card" aria-labelledby="km-h">
        <h2 className="h" id="km-h">Key moments</h2>
        {moments.length === 0 ? <Empty title="No boundaries or wickets yet">They show up here as they happen.</Empty> : (
          <ol className="moments">
            {moments.map((m) => (
              <li key={m.seq} className={m.kind}>
                <span className="ov">{m.at}</span>
                <Chip ball={{ ...(state.balls.find((b) => b.seq === m.seq)) }} />
                <span className="txt"><strong>{m.kind === 'wicket' ? 'Wicket' : m.kind === 'six' ? 'Six' : 'Four'}</strong>{state.commentary[m.seq] ? <em className="com">{state.commentary[m.seq]}</em> : <span>{m.text}</span>}</span>
                <span className="muted sm-text">{m.score}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
