export const API_BASE = (import.meta.env?.VITE_API_URL || '').replace(/\/$/, '');
export const DEFAULT_MATCH = 'demo';

export function wsUrl(matchId, since) {
  const base = API_BASE || window.location.origin;
  const u = new URL('/ws', base);
  u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
  u.searchParams.set('matchId', matchId);
  u.searchParams.set('since', String(since));
  return u.toString();
}

// The video in the match centre is a stand-in for a real broadcast. It starts two minutes in, where play is under
// way. Set VITE_STREAM_URL to another YouTube link (add ?t=seconds to choose where it starts) to replace it.
// Only YouTube links are accepted; anything else shows the placeholder.
export const STREAM_URL = import.meta.env?.VITE_STREAM_URL || 'https://youtu.be/cn55pi-W-ao?t=120';

// YouTube's own `loop` option restarts from 0:00, so looping is done by seeking back to this second.
export const startSecond = (src) => Number(new URL(src).searchParams.get('start') || 0);

export function youtubeEmbed(url, { autoplay = false } = {}) {
  let u;
  try { u = new URL(url); } catch { return null; }
  const host = u.hostname.replace(/^www\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.slice(1);
  else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    id = u.searchParams.get('v') || (u.pathname.match(/^\/(?:embed|live|shorts)\/([\w-]{11})/) || [])[1] || null;
  }
  if (!id || !/^[\w-]{11}$/.test(id)) return null;
  const start = parseInt(u.searchParams.get('t') || u.searchParams.get('start') || '', 10); // "120" or "120s"
  // Always starts muted. `enablejsapi` lets the player report the end, so it can loop back to the start point.
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1${start > 0 ? `&start=${start}` : ''}&mute=1&enablejsapi=1${autoplay ? '&autoplay=1' : ''}`;
}
