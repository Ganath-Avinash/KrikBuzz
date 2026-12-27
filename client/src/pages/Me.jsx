import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import MatchPicker from '../components/MatchPicker.jsx';
import { Link, navigate } from '../router.jsx';
import { Empty, ErrorBox, Icon, Skeleton } from '../components/Bits.jsx';
import { Ring } from '../components/Charts.jsx';
import { predictionStats } from '../insights.js';

// Fan dashboard. Everything here comes from two endpoints: my predictions and the leaderboard (with `me`).
export default function Me({ live, auth }) {
  const { user } = auth;
  const id = live.matchId;
  const [preds, setPreds] = useState(null);
  const [board, setBoard] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { if (!user) navigate('/login?next=/me', { replace: true }); }, [user]);

  const load = useCallback(async () => {
    try {
      const [p, b] = await Promise.all([api(`/api/matches/${id}/predictions/mine`), api(`/api/matches/${id}/leaderboard`)]);
      setPreds(p); setBoard(b); setError('');
    } catch (e) { setError(e.message); }
  }, [id]);
  useEffect(() => { if (user) load(); }, [user, load, live.state.overTick]);

  if (!user) return null;
  const list = preds?.predictions ?? [];
  const { scored, hits, near, accuracy, milestones } = predictionStats(list);
  const me = board?.me;

  return (
    <div className="wrap sec">
      <h1 id="page-h">Hi {user.name.split(' ')[0]}</h1>
      <p><button type="button" className="btn secondary sm only-m" onClick={auth.logout}>Log out</button></p>
      <p className="lead">Your points and predictions{live.state.match ? ` for ${live.state.match.teamA} against ${live.state.match.teamB}` : ''}.</p>
      <MatchPicker current={id} to={(m) => `/me?m=${m}`} label="Choose a match" />
      {error && <ErrorBox message={error} onRetry={load} />}
      {!error && !preds && <div className="card"><Skeleton lines={3} label="Loading your stats" /></div>}
      {preds && (
        <>
          <dl className="kpis">
            <div className="kpi"><dt>Points</dt><dd>{me?.points ?? 0}</dd></div>
            <div className="kpi"><dt>Rank</dt><dd>{me?.rank ? `#${me.rank}` : '–'}</dd></div>
            <div className="kpi"><dt>Predictions this match</dt><dd>{list.length}</dd></div>
            <div className="kpi"><dt>Right bucket</dt><dd>{hits}<span className="muted"> of {scored}</span></dd></div>
          </dl>
          <div className="dash-cols">
            <section className="card acc" aria-labelledby="acc-h">
              <h2 className="h" id="acc-h">Prediction accuracy</h2>
              <Ring percent={accuracy} label={accuracy === null ? 'No scored predictions yet' : `${accuracy} percent of scored predictions hit the right bucket`} />
              <p className="muted sm-text">{scored === 0 ? 'Scored once an over ends.' : `${hits} right, ${near} one bucket off, ${scored - hits - near} missed.`}</p>
              <h3 className="h3">Milestones</h3>
              <ul className="plain miles">{milestones.map((m) => (
                <li key={m.id} className={m.done ? 'done' : ''}><Icon name={m.done ? 'check' : 'target'} size={18} /><span>{m.label}</span><span className="sr-only">{m.done ? ' (done)' : ' (not yet)'}</span></li>
              ))}</ul>
            </section>
            <section className="card" aria-labelledby="open-h">
              <h2 className="h" id="open-h">Next over</h2>
              {preds.open ? (
                (() => {
                  const mine = list.find((p) => p.innings === preds.open.innings && p.over === preds.open.over);
                  return mine
                    ? <p>You picked <strong>{mine.bucket}</strong> for over {preds.open.over + 1}. Result when the over ends.</p>
                    : <><p>Over {preds.open.over + 1} is open for predictions.</p><Link to={`/match/${id}`} className="btn primary sm">Predict now</Link></>;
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
