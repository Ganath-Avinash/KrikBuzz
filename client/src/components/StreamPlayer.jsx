import { STREAM_URL, youtubeEmbed } from '../config.js';
import { Icon } from './Bits.jsx';
import Crest from './Crest.jsx';
import { teamLook } from '../teams.js';

// Stand-in for the live broadcast. The scoreboard and feed next to it come from the simulation engine,
// not from this video, and the note under it says so.
export default function StreamPlayer({ state }) {
  const src = STREAM_URL ? youtubeEmbed(STREAM_URL) : null;
  return (
    <figure className="stream">
      <div className={`stream-frame ${src ? '' : 'idle'}`}>
        {src ? (
          <iframe src={src} title="Sample cricket video (prototype stand-in for the live stream)" loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
        ) : (
          <div className="stream-empty art" style={{ '--a': teamLook(state.match.teamA).color, '--b': teamLook(state.match.teamB).color }}>
            <div className="stream-crests" aria-hidden="true"><Crest team={state.match.teamA} size={52} /><span className="v">v</span><Crest team={state.match.teamB} size={52} /></div>
            <p><strong>Live video goes here</strong></p>
            <p className="muted sm-text">No sample video is set yet. The score and ball-by-ball feed are live.</p>
          </div>
        )}
        <span className="stream-badge"><i aria-hidden="true" />{state.conn === 'live' ? 'Match live' : 'Reconnecting'}</span>
      </div>
      <figcaption className="stream-note">
        <Icon name="info" size={16} />
        <span><strong>Prototype:</strong> sample video. In a real match the live stream would play here. The score and ball-by-ball feed come from our simulation engine.</span>
      </figcaption>
    </figure>
  );
}
