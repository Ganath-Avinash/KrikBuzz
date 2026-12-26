import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { MATCH_ID } from '../config.js';
import { Link, navigate } from '../router.jsx';
import { Empty, ErrorBox, Skeleton } from '../components/Bits.jsx';

// Fan dashboard. Everything here comes from two endpoints: my predictions and the leaderboard (with `me`).
export default function Me({ live, auth }) {
  const { user } = auth;
  const [preds, setPreds] = useState(null);
  const [board, setBoard] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { if (!user) navigate('/login?next=/me', { replace: true }); }, [user]);

  const load = useCallback(async () => {
    try {
      const [p, b] = await Promise.all([api(`/api/matches/${MATCH_ID}/predictions/mine`), api(`/api/matches/${MATCH_ID}/leaderboard`)]);
      setPreds(p); setBoard(b); setError('');
    } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { if (user) load(); }, [user, load, live.state.overTick]);

  if (!user) return null;
  const list = preds?.predictions ?? [];
  const scored = list.filter((p) => p.points !== null);
  const hits = scored.filter((p) => p.points === 10).length;
  const near = scored.filter((p) => p.points === 3).length;
  const me = board?.me;

  return (
    <div className="wrap sec">
      <p className="kicker">Fan dashboard</p>
      <h1 id="page-h">Hi {user.name.split(' ')[0]}</h1>
      {error && <ErrorBox message={error} onRetry={load} />}
      {!error && !preds && <div className="card"><Skeleton lines={3} label="Loading your stats" /></div>}
      {preds && (
        <>
          <dl className="kpis">
            <div className="kpi"><dt>Points</dt><dd>{me?.points ?? 0}</dd></div>
            <div className="kpi"><dt>Rank</dt><dd>{me?.rank ? `#${me.rank}` : '–'}</dd></div>
            <div className="kpi"><dt>Predictions this match</dt><dd>{list.length}</dd></div>
            <div className="kpi"><dt>Right bucket</dt><dd>{hits}<span className="muted"> of {scored.length}</span></dd></div>
          </dl>
          <div className="dash-cols">
            <section className="card" aria-labelledby="open-h">
              <h2 className="h" id="open-h">Next over</h2>
              {preds.open ? (
                (() => {
                  const mine = list.find((p) => p.innings === preds.open.innings && p.over === preds.open.over);
                  return mine
                    ? <p>You picked <strong>{mine.bucket}</strong> for over {preds.open.over + 1}. Result when the over ends.</p>
                    : <><p>Over {preds.open.over + 1} is open for predictions.</p><Link to="/match" className="btn primary sm">Predict now</Link></>;
                })()
              ) : <p className="muted">No open over right now. A new match starts shortly.</p>}
              {near > 0 && <p className="muted sm-text">{near} near miss{near === 1 ? '' : 'es'} (3 points each).</p>}
            </section>
            <section className="card" aria-labelledby="hist-h">
              <h2 className="h" id="hist-h">Your predictions</h2>
              {list.length === 0 ? <Empty title="No predictions yet">Pick a bucket for the next over in the match centre.</Empty> : (
                <table className="table">
                  <caption className="sr-only">Predictions for the current match, newest first</caption>
                  <thead><tr><th scope="col">Over</th><th scope="col">Pick</th><th scope="col" className="num">Result</th></tr></thead>
                  <tbody>
                    {list.slice().reverse().slice(0, 12).map((p) => (
                      <tr key={`${p.innings}-${p.over}`}>
                        <td>Inn {p.innings}, over {p.over + 1}</td><td>{p.bucket}</td>
                        <td className="num">{p.points === null ? <span className="muted">pending</span> : <span className={p.points === 10 ? 'win' : p.points ? 'near' : 'muted'}>{p.points} pts</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
          <p className="muted sm-text">Stats cover the current match loop. When the demo match restarts, a new loop begins.</p>
        </>
      )}
    </div>
  );
}
