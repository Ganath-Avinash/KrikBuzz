import { Link } from '../router.jsx';
import Scoreboard from '../components/Scoreboard.jsx';
import { Chip, describe } from '../components/Bits.jsx';

export default function Landing({ live, auth }) {
  const { state } = live;
  const latest = state.balls[0];
  return (
    <>
      <section className="hero wrap">
        <div className="hero-copy">
          <p className="kicker">Live cricket match centre</p>
          <h1 id="page-h">Every ball, the second it is bowled.</h1>
          <p className="lead">Score, ball-by-ball commentary, over predictions, fan chat and a match Q&amp;A on one screen. A demo match is always on, so there is always a ball to watch.</p>
          <div className="cta">
            <Link to="/match" className="btn primary lg">Watch the live match</Link>
            {!auth.user && <Link to="/signup" className="btn secondary lg">Create an account</Link>}
          </div>
          <p className="muted sm-text">No account needed to watch. Log in to predict overs and join the chat.</p>
        </div>
        <div className="hero-bug">
          <Scoreboard state={state} compact headingId="hero-bug" />
          {latest && (
            <p className="ticker" role="status" aria-live="off">
              <Chip ball={latest} /> <span><strong>{latest.over}.{latest.ball}</strong> {latest.bowler} to {latest.batter}, {describe(latest).toLowerCase()}</span>
            </p>
          )}
        </div>
      </section>

      <section className="wrap sec" aria-labelledby="f-h">
        <h2 id="f-h" className="sec-h">Everything a fan keeps the app open for</h2>
        <div className="bento">
          <article className="tile t-feed">
            <h3>Ball-by-ball feed</h3>
            <p>Every delivery is stored with a sequence number. The scorecard shows runs, wickets, overs and run rate, counted from legal balls only. Each ball gets one line of AI commentary, written from that ball's data alone.</p>
          </article>
          <article className="tile t-pred">
            <h3>Over predictions</h3>
            <p>Before an over starts, pick how many runs it will bring: 0-5, 6-10 or 11+. Right bucket scores 10, the next bucket over scores 3.</p>
            <Link to="/match" className="more">See the leaderboard</Link>
          </article>
          <article className="tile t-chat">
            <h3>Fan chat</h3>
            <p>Realtime chat per match. Five messages per ten seconds, and abusive messages are blocked before anyone sees them.</p>
          </article>
          <article className="tile t-ask">
            <h3>Ask the match</h3>
            <p>Try &ldquo;Who is the top scorer?&rdquo; Answers come from the stored match data. If the data cannot answer, it says so.</p>
          </article>
        </div>
      </section>

      <section className="band" aria-labelledby="r-h">
        <div className="wrap split">
          <div>
            <h2 id="r-h" className="sec-h">Reconnect without missing a ball</h2>
            <p className="lead">When the connection drops, the app remembers the last ball you saw. On reconnect it asks the server for everything after that ball, shows the missed deliveries in order, and only then continues with live ones.</p>
          </div>
          <ol className="steps">
            <li><b>1</b><span>Example: the connection drops after ball 412.</span></li>
            <li><b>2</b><span>App reconnects and sends <code>since=412</code>.</span></li>
            <li><b>3</b><span>Balls 413 onward arrive in order, then live play resumes.</span></li>
          </ol>
        </div>
      </section>

      <section className="wrap sec" aria-labelledby="p-h">
        <h2 id="p-h" className="sec-h">How a prediction works</h2>
        <ol className="how">
          <li><h3>Pick a bucket</h3><p>Before the over starts: 0-5, 6-10 or 11+ runs. One prediction per over.</p></li>
          <li><h3>It locks</h3><p>The moment the over's first ball is bowled, predictions close for everyone.</p></li>
          <li><h3>Points land</h3><p>When the over ends, the leaderboard updates live. 10 for a hit, 3 for one bucket off.</p></li>
        </ol>
      </section>

      <section className="wrap sec final">
        <h2 className="sec-h">The match is on right now.</h2>
        <div className="cta center">
          <Link to="/match" className="btn primary lg">Open the match centre</Link>
          {!auth.user && <Link to="/login" className="btn quiet lg">I already have an account</Link>}
        </div>
      </section>
    </>
  );
}
