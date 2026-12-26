import { useEffect, useRef, useState } from 'react';
import { navigate } from '../router.jsx';
import Scoreboard from '../components/Scoreboard.jsx';
import Feed from '../components/Feed.jsx';
import Predict from '../components/Predict.jsx';
import Leaderboard from '../components/Leaderboard.jsx';
import Chat from '../components/Chat.jsx';
import Ask from '../components/Ask.jsx';
import Scorecard from '../components/Scorecard.jsx';
import { Chip, ErrorBox, Skeleton, describe } from '../components/Bits.jsx';

const TABS = [['live', 'Live'], ['card', 'Scorecard'], ['predict', 'Predict'], ['board', 'Leaderboard'], ['chat', 'Fan chat'], ['ask', 'Ask the match']];

function useWide() {
  const q = '(min-width: 960px)';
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
  const { state, reload, dispatch } = live;
  const wide = useWide();
  const [tab, setTab] = useState('live');
  const refs = useRef({});
  const tabs = wide ? TABS.filter(([k]) => k !== 'live') : TABS;
  const active = tabs.some(([k]) => k === tab) ? tab : wide ? 'predict' : 'live';
  const login = () => navigate('/login?next=/match');

  const onKey = (e) => {
    const i = tabs.findIndex(([k]) => k === active);
    const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (n === null) return;
    e.preventDefault();
    const k = tabs[(n + tabs.length) % tabs.length][0];
    setTab(k); refs.current[k]?.focus();
  };

  if (state.status === 'loading') return (
    <div className="wrap mc"><h1 id="page-h" className="sr-only">Match centre</h1><div className="card"><Skeleton lines={4} label="Loading the match" /></div>
      <p className="muted center-text" role="status">Waking the match server. The first load can take up to a minute.</p></div>
  );
  if (state.status === 'error') return (
    <div className="wrap mc"><h1 id="page-h" className="sr-only">Match centre</h1><ErrorBox message={`Couldn't load the match (${state.error}). Retrying automatically.`} onRetry={reload} /></div>
  );

  const panels = {
    live: <Feed state={state} />,
    card: <Scorecard state={state} />,
    predict: <Predict state={state} user={auth.user} onLogin={login} />,
    board: <Leaderboard state={state} user={auth.user} />,
    chat: <Chat state={state} user={auth.user} onLogin={login} />,
    ask: <Ask />,
  };

  return (
    <div className="wrap mc">
      <h1 id="page-h" className="sr-only">Match centre: {state.match.title}</h1>
      <Scoreboard state={state} />
      <CatchUp state={state} dispatch={dispatch} />
      <div className={wide ? 'mc-cols' : ''}>
        {wide && <div className="mc-main">{panels.live}</div>}
        <div className="mc-side">
          <div className="tabs-wrap"><div role="tablist" aria-label="Match sections" className="tabs" onKeyDown={onKey}>
            {tabs.map(([k, name]) => (
              <button key={k} role="tab" id={`tab-${k}`} aria-selected={active === k} aria-controls={`panel-${k}`} tabIndex={active === k ? 0 : -1}
                ref={(el) => { refs.current[k] = el; }} onClick={() => setTab(k)}>{name}</button>
            ))}
          </div></div>
          <div role="tabpanel" id={`panel-${active}`} aria-labelledby={`tab-${active}`} tabIndex={0} className="panel">{panels[active]}</div>
        </div>
      </div>
    </div>
  );
}
