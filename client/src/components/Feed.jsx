import { Chip, Empty, chipKind, describe } from './Bits.jsx';

const big = (b) => ['wicket', 'six', 'four'].includes(chipKind(b));

export default function Feed({ state }) {
  const { balls, commentary, players } = state;
  const latest = balls[0];
  const items = balls.slice(0, 30);
  return (
    <section className="card" aria-labelledby="feed-h">
      <h2 className="h" id="feed-h">Ball by ball</h2>
      {/* Screen readers hear only the newest delivery; the visual list is not a live region (too chatty). */}
      <p className="sr-only" role="status" aria-live="polite">
        {latest ? `Over ${latest.over + 1}, ball ${latest.ball}: ${latest.batter} against ${latest.bowler}. ${describe(latest)}. Score ${latest.score.runs} for ${latest.score.wickets}.` : ''}
      </p>
      {balls.length === 0 ? <Empty title="No balls yet">The next delivery will appear here.</Empty> : (
        <ol className="feed">
          {items.map((b, i) => {
            const prev = items[i - 1];
            const overDone = prev && prev.over !== b.over && prev.innings === b.innings; // b belongs to an over that has now finished
            return (
              <li key={b.seq} className={`row ${chipKind(b)} ${big(b) ? 'big' : ''} ${i === 0 ? 'fresh' : ''}`}>
                {overDone && (
                  <div className="over-sum" role="note">
                    <span>End of over {b.over + 1}</span>
                    <b>{players[b.innings]?.overRuns?.[b.over] ?? '–'} runs</b>
                    <span>{b.score.runs}/{b.score.wickets}</span>
                  </div>
                )}
                <span className="ov">{b.over}.{b.ball}</span>
                <span className="txt">
                  <span className="who-line"><strong>{b.bowler}</strong> to <strong>{b.batter}</strong>{big(b) && <em className="callout">{b.wicket ? 'Wicket' : b.runs === 6 ? 'Six' : 'Four'}</em>}</span>
                  <span className="desc">{describe(b)}</span>
                  {commentary[b.seq] ? <em className="com">{commentary[b.seq]}</em> : <em className="com pending">Commentary on the way…</em>}
                </span>
                <Chip ball={b} size={big(b) ? 'lg' : ''} />
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
