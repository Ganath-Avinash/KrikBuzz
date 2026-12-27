import { Link } from '../router.jsx';
export default function NotFound() {
  return (
    <section className="wrap sec narrow">
      <h1 id="page-h">Page not found</h1>
      <p className="lead">The link may be old or mistyped.</p>
      <div className="cta"><Link to="/" className="btn primary">See live matches</Link><Link to="/match" className="btn secondary">Open the demo match</Link></div>
    </section>
  );
}
