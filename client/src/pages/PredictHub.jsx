import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import MatchPicker from '../components/MatchPicker.jsx';
import { navigate } from '../router.jsx';
import Predict from '../components/Predict.jsx';
import Leaderboard from '../components/Leaderboard.jsx';
import { Skeleton } from '../components/Bits.jsx';

// Predict hub: the open over, how scoring works, and the live leaderboard. Rewards are points only.
export default function PredictHub({ live, auth }) {
  const { state } = live;
  const id = live.matchId;
  const login = () => navigate(`/login?next=${encodeURIComponent(`/predict?m=${id}`)}`);
  const [mine, setMine] = useState(null);
  const load = useCallback(async () => {
    if (!auth.user) return;
    try { setMine((await api(`/api/matches/${id}/predictions/mine`)).predictions); } catch { setMine([]); }
  }, [auth.user, id]);
  useEffect(() => { load(); }, [load, state.overTick]);

  return (
    <div className="wrap sec">
      <h1 id="page-h">Predict the next over</h1>
      <p className="lead">{state.match ? `${state.match.teamA} against ${state.match.teamB}. ` : ''}Pick how many runs the next over will bring. Predictions lock when the over starts.</p>
      <MatchPicker current={id} to={(m) => `/predict?m=${m}`} label="Choose a match" />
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
