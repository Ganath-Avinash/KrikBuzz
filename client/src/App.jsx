import { useEffect, useState } from 'react';
import { api, session } from './api.js';
import { useLive } from './useLive.js';
import { Link, navigate, useLocation } from './router.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Auth from './pages/Auth.jsx';
import Match from './pages/Match.jsx';
import PredictHub from './pages/PredictHub.jsx';
import Me from './pages/Me.jsx';
import Admin from './pages/Admin.jsx';
import NotFound from './pages/NotFound.jsx';
import { DEFAULT_MATCH } from './config.js';
import { Logo, Icon } from './components/Bits.jsx';

function ThemeToggle() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'dark');
  const flip = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('krikbuzz.theme', next); } catch { /* private mode: the choice just won't persist */ }
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', next === 'dark' ? '#0a0f1f' : '#f2f4f9');
    setTheme(next);
  };
  return (
    <button type="button" className="icon-btn" onClick={flip} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  );
}

// One live connection per match. Keyed by match id, so switching match starts a clean one.
function Live({ matchId, children }) {
  const live = useLive(matchId);
  return children({ ...live, matchId });
}

export default function App() {
  const { path, search } = useLocation();
  const [user, setUser] = useState(() => session.get()?.user ?? null);
  const [lastMatch, setLastMatch] = useState(DEFAULT_MATCH);
  const query = new URLSearchParams(search);

  // A stored token may have expired; confirm it with the server once.
  useEffect(() => { if (user) api('/api/auth/me').then((r) => setUser(r.user)).catch(() => setUser(null)); }, []); // eslint-disable-line

  const logout = () => { session.clear(); setUser(null); navigate('/'); };
  const auth = { user, setUser, logout };

  // /match and the old /insights link both open the last match.
  const watch = path.match(/^\/match\/([\w-]+)$/)?.[1] ?? (path === '/match' || path === '/insights' ? lastMatch : null);
  const section = watch ? '/match' : path;
  useEffect(() => { if (watch) setLastMatch(watch); }, [watch]);

  useEffect(() => { document.title = TITLES[section] ?? 'Krikbuzz Live'; }, [section]);
  // Move focus to the page heading on navigation so keyboard and screen-reader users land in the right place.
  useEffect(() => { const h = document.getElementById('page-h'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } }, [path]);

  const chosen = query.get('m') || lastMatch;
  const withLive = (id, render) => <Live key={id} matchId={id}>{render}</Live>;
  const page = path === '/' ? <Dashboard auth={auth} />
    : path === '/login' || path === '/signup' ? <Auth mode={path === '/login' ? 'login' : 'signup'} auth={auth} next={query.get('next')} />
    : watch ? withLive(watch, (live) => <Match live={live} auth={auth} />)
    : path === '/predict' ? withLive(chosen, (live) => <PredictHub live={live} auth={auth} />)
    : path === '/me' ? withLive(chosen, (live) => <Me live={live} auth={auth} />)
    : path === '/admin' ? withLive(chosen, (live) => <Admin live={live} auth={auth} />)
    : <NotFound />;

  const bare = path === '/login' || path === '/signup';
  const NAV = [['/', 'Matches', 'home'], [`/match/${lastMatch}`, 'Watch', 'live', '/match'], ['/predict', 'Predict', 'target'], ['/me', 'Profile', 'user']];
  const items = user?.role === 'admin' ? [...NAV, ['/admin', 'Admin', 'shield']] : NAV;
  const navLinks = () => items.map(([to, label, icon, key]) => (
    <Link key={label} to={to} aria-current={section === (key ?? to) ? 'page' : undefined}><Icon name={icon} />{label}</Link>
  ));
  return (
    <div className={`shell ${bare ? 'bare' : ''}`}>
      <a className="skip" href="#main">Skip to content</a>
      <header className="nav">
        <div className="nav-in">
          <Link to="/" className="logo-link" aria-label="Krikbuzz Live, home"><Logo /></Link>
          <nav className="nav-links" aria-label="Main">{navLinks()}</nav>
          <div className="nav-auth">
            <ThemeToggle />
            {user ? (
              <>
                <Link to="/me" className="who" title={user.email}>
                  <span className="who-dot" aria-hidden="true">{[...user.name.trim()][0]?.toUpperCase()}</span>
                  <span className="who-name">{user.name}</span>{user.role === 'admin' && <b className="tag">admin</b>}
                </Link>
                <button className="btn quiet sm hide-m" onClick={logout}>Log out</button>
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
      {!bare && (
        <footer className="foot">
          <div className="wrap foot-in">
            <p>Prototype. Every match, team and player is simulated by our own engine.</p>
            <nav aria-label="Footer"><a href="https://github.com/Ganath-Avinash/KrikBuzz" rel="noreferrer">Source code</a></nav>
          </div>
        </footer>
      )}
      {!bare && <nav className="bottom" aria-label="App">{navLinks()}</nav>}
    </div>
  );
}

const TITLES = {
  '/': 'Krikbuzz Live: matches on now',
  '/match': 'Match centre · Krikbuzz Live',
  '/predict': 'Predict the next over · Krikbuzz Live',
  '/login': 'Log in · Krikbuzz Live',
  '/signup': 'Sign up · Krikbuzz Live',
  '/me': 'Profile · Krikbuzz Live',
  '/admin': 'Admin · Krikbuzz Live',
};
