const label = (b) => (b.wicket ? 'W' : b.extraType === 'wd' ? 'Wd' : b.extraType === 'nb' ? 'Nb' : b.totalRuns === 0 ? '•' : String(b.totalRuns));
const kind = (b) => (b.wicket ? 'wicket' : b.runs === 6 ? 'six' : b.runs === 4 ? 'four' : b.extraType ? 'extra' : 'normal');
const describe = (b) => {
  if (b.wicket) return `Wicket, ${b.dismissed} ${b.wicketKind}`;
  if (b.extraType === 'wd') return 'Wide';
  if (b.extraType === 'nb') return `No ball, ${b.totalRuns} runs`;
  if (b.totalRuns === 0) return 'Dot ball';
  return `${b.totalRuns} run${b.totalRuns === 1 ? '' : 's'}`;
};

export function OverStrip({ balls }) {
  const first = balls[0];
  if (!first) return null;
  const thisOver = balls.filter((b) => b.over === first.over && b.innings === first.innings && b.cycle === first.cycle).reverse();
  return (
    <section className="card" aria-label={`Over ${first.over + 1}`}>
      <h2 className="h">This over</h2>
      <ol className="chips">
        {thisOver.map((b) => (
          <li key={b.seq} className={`chip ${kind(b)}`} aria-label={describe(b)}><span aria-hidden="true">{label(b)}</span></li>
        ))}
      </ol>
    </section>
  );
}

export default function Feed({ state }) {
  const { balls, commentary } = state;
  const latest = balls[0];
  return (
    <section className="card" aria-labelledby="feed-h">
      <h2 className="h" id="feed-h">Ball by ball</h2>
      {/* Screen readers hear the newest delivery; the visual list is not a live region (too chatty). */}
      <p className="sr-only" role="status" aria-live="polite">
        {latest ? `Over ${latest.over + 1}, ball ${latest.ball}: ${latest.batter} against ${latest.bowler}. ${describe(latest)}. Score ${latest.score.runs} for ${latest.score.wickets}.` : ''}
      </p>
      {balls.length === 0 ? <p className="muted">No balls yet. The next delivery will appear here.</p> : (
        <ol className="feed">
          {balls.slice(0, 30).map((b) => (
            <li key={b.seq} className={`row ${kind(b)}`}>
              <span className="ov">{b.over}.{b.ball}</span>
              <span className={`chip ${kind(b)}`} aria-hidden="true">{label(b)}</span>
              <span className="txt">
                <strong>{b.bowler}</strong> to <strong>{b.batter}</strong>: {describe(b)}
                {commentary[b.seq] ? <em className="com">{commentary[b.seq]}</em> : <em className="com muted">…</em>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
