import { Link } from '../router.jsx';
import Scoreboard from '../components/Scoreboard.jsx';
import { Chip, chipKind, describe } from '../components/Bits.jsx';

// The hero is the product itself: the live scorebug and last balls below are real data from the demo match.
function LiveCard({ state }) {
  const recent = state.balls.slice(0, 3);
  return (
    <div className="live-card">
      <Scoreboard state={state} compact headingId="hero-bug" />
      {recent.length > 0 && (
        <ol className="mini-feed" aria-label="Latest balls">
          {recent.map((b) => (
            <li key={b.seq} className={chipKind(b)}>
              <span className="ov">{b.over}.{b.ball}</span>
              <span className="txt"><span><strong>{b.batter}</strong>, {describe(b).toLowerCase()}</span>{state.commentary[b.seq] && <em>{state.commentary[b.seq]}</em>}</span>
              <Chip ball={b} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default function Landing({ live, auth }) {
  const { state } = live;
  return (
    <>
      <section className="hero wrap">
        <div className="hero-copy">
          <h1 id="page-h">Every ball, as it&rsquo;s bowled.</h1>
          <p className="lead">A live cricket match centre: score, commentary, over predictions and fan chat on one screen. If your connection drops, it replays the balls you missed, in order.</p>
          <div className="cta">
            <Link to="/match" className="btn primary lg">Watch live</Link>
            {!auth.user && <Link to="/signup" className="btn secondary lg">Create an account</Link>}
          </div>
          <p className="muted sm-text">A demo match is always on, one ball every 3 seconds. Watching needs no account; predicting and chatting do.</p>
        </div>
        <LiveCard state={state} />
      </section>

      <section className="wrap rows" aria-labelledby="f-h">
        <h2 id="f-h" className="sec-h">What you get</h2>

        <article className="rw">
          <div className="rw-copy">
            <h3>Reconnect without missing a ball</h3>
            <p>The app remembers the last ball you saw. When the connection returns it asks the server for everything after that, shows what you missed, then carries on live.</p>
          </div>
          <div className="rw-ui" aria-hidden="true">
            <div className="banner ok"><div><b>Back online.</b> You missed 3 balls, shown in order below.</div>
              <ol className="chips"><li><span className="chip four">4</span></li><li><span className="chip wicket">W</span></li><li><span className="chip normal">1</span></li></ol></div>
            <p className="ex">Example</p>
          </div>
        </article>

        <article className="rw">
          <div className="rw-copy">
            <h3>Predict the next over</h3>
            <p>Pick 0-5, 6-10 or 11+ runs before the over starts. It locks with the first ball. The right bucket scores 10, the neighbouring one 3, and the leaderboard updates when the over ends.</p>
          </div>
          <div className="rw-ui" aria-hidden="true">
            <div className="radios"><span className="radio">0-5</span><span className="radio on">6-10</span><span className="radio">11+</span></div>
            <p className="ex">Example</p>
          </div>
        </article>

        <article className="rw">
          <div className="rw-copy">
            <h3>Chat and ask, with guardrails</h3>
            <p>Chat is realtime, limited to five messages per ten seconds, and abusive messages are blocked before anyone sees them. &ldquo;Ask the match&rdquo; answers from stored match data only, and says so when the data can&rsquo;t answer.</p>
          </div>
          <div className="rw-ui" aria-hidden="true">
            <div className="examples"><span className="btn secondary sm">Who is the top scorer?</span><span className="btn secondary sm">What&rsquo;s the run rate?</span></div>
            <p className="ex">Questions to try</p>
          </div>
        </article>
      </section>

      <section className="wrap final">
        <h2 className="sec-h">The match is on.</h2>
        <div className="cta center">
          <Link to="/match" className="btn primary lg">Open the match centre</Link>
          {!auth.user && <Link to="/login" className="btn quiet lg">Log in</Link>}
        </div>
      </section>
    </>
  );
}
