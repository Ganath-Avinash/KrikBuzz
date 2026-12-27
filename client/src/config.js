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

// The video in the watch centre is a stand-in for a real broadcast. Set VITE_STREAM_URL to a YouTube link
// whose owner allows embedding. Only YouTube links are accepted; anything else shows the placeholder.
export const STREAM_URL = import.meta.env?.VITE_STREAM_URL || '';

export function youtubeEmbed(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  const host = u.hostname.replace(/^www\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.slice(1);
  else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    id = u.searchParams.get('v') || (u.pathname.match(/^\/(?:embed|live|shorts)\/([\w-]{11})/) || [])[1] || null;
  }
  if (!id || !/^[\w-]{11}$/.test(id)) return null;
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`;
}
