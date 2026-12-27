import { useEffect, useState } from 'react';
import { api } from '../api.js';
import MatchPicker from '../components/MatchPicker.jsx';
import { Link, navigate } from '../router.jsx';
import { Chip, describe } from '../components/Bits.jsx';

// Admin console. The UI hides it from fans, but the server is the real gate: POST /simulate is admin-only.
export default function Admin({ live, auth }) {
  const { user } = auth;
  const [n, setN] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState([]);
  const [health, setHealth] = useState('checking');

  useEffect(() => { if (!user) navigate('/login?next=/admin', { replace: true }); }, [user]);
  useEffect(() => { api('/api/health').then((r) => setHealth(r.status)).catch(() => setHealth('down')); }, []);

  if (!user) return null;
  if (user.role !== 'admin') return (
    <section className="wrap sec narrow">
      <h1 id="page-h">Admins only</h1>
      <p className="lead">Your account is a fan account, so the simulate control is not available.</p>
      <Link to="/" className="btn primary">Back to the match centre</Link>
    </section>
  );

  const go = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const r = await api(`/api/matches/${live.matchId}/simulate`, { method: 'POST', body: { balls: n } });
      setSent(r.balls);
    } catch (err) { setError(err.status === 403 ? 'The server says this account is not an admin.' : err.message); } finally { setBusy(false); }
  };

  const { state } = live;
  return (
    <div className="wrap sec">
      <h1 id="page-h">Match control</h1>
      <p className="lead">{live.state.match ? live.state.match.title : 'Loading the match'}</p>
      <MatchPicker current={live.matchId} to={(m) => `/admin?m=${m}`} label="Choose a match" />
      <dl className="kpis">
        <div className="kpi"><dt>API</dt><dd className={health === 'ok' ? 'win' : ''}>{health === 'ok' ? 'Healthy' : health === 'checking' ? '…' : 'Down'}</dd></div>
        <div className="kpi"><dt>Socket</dt><dd>{state.conn === 'live' ? 'Live' : state.conn}</dd></div>
        <div className="kpi"><dt>Last ball number</dt><dd>{state.lastSeq}</dd></div>
        <div className="kpi"><dt>Loop</dt><dd>{state.cycle || '–'}</dd></div>
      </dl>
      <div className="dash-cols">
        <form className="card" onSubmit={go} aria-labelledby="sim-h">
          <h2 className="h" id="sim-h">Force deliveries now</h2>
          <p className="muted">Bowls extra balls through the same pipeline as the automatic loop. Every fan sees them instantly, so use it with care.</p>
          <div className="field"><label htmlFor="sim-n">Number of balls (1 to 30)</label>
            <input id="sim-n" type="number" min="1" max="30" value={n} onChange={(e) => setN(Math.max(1, Math.min(30, Number(e.target.value) || 1)))} /></div>
          <button className="btn primary" disabled={busy}>{busy ? 'Bowling…' : `Simulate ${n} ball${n === 1 ? '' : 's'}`}</button>
          {error && <p className="form-err" role="alert">{error}</p>}
        </form>
        <section className="card" aria-labelledby="out-h">
          <h2 className="h" id="out-h">Last result</h2>
          {sent.length === 0 ? <p className="muted">Nothing simulated in this session yet.</p> : (
            <ol className="plain" role="status">
              {sent.map((b) => (
                <li key={b.seq} className="mini"><span className="ov">#{b.seq}</span><Chip ball={b} /><span>{b.over}.{b.ball} {describe(b)}</span></li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
