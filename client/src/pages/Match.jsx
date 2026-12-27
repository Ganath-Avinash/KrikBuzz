import { useEffect, useState } from 'react';
import { navigate } from '../router.jsx';
import ScoreBand from '../components/ScoreBand.jsx';
import OnField from '../components/OnField.jsx';
import Summary from '../components/Summary.jsx';
import MatchPicker from '../components/MatchPicker.jsx';
import Feed from '../components/Feed.jsx';
import Stats from '../components/Stats.jsx';
import Predict from '../components/Predict.jsx';
import Leaderboard from '../components/Leaderboard.jsx';
import Chat from '../components/Chat.jsx';
import Ask from '../components/Ask.jsx';
import Scorecard from '../components/Scorecard.jsx';
import WicketAlerts from '../components/WicketAlerts.jsx';
import Tabs from '../components/Tabs.jsx';
import StreamPlayer from '../components/StreamPlayer.jsx';
import { Chip, ErrorBox, Skeleton, describe } from '../components/Bits.jsx';

const LEFT = [['feed', 'Commentary'], ['card', 'Scorecard'], ['stats', 'Stats']];
const RIGHT = [['predict', 'Predict'], ['chat', 'Fan chat'], ['ask', 'Ask'], ['board', 'Leaderboard']];

function useWide() {
  const q = '(min-width: 1000px)';
  const [wide, setWide] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q); const f = () => setWide(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return wide;
}

// Shown while the socket is down, then for a few seconds after it comes back: which balls the fan missed.
function CatchUp({ state, dispatch }) {
  const r = state.resume;
  useEffect(() => { if (r?.balls.length) { const t = setTimeout(() => dispatch({ type: 'resume_clear' }), 12000); return () => clearTimeout(t); } }, [r, dispatch]);
  if (state.conn === 'reconnecting') return (
    <div className="banner warn" role="status"><b>Connection lost.</b> You're on ball {state.lastSeq}. We'll catch you up the moment you're back.</div>
  );
  if (!r || r.balls.length === 0) return null;
  return (
    <div className="banner ok" role="status">
      <div><b>Back online.</b> You missed {r.balls.length} ball{r.balls.length === 1 ? '' : 's'}, shown in order below.</div>
      <ol className="chips" aria-label={`Missed balls: ${r.balls.map(describe).join(', ')}`}>{r.balls.map((b) => <li key={b.seq}><Chip ball={b} /></li>)}</ol>
      <button className="btn quiet sm" onClick={() => dispatch({ type: 'resume_clear' })}>Dismiss</button>
    </div>
  );
}

export default function Match({ live, auth }) {
  const { state, reload, dispatch, offlineCopy } = live;
  const wide = useWide();
  const [left, setLeft] = useState('feed');
  const [right, setRight] = useState('predict');
  const [all, setAll] = useState('feed');

  if (state.status === 'loading') return (
    <div className="wrap sec"><h1 id="page-h">Match centre</h1><div className="card"><Skeleton lines={4} label="Loading the match" /></div>
      <p className="muted" role="status">Waking the match server. The first load can take up to a minute.</p></div>
  );
  if (state.status === 'error') return (
    <div className="wrap sec"><h1 id="page-h">Match centre</h1><ErrorBox message={`Couldn't load the match (${state.error}). Retrying automatically.`} onRetry={reload} /></div>
  );

  const id = state.match.id;
  const login = () => navigate(`/login?next=/match/${id}`);
  const panels = {
    feed: <Feed state={state} />,
    card: <Scorecard state={state} />,
    stats: <Stats state={state} />,
    predict: <Predict state={state} user={auth.user} onLogin={login} />,
    board: <Leaderboard state={state} user={auth.user} />,
    chat: <Chat state={state} user={auth.user} onLogin={login} />,
    ask: <Ask matchId={id} />,
  };

  return (
    <>
      <ScoreBand state={state} />
      <div className="wrap mc">
        <MatchPicker current={id} to={(m) => `/match/${m}`} label="Switch match" />
        <div className={wide ? 'mc-cols' : 'mc-one'}>
          <div className="mc-main">
            <StreamPlayer state={state} />
            {offlineCopy && <div className="banner warn" role="status"><b>You're offline.</b> Showing the scorecard saved at {new Date(offlineCopy.savedAt).toLocaleTimeString()}. It updates by itself when you're back online.</div>}
            <CatchUp state={state} dispatch={dispatch} />
            <WicketAlerts state={state} />
            <OnField state={state} />
            <Summary state={state} />
            {wide
              ? <Tabs id="l" label="Match feed" tabs={LEFT} value={left} onChange={setLeft} panels={panels} />
              : <Tabs id="a" label="Match sections" tabs={[...LEFT, ...RIGHT]} value={all} onChange={setAll} panels={panels} />}
          </div>
          {wide && (
            <aside className="mc-side" aria-label="Predictions, chat and questions">
              <Tabs id="r" label="Fan tools" tabs={RIGHT} value={right} onChange={setRight} panels={panels} />
            </aside>
          )}
        </div>
      </div>
    </>
  );
}
