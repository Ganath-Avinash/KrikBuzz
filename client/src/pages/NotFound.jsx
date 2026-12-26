import { Link } from '../router.jsx';
export default function NotFound() {
  return (
    <section className="wrap sec narrow">
      <p className="kicker">404</p>
      <h1 id="page-h">Page not found</h1>
      <p className="lead">The link may be old or mistyped.</p>
      <div className="cta"><Link to="/" className="btn primary">Back to the home page</Link><Link to="/match" className="btn secondary">Open the match centre</Link></div>
    </section>
  );
}
