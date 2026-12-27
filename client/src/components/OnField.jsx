import { Chip } from './Bits.jsx';

// The over in progress, the not-out batters and the current bowler.
export default function OnField({ state }) {
  const last = state.balls[0];
  if (!last) return null;
  const pl = state.players[last.innings];
  const batters = pl ? Object.values(pl.batters).filter((b) => !b.out).slice(-2).reverse() : [];
  const bow = pl?.bowlers[last.bowler];
  const thisOver = state.balls.filter((b) => b.over === last.over && b.innings === last.innings && b.cycle === last.cycle).reverse();
  return (
    <section className="card onfield" aria-label="On the field">
      <div className="over-row">
        <span>Over {last.over + 1}</span>
        <ol className="chips" aria-label={`Balls so far in over ${last.over + 1}`}>{thisOver.map((b) => <li key={b.seq}><Chip ball={b} /></li>)}</ol>
      </div>
      <dl>
        {batters.map((b) => (
          <div key={b.name}><dt>{b.name}{b.name === last.batter && <abbr className="strike" title="on strike">*</abbr>}</dt><dd><b>{b.runs}</b> <small>({b.balls})</small></dd></div>
        ))}
        {bow && <div className="bowl"><dt>{bow.name} <small>bowling</small></dt><dd><b>{bow.wickets}/{bow.runs}</b> <small>({Math.floor(bow.legalBalls / 6)}.{bow.legalBalls % 6})</small></dd></div>}
      </dl>
    </section>
  );
}
