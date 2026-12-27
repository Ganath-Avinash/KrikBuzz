import { useState } from 'react';
import { Link } from '../router.jsx';
import { useMatches } from '../useMatches.js';
import { teamLook } from '../teams.js';
import { battingSide, matchStatus, sideScore } from '../matchStatus.js';
import Crest from '../components/Crest.jsx';
import { STADIUM, matchPhoto } from '../photos.js';
import { Chip, ErrorBox } from '../components/Bits.jsx';

const colours = (m) => ({ '--a': teamLook(m.teamA).color, '--b': teamLook(m.teamB).color });

function ScoreText({ score }) {
  if (!score) return <span className="yet">Yet to bat</span>;
  return <span className="sc"><b>{score.runs}/{score.wickets}</b> <small>{score.overs} ov</small></span>;
}

function LastBalls({ balls }) {
  if (!balls?.length) return null;
  const words = balls.map((b) => (b.wicket ? 'wicket' : b.extraType === 'wd' ? 'wide' : b.extraType === 'nb' ? 'no ball' : b.totalRuns)).join(', ');
  return (
    <div className="last">
      <span className="sr-only">Last balls: {words}</span>
      <ol className="chips sm" aria-hidden="true">{balls.map((b) => <li key={b.seq}><Chip ball={b} /></li>)}</ol>
    </div>
  );
}

function Hero({ match }) {
  const innings = match.live?.innings ?? [];
  const batting = battingSide(innings);
  return (
    <section className="hero art pic" style={{ ...colours(match), '--photo': STADIUM }} aria-labelledby="page-h">
      <div className="wrap hero-in">
        <p className="meta"><span className="live-tag">Live</span> {match.competition}, {match.totalOvers} overs a side</p>
        <h1 id="page-h" className="sr-only">Live cricket: {match.teamA} against {match.teamB}</h1>
        <div className="versus">
          {[[match.teamA, 1], [match.teamB, 2]].map(([name, side]) => (
            <div key={name} className={`side s${side} ${batting === side ? 'on' : ''}`}>
              <Crest team={name} size={88} />
              <p className="side-name">{name}</p>
              <p className="side-score"><ScoreText score={sideScore(innings, side)} /></p>
            </div>
          ))}
          <span className="v" aria-hidden="true">v</span>
        </div>
        <p className="hero-status">{matchStatus(match, innings)}</p>
        <LastBalls balls={match.live?.recent} />
        <div className="cta">
          <Link to={`/match/${match.id}`} className="btn primary lg">Watch live</Link>
          <Link to={`/predict?m=${match.id}`} className="btn glass lg">Predict the next over</Link>
        </div>
      </div>
    </section>
  );
}

function MatchCard({ match }) {
  const innings = match.live?.innings ?? [];
  return (
    <li className="mcard">
      <div className="mcard-art art pic" style={{ ...colours(match), '--photo': matchPhoto(match.id) }} aria-hidden="true">
        <Crest team={match.teamA} size={58} /><span className="v">v</span><Crest team={match.teamB} size={58} />
        <span className="live-tag">Live</span>
      </div>
      <div className="mcard-body">
        <p className="meta">{match.competition}, {match.totalOvers} overs</p>
        <h3><Link to={`/match/${match.id}`} className="stretch"><span className="sr-only">{match.teamA} against {match.teamB}</span></Link></h3>
        <ul className="teams">
          {[[match.teamA, 1], [match.teamB, 2]].map(([name, side]) => (
            <li key={name}><Crest team={name} size={22} /><span className="tn">{name}</span><ScoreText score={sideScore(innings, side)} /></li>
          ))}
        </ul>
        <p className="status-line">{matchStatus(match, innings)}</p>
        <LastBalls balls={match.live?.recent} />
      </div>
    </li>
  );
}

export default function Dashboard({ auth }) {
  const { matches, error, reload } = useMatches();
  const [filter, setFilter] = useState('All');

  if (!matches) return (
    <div className="wrap sec">
      <h1 id="page-h">Live cricket</h1>
      {error ? <ErrorBox message={`Couldn't load the matches (${error}). Retrying automatically.`} onRetry={reload} /> : (
        <>
          <p className="muted" role="status">Waking the match server. The first load can take up to a minute.</p>
          <div className="cards" aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="mcard ghost" />)}</div>
        </>
      )}
    </div>
  );
  if (matches.length === 0) return <div className="wrap sec"><h1 id="page-h">Live cricket</h1><p className="muted">No matches are running right now.</p></div>;

  const featured = matches.find((m) => m.id === 'demo') ?? matches[0];
  const comps = ['All', ...new Set(matches.map((m) => m.competition).filter(Boolean))];
  const shown = matches.filter((m) => filter === 'All' || m.competition === filter);

  return (
    <>
      <Hero match={featured} />
      <section className="wrap sec" aria-labelledby="live-h">
        <div className="sec-top">
          <h2 id="live-h">Live now</h2>
          <div className="filters" role="group" aria-label="Filter by competition">
            {comps.map((c) => (
              <button key={c} type="button" className="pill" aria-pressed={filter === c} onClick={() => setFilter(c)}>
                {c} <span>{c === 'All' ? matches.length : matches.filter((m) => m.competition === c).length}</span>
              </button>
            ))}
          </div>
        </div>
        {error && <p className="banner warn" role="status">Scores may be out of date: {error}</p>}
        <ul className="cards">{shown.map((m) => <MatchCard key={m.id} match={m} />)}</ul>
      </section>

      <section className="wrap sec how" aria-labelledby="how-h">
        <h2 id="how-h">In every match</h2>
        <div className="how-grid">
          <div><h3>Never miss a ball</h3><p>If your connection drops, the match centre replays what you missed, in order, then carries on live.</p></div>
          <div><h3>Call the next over</h3><p>Pick 0-5, 6-10 or 11+ runs before it starts. A right call scores 10 points, one bucket off scores 3.</p></div>
          <div><h3>Ask and chat</h3><p>Questions are answered from the match's own scorecard. Chat is moderated before anyone sees it.</p></div>
        </div>
        {!auth.user && <p className="join">You can watch without an account. <Link to="/signup">Create an account</Link> to predict and chat.</p>}
      </section>
    </>
  );
}
