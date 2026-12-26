export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const MATCH_ID = 'demo';

export function wsUrl(matchId, since) {
  const base = API_BASE || window.location.origin;
  const u = new URL('/ws', base);
  u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
  u.searchParams.set('matchId', matchId);
  u.searchParams.set('since', String(since));
  return u.toString();
}
