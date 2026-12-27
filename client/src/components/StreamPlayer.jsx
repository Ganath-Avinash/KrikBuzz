import { useEffect, useRef } from 'react';
import { STREAM_URL, startSecond, youtubeEmbed } from '../config.js';
import { Icon } from './Bits.jsx';
import Crest from './Crest.jsx';
import { teamLook } from '../teams.js';

// Stand-in for the live broadcast. The scoreboard and feed next to it come from the simulation engine,
// not from this video, and the note under it says so.
// YouTube's player API, loaded once and only when a video is on screen.
let api;
const loadApi = () => (api ??= new Promise((resolve) => {
  if (window.YT?.Player) return resolve(window.YT);
  window.onYouTubeIframeAPIReady = () => resolve(window.YT);
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  document.head.append(s);
}));

// Jumps back to the start point when the video ends, so it plays round and round from where play is under way.
function useLoop(src) {
  const frame = useRef(null);
  useEffect(() => {
    if (!src) return undefined;
    let gone = false;
    loadApi().then((YT) => {
      if (gone || !frame.current) return;
      new YT.Player(frame.current, { events: { onStateChange: (e) => {
        if (e.data === 0) { e.target.seekTo(startSecond(src), true); e.target.playVideo(); } // 0 = ended
      } } });
    });
    return () => { gone = true; };
  }, [src]);
  return frame;
}

export default function StreamPlayer({ state }) {
  // Plays by itself (muted), like a live stream, unless the fan has asked their device for less motion.
  const src = youtubeEmbed(STREAM_URL, { autoplay: !window.matchMedia('(prefers-reduced-motion: reduce)').matches });
  const frame = useLoop(src);
  return (
    <figure className="stream">
      <div className={`stream-frame ${src ? '' : 'idle'}`}>
        {src ? (
          <iframe ref={frame} src={src} title="Sample cricket video (prototype stand-in for the live stream)" loading="lazy"
            allow="autoplay; accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
        ) : (
          <div className="stream-empty art" style={{ '--a': teamLook(state.match.teamA).color, '--b': teamLook(state.match.teamB).color }}>
            <div className="stream-crests" aria-hidden="true"><Crest team={state.match.teamA} size={52} /><span className="v">v</span><Crest team={state.match.teamB} size={52} /></div>
            <p><strong>Live video goes here</strong></p>
            <p className="muted sm-text">The video link could not be read. The score and ball-by-ball feed are live.</p>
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
