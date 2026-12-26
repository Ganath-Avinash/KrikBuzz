import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { MATCH_ID } from '../config.js';
import { Skeleton } from './Bits.jsx';

const BUCKETS = ['0-5', '6-10', '11+'];

export default function Predict({ state, user, onLogin }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [choice, setChoice] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    try { setData(await api(`/api/matches/${MATCH_ID}/predictions/mine`)); setError(''); } catch (e) { setError(e.message); }
  }, [user]);
  // Re-check whenever a new over starts or an over is scored.
  useEffect(() => { setChoice(''); setNotice(''); load(); }, [load, state.overTick]);

  if (!user) return (
    <section className="card"><h2 className="h">Predict the next over</h2>
      <p>Guess how many runs the next over will bring and climb the leaderboard.</p>
      <button className="btn primary" onClick={onLogin}>Log in to predict</button></section>
  );
  if (error && !data) return <section className="card"><p className="error" role="alert">{error}</p><button className="btn secondary" onClick={load}>Retry</button></section>;
  if (!data) return <section className="card"><Skeleton lines={3} label="Loading your predictions" /></section>;

  const open = data.open;
  const mine = data.predictions.find((p) => open && p.innings === open.innings && p.over === open.over);

  const submit = async (e) => {
    e.preventDefault();
    if (!choice) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await api(`/api/matches/${MATCH_ID}/predictions`, { method: 'POST', body: { innings: open.innings, over: open.over, bucket: choice } });
      setNotice('Prediction locked in. Good luck!'); await load();
    } catch (err) { setError(err.message); await load(); } finally { setBusy(false); }
  };

  return (
    <section className="card" aria-labelledby="pred-h">
      <h2 className="h" id="pred-h">Predict the next over</h2>
      {!open ? <p className="muted">No more overs to predict in this match. A new match starts shortly.</p> : mine ? (
        <p role="status">You predicted <strong>{mine.bucket}</strong> runs for over {open.over + 1}. Scoring happens when the over ends.</p>
      ) : (
        <form onSubmit={submit}>
          <fieldset>
            <legend>How many runs in over {open.over + 1} (innings {open.innings})?</legend>
            <div className="radios">
              {BUCKETS.map((b) => (
                <label key={b} className={`radio ${choice === b ? 'on' : ''}`}>
                  <input type="radio" name="bucket" value={b} checked={choice === b} onChange={() => setChoice(b)} />
                  <span>{b}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <button className="btn primary" disabled={!choice || busy}>{busy ? 'Saving…' : 'Lock prediction'}</button>
          <p className="hint">Locks when the over starts. 10 points for the right bucket, 3 for the next one.</p>
        </form>
      )}
      {notice && <p role="status" className="ok">{notice}</p>}
      {error && <p role="alert" className="error">{error}</p>}
      <h3 className="h3">Your predictions</h3>
      {data.predictions.length === 0 ? <p className="muted">None yet this match.</p> : (
        <ul className="plain">
          {data.predictions.slice().reverse().slice(0, 8).map((p) => (
            <li key={`${p.innings}-${p.over}`}>Over {p.over + 1} (inn {p.innings}): <strong>{p.bucket}</strong> — {p.points === null ? 'pending' : `${p.points} pts`}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
