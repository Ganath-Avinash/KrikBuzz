import { Chip, Empty, chipKind, describe } from './Bits.jsx';

export default function Feed({ state }) {
  const { balls, commentary } = state;
  const latest = balls[0];
  return (
    <section className="card" aria-labelledby="feed-h">
      <h2 className="h" id="feed-h">Ball by ball</h2>
      {/* Screen readers hear only the newest delivery; the visual list is not a live region (too chatty). */}
      <p className="sr-only" role="status" aria-live="polite">
        {latest ? `Over ${latest.over + 1}, ball ${latest.ball}: ${latest.batter} against ${latest.bowler}. ${describe(latest)}. Score ${latest.score.runs} for ${latest.score.wickets}.` : ''}
      </p>
      {balls.length === 0 ? <Empty title="No balls yet">The next delivery will appear here.</Empty> : (
        <ol className="feed">
          {balls.slice(0, 30).map((b, i) => (
            <li key={b.seq} className={`row ${chipKind(b)} ${i === 0 ? 'fresh' : ''}`}>
              <span className="ov">{b.over}.{b.ball}</span>
              <Chip ball={b} />
              <span className="txt">
                <span><strong>{b.bowler}</strong> to <strong>{b.batter}</strong>, {describe(b).toLowerCase()}</span>
                {commentary[b.seq] ? <em className="com">{commentary[b.seq]}</em> : <em className="com pending">Commentary on the way…</em>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
