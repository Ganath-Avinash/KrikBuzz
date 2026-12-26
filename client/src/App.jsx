import { useEffect, useState } from 'react';
import { api, session } from './api.js';
import { useLive } from './useLive.js';
import { Link, navigate, useLocation } from './router.jsx';
import Landing from './pages/Landing.jsx';
import Auth from './pages/Auth.jsx';
import Match from './pages/Match.jsx';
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
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', next === 'dark' ? '#0a0f0d' : '#f6f7f6');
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
    : path === '/me' ? <Me live={live} auth={auth} />
    : path === '/admin' ? <Admin live={live} auth={auth} />
    : <NotFound />;

  const bare = path === '/login' || path === '/signup';
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="nav">
        <div className="wrap nav-in">
          <Link to="/" className="logo-link" aria-label="Krikbuzz Live, home"><Logo /></Link>
          <nav aria-label="Main" className="nav-links">
            <Link to="/match" aria-current={path === '/match' ? 'page' : undefined}>Match centre</Link>
            {user && <Link to="/me" aria-current={path === '/me' ? 'page' : undefined}>My predictions</Link>}
            {user?.role === 'admin' && <Link to="/admin" aria-current={path === '/admin' ? 'page' : undefined}>Admin</Link>}
          </nav>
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
      {!bare && (
        <nav className="bottom" aria-label="App">
          <Link to="/" aria-current={path === '/' ? 'page' : undefined}><Icon name="home" />Home</Link>
          <Link to="/match" aria-current={path === '/match' ? 'page' : undefined}><Icon name="live" />Live</Link>
          <Link to="/me" aria-current={path === '/me' ? 'page' : undefined}><Icon name="target" />Predictions</Link>
          {user?.role === 'admin'
            ? <Link to="/admin" aria-current={path === '/admin' ? 'page' : undefined}><Icon name="shield" />Admin</Link>
            : !user && <Link to="/login"><Icon name="user" />Log in</Link>}
        </nav>
      )}
      {!bare && path !== '/match' && (
        <footer className="foot">
          <div className="wrap foot-in">
            <Logo />
            <p className="muted sm-text">Krikbuzz Live is a demo build: the match is simulated, one ball every 3 seconds.</p>
            <nav aria-label="Footer"><Link to="/match">Match centre</Link><Link to="/login">Log in</Link><Link to="/signup">Sign up</Link>
              <a href="https://github.com/Ganath-Avinash/KrikBuzz" rel="noreferrer">Source</a></nav>
          </div>
        </footer>
      )}
    </>
  );
}

const TITLES = {
  '/': 'Krikbuzz Live: every ball, the second it is bowled',
  '/match': 'Match centre · Krikbuzz Live',
  '/login': 'Log in · Krikbuzz Live',
  '/signup': 'Sign up · Krikbuzz Live',
  '/me': 'My predictions · Krikbuzz Live',
  '/admin': 'Admin · Krikbuzz Live',
};
