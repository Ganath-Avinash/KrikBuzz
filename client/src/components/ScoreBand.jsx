import { matchPhoto } from '../photos.js';
import { teamLook } from '../teams.js';
import { battingSide, inningsList, matchStatus, sideScore } from '../matchStatus.js';
import Crest from './Crest.jsx';

// The header of a match centre: both teams, both scores and one line on where the match stands.
export default function ScoreBand({ state }) {
  const { match } = state;
  const innings = inningsList(state.innings);
  const batting = battingSide(innings);
  const cur = innings.find((i) => i.innings === batting);
  return (
    <section className="band art pic" style={{ '--photo': matchPhoto(match.id), '--a': teamLook(match.teamA).color, '--b': teamLook(match.teamB).color }} aria-labelledby="page-h">
      <div className="wrap">
        <p className="meta">
          <span className={`live-tag ${state.conn === 'live' ? '' : 'off'}`} role="status">{state.conn === 'live' ? 'Live' : state.conn === 'reconnecting' ? 'Reconnecting' : 'Connecting'}</span>
          {match.competition && `${match.competition}, `}{match.totalOvers} overs a side
        </p>
        <h1 id="page-h" className="sr-only">{match.teamA} against {match.teamB}</h1>
        <div className="band-teams">
          {[[match.teamA, 1], [match.teamB, 2]].map(([name, side]) => {
            const s = sideScore(innings, side);
            return (
              <div key={name} className={`band-side s${side} ${batting === side ? 'on' : ''}`}>
                <Crest team={name} size={48} />
                <p className="band-name">{name}{batting === side && <span className="sr-only"> (batting)</span>}</p>
                {s ? <p className="band-score"><span aria-label={`${s.runs} runs for ${s.wickets} wickets`}>{s.runs}/{s.wickets}</span> <small>{s.overs} ov</small></p>
                  : <p className="band-score yet">Yet to bat</p>}
              </div>
            );
          })}
        </div>
        <p className="band-status"><strong>{matchStatus(match, innings)}</strong>{cur && <span>Run rate {cur.runRate.toFixed(2)}</span>}{cur?.target && <span>Target {cur.target}</span>}</p>
      </div>
    </section>
  );
}
