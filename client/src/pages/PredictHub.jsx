import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { MATCH_ID } from '../config.js';
import { navigate } from '../router.jsx';
import Predict from '../components/Predict.jsx';
import Leaderboard from '../components/Leaderboard.jsx';
import { Skeleton } from '../components/Bits.jsx';

// Predict hub: the open over, how scoring works, and the live leaderboard. Rewards are points only.
export default function PredictHub({ live, auth }) {
  const { state } = live;
  const login = () => navigate('/login?next=/predict');
  const [mine, setMine] = useState(null);
  const load = useCallback(async () => {
    if (!auth.user) return;
    try { setMine((await api(`/api/matches/${MATCH_ID}/predictions/mine`)).predictions); } catch { setMine([]); }
  }, [auth.user]);
  useEffect(() => { load(); }, [load, state.overTick]);

  return (
    <div className="wrap sec">
      <h1 id="page-h">Predict the next over</h1>
      <p className="lead">Pick how many runs the next over will bring. Predictions lock when the over starts.</p>
      <dl className="rules">
        <div><dt>Right bucket</dt><dd>10 points</dd></div>
        <div><dt>One bucket off</dt><dd>3 points</dd></div>
        <div><dt>Limit</dt><dd>1 per over</dd></div>
      </dl>
      <div className="grid-2">
        {state.status === 'ready' ? <Predict state={state} user={auth.user} onLogin={login} /> : <div className="card"><Skeleton lines={3} label="Loading" /></div>}
        <Leaderboard state={state} user={auth.user} />
      </div>
      {auth.user && mine && mine.length > 0 && <p className="muted sm-text">You have made {mine.length} prediction{mine.length === 1 ? '' : 's'} in this match. See them on your profile.</p>}
    </div>
  );
}
