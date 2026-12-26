import { Empty } from './Bits.jsx';

const sr = (r, b) => (b ? ((r / b) * 100).toFixed(0) : '–');
const econ = (r, lb) => (lb ? ((r * 6) / lb).toFixed(1) : '–');

export default function Scorecard({ state }) {
  const { players, innings, match } = state;
  const keys = Object.keys(players).sort();
  if (!keys.length) return <section className="card"><h2 className="h">Scorecard</h2><Empty title="No balls bowled yet">The scorecard fills in as play goes on.</Empty></section>;
  return (
    <div className="panel">
      {keys.map((k) => {
        const p = players[k]; const inn = innings[k];
        return (
          <section className="card" key={k} aria-labelledby={`sc-${k}`}>
            <h2 className="h" id={`sc-${k}`}>{k === '1' ? match.teamA : match.teamB} <span className="muted">{inn ? `${inn.runs}/${inn.wickets} (${inn.overs})` : ''}</span></h2>
            <div className="tscroll">
              <table className="table">
                <caption className="sr-only">Batting</caption>
                <thead><tr><th scope="col">Batter</th><th scope="col" className="num">R</th><th scope="col" className="num">B</th><th scope="col" className="num">4s</th><th scope="col" className="num">6s</th><th scope="col" className="num">SR</th></tr></thead>
                <tbody>{Object.values(p.batters).map((b) => (
                  <tr key={b.name}><td>{b.name}<br /><span className="muted sm-text">{b.out ? b.out : 'not out'}</span></td><td className="num">{b.runs}</td><td className="num">{b.balls}</td><td className="num">{b.fours}</td><td className="num">{b.sixes}</td><td className="num">{sr(b.runs, b.balls)}</td></tr>
                ))}</tbody>
              </table>
              <table className="table">
                <caption className="sr-only">Bowling</caption>
                <thead><tr><th scope="col">Bowler</th><th scope="col" className="num">O</th><th scope="col" className="num">R</th><th scope="col" className="num">W</th><th scope="col" className="num">Econ</th></tr></thead>
                <tbody>{Object.values(p.bowlers).map((w) => (
                  <tr key={w.name}><td>{w.name}</td><td className="num">{Math.floor(w.legalBalls / 6)}.{w.legalBalls % 6}</td><td className="num">{w.runs}</td><td className="num">{w.wickets}</td><td className="num">{econ(w.runs, w.legalBalls)}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
