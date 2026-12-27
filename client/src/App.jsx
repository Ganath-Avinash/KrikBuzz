import { useEffect, useState } from 'react';
import { api, session } from './api.js';
import { useLive } from './useLive.js';
import { Link, navigate, useLocation } from './router.jsx';
import Landing from './pages/Landing.jsx';
import Auth from './pages/Auth.jsx';
import Match from './pages/Match.jsx';
import Insights from './pages/Insights.jsx';
import PredictHub from './pages/PredictHub.jsx';
import Me from './pages/Me.jsx';
import Admin from './pages/Admin.jsx';
import NotFound from './pages/NotFound.jsx';
import { Logo, Icon } from './components/Bits.jsx';

function ThemeToggle() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'dark');
  const flip = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('krikbuzz.theme', next); } catch { /* private mode: the choice just won't persist */ }
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', next === 'dark' ? '#0b1224' : '#f4f6fb');
    setTheme(next);
  };
  return (
    <button type="button" className="icon-btn" onClick={flip} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  );
}

export default function App() {
  const live = useLive();
  const { path, search } = useLocation();
  const [user, setUser] = useState(() => session.get()?.user ?? null);

  // A stored token may have expired; confirm it with the server once.
  useEffect(() => { if (user) api('/api/auth/me').then((r) => setUser(r.user)).catch(() => setUser(null)); }, []); // eslint-disable-line

  const logout = () => { session.clear(); setUser(null); navigate('/'); };
  const auth = { user, setUser, logout };

  useEffect(() => { document.title = TITLES[path] ?? 'Krikbuzz Live'; }, [path]);
  // Move focus to the page heading on navigation so keyboard and screen-reader users land in the right place.
  useEffect(() => { const h = document.getElementById('page-h'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } }, [path]);

  const page = path === '/' ? <Landing live={live} auth={auth} />
    : path === '/login' || path === '/signup' ? <Auth mode={path === '/login' ? 'login' : 'signup'} auth={auth} live={live} next={new URLSearchParams(search).get('next')} />
    : path === '/match' ? <Match live={live} auth={auth} />
    : path === '/insights' ? <Insights live={live} auth={auth} />
    : path === '/predict' ? <PredictHub live={live} auth={auth} />
    : path === '/me' ? <Me live={live} auth={auth} />
    : path === '/admin' ? <Admin live={live} auth={auth} />
    : <NotFound />;

  const bare = path === '/login' || path === '/signup';
  const NAV = [['/', 'Home', 'home'], ['/match', 'Watch', 'live'], ['/insights', 'Insights', 'chart'], ['/predict', 'Predict', 'target'], ['/me', 'Profile', 'user']];
  const items = user?.role === 'admin' ? [...NAV, ['/admin', 'Admin', 'shield']] : NAV;
  const navLinks = (cls) => items.map(([to, label, icon]) => (
    <Link key={to} to={to} className={cls} aria-current={path === to ? 'page' : undefined}><Icon name={icon} />{label}</Link>
  ));
  return (
    <div className={`shell ${bare ? 'bare' : ''}`}>
      <a className="skip" href="#main">Skip to content</a>
      {!bare && <nav className="rail" aria-label="Main">{navLinks('rail-link')}</nav>}
      <div className="stage">
        <header className="nav">
          <div className="nav-in">
            <Link to="/" className="logo-link" aria-label="Krikbuzz Live, home"><Logo /></Link>
            <span className={`status top-status ${live.state.conn === 'live' ? 'ok' : 'warn'}`} role="status"><i aria-hidden="true" />{live.state.conn === 'live' ? 'Live' : live.state.conn === 'reconnecting' ? 'Reconnecting' : 'Connecting'}</span>
            <div className="nav-auth">
              <ThemeToggle />
              {user ? (
                <>
                  <span className="who" title={user.email}>{user.name}{user.role === 'admin' && <b className="tag">admin</b>}</span>
                  <button className="btn quiet sm" onClick={logout}>Log out</button>
                </>
              ) : !bare && (
                <>
                  <Link to="/login" className="btn quiet sm hide-m">Log in</Link>
                  <Link to="/signup" className="btn primary sm">Sign up</Link>
                </>
              )}
            </div>
          </div>
        </header>
        <main id="main">{page}</main>
        {!bare && path !== '/match' && (
          <footer className="foot">
            <div className="wrap foot-in">
              <p className="muted sm-text">Prototype. The match is simulated, one ball every 3 seconds, by our simulation engine.</p>
              <nav aria-label="Footer"><Link to="/login">Log in</Link><Link to="/signup">Sign up</Link>
                <a href="https://github.com/Ganath-Avinash/KrikBuzz" rel="noreferrer">Source</a></nav>
            </div>
          </footer>
        )}
      </div>
      {!bare && <nav className="bottom" aria-label="App">{navLinks('')}</nav>}
    </div>
  );
}

const TITLES = {
  '/': 'Krikbuzz Live: every ball, the second it is bowled',
  '/match': 'Watch centre · Krikbuzz Live',
  '/insights': 'Match insights · Krikbuzz Live',
  '/predict': 'Predict the next over · Krikbuzz Live',
  '/login': 'Log in · Krikbuzz Live',
  '/signup': 'Sign up · Krikbuzz Live',
  '/me': 'Profile · Krikbuzz Live',
  '/admin': 'Admin · Krikbuzz Live',
};
