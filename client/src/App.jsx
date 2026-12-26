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
import { Logo, ConnPill } from './components/Bits.jsx';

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
          <ConnPill conn={live.state.conn} />
          <div className="nav-auth">
            {user ? (
              <>
                <span className="who" title={user.email}>{user.name}{user.role === 'admin' && <b className="tag">admin</b>}</span>
                <button className="btn quiet sm" onClick={logout}>Log out</button>
              </>
            ) : !bare && (
              <>
                <Link to="/login" className="btn quiet sm">Log in</Link>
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
