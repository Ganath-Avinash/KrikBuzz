import { useEffect, useRef, useState } from 'react';
import { api, session } from './api.js';
import { useLive } from './useLive.js';
import Scoreboard from './components/Scoreboard.jsx';
import Feed, { OverStrip } from './components/Feed.jsx';
import Predict from './components/Predict.jsx';
import Leaderboard from './components/Leaderboard.jsx';
import Chat from './components/Chat.jsx';
import Ask from './components/Ask.jsx';
import AuthDialog from './components/AuthDialog.jsx';

const TABS = [['live', 'Live'], ['predict', 'Predict'], ['board', 'Leaderboard'], ['chat', 'Chat'], ['ask', 'Ask']];

function useWide() {
  const q = '(min-width: 960px)';
  const [wide, setWide] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q); const f = () => setWide(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return wide;
}

const CONN = { live: ['Live', 'ok'], connecting: ['Connecting…', 'warn'], reconnecting: ['Reconnecting…', 'warn'] };

export default function App() {
  const { state } = useLive();
  const wide = useWide();
  const [tab, setTab] = useState('live');
  const [user, setUser] = useState(() => session.get()?.user ?? null);
  const [auth, setAuth] = useState(false);
  const tabRefs = useRef({});

  // Validate a stored session against the server (token may have expired).
  useEffect(() => { if (user) api('/api/auth/me').then((r) => setUser(r.user)).catch(() => setUser(null)); }, []); // eslint-disable-line

  const tabs = wide ? TABS.filter(([k]) => k !== 'live') : TABS;
  const active = tabs.some(([k]) => k === tab) ? tab : tabs[0][0];

  const onKey = (e) => {
    const i = tabs.findIndex(([k]) => k === active);
    const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const k = tabs[(next + tabs.length) % tabs.length][0];
    setTab(k); tabRefs.current[k]?.focus();
  };

  const logout = () => { session.clear(); setUser(null); };
  const [connLabel, connCls] = CONN[state.conn] ?? CONN.connecting;

  const panels = {
    live: <><Scoreboard state={state} /><OverStrip balls={state.balls} /><Feed state={state} /></>,
    predict: <Predict state={state} user={user} onLogin={() => setAuth(true)} />,
    board: <Leaderboard state={state} user={user} />,
    chat: <Chat state={state} user={user} onLogin={() => setAuth(true)} />,
    ask: <Ask />,
  };

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <h1>Krik<span>buzz</span> Live</h1>
        <span className={`pill ${connCls}`} role="status" aria-label={`Connection: ${connLabel}`}><i aria-hidden="true" />{connLabel}</span>
        {user ? (
          <div className="who"><span>{user.name}{user.role === 'admin' ? ' (admin)' : ''}</span><button className="btn small" onClick={logout}>Log out</button></div>
        ) : <button className="btn small primary" onClick={() => setAuth(true)}>Log in</button>}
      </header>

      <main id="main" className={wide ? 'cols' : ''}>
        {state.status === 'loading' && <p className="card muted" role="status">Loading the match…</p>}
        {state.status === 'error' && (
          <div className="card" role="alert"><p className="error">Couldn't load the match: {state.error}</p><p className="muted small">Retrying automatically…</p></div>
        )}
        {state.status === 'ready' && (
          <>
            {wide && <div className="col">{panels.live}</div>}
            <div className="col">
              <div role="tablist" aria-label="Match sections" className="tabs" onKeyDown={onKey}>
                {tabs.map(([k, name]) => (
                  <button key={k} role="tab" id={`tab-${k}`} aria-selected={active === k} aria-controls={`panel-${k}`} tabIndex={active === k ? 0 : -1}
                    ref={(el) => { tabRefs.current[k] = el; }} onClick={() => setTab(k)}>{name}</button>
                ))}
              </div>
              <div role="tabpanel" id={`panel-${active}`} aria-labelledby={`tab-${active}`} tabIndex={0} className="panel">{panels[active]}</div>
            </div>
          </>
        )}
      </main>
      {auth && <AuthDialog onClose={() => setAuth(false)} onDone={(u) => { setUser(u); setAuth(false); }} />}
    </>
  );
}
