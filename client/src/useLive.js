import { useEffect, useReducer, useRef, useState } from 'react';
import { api } from './api.js';
import { wsUrl } from './config.js';
import { initial, reducer } from './reducer.js';
import { loadSnapshot, saveSnapshot } from './offline.js';

// Owns the whole realtime lifecycle: snapshot -> WebSocket(since=lastSeq) -> reconnect with backoff.
export function useLive(matchId) {
  const [state, dispatch] = useReducer(reducer, initial);
  const [offlineCopy, setOfflineCopy] = useState(null); // { savedAt } while showing a saved copy instead of live data
  const lastSeq = useRef(0);
  lastSeq.current = Math.max(lastSeq.current, state.lastSeq);

  const load = async () => {
    try {
      const data = await api(`/api/matches/${matchId}`);
      // Set now, not on the next render: the socket opens right after this and must not ask for seq 0.
      lastSeq.current = Math.max(lastSeq.current, data.match.lastSeq);
      dispatch({ type: 'snapshot', data });
      saveSnapshot(matchId, data); setOfflineCopy(null);
      api(`/api/matches/${matchId}/leaderboard`).then((r) => dispatch({ type: 'leaderboard', leaderboard: r.leaderboard })).catch(() => {});
      api(`/api/matches/${matchId}/chat`).then((r) => dispatch({ type: 'chat_history', messages: r.messages })).catch(() => {});
      return true;
    } catch (e) {
      // No network: show the last saved scorecard (once) and keep retrying in the background.
      const saved = loadSnapshot(matchId);
      if (saved && lastSeq.current === 0) { dispatch({ type: 'snapshot', data: saved.data }); setOfflineCopy({ savedAt: saved.savedAt }); }
      else if (!saved) dispatch({ type: 'error', error: e.message });
      return false;
    }
  };

  // The caller remounts this hook (by React key) when the match changes, so one mount is one match.
  useEffect(() => {
    let ws; let stopped = false; let attempt = 0; let retryTimer; let pingTimer; let pongTimer;
    let started = false;

    const connect = () => {
      if (stopped) return;
      dispatch({ type: 'conn', conn: attempt === 0 ? 'connecting' : 'reconnecting' });
      ws = new WebSocket(wsUrl(matchId, lastSeq.current));  // the reconnect contract: ask for everything after our last seq
      const reconnecting = attempt > 0;
      ws.onopen = () => {
        if (reconnecting) dispatch({ type: 'resume', from: lastSeq.current, at: Date.now() });
        attempt = 0;
        dispatch({ type: 'conn', conn: 'live' });
        pingTimer = setInterval(() => {
          if (ws.readyState !== 1) return;
          ws.send('{"type":"ping"}');
          pongTimer = setTimeout(() => ws.close(), 5000); // no pong: the link is dead, force a reconnect
        }, 12000);
      };
      ws.onmessage = (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch { return; }
        if (m.type === 'pong') { clearTimeout(pongTimer); return; }
        if (m.type === 'ball') dispatch({ type: 'ball', ball: m, at: Date.now() });
        else if (m.type === 'commentary') dispatch({ type: 'commentary', msg: m });
        else if (m.type === 'leaderboard') dispatch({ type: 'leaderboard', leaderboard: m.leaderboard });
        else if (m.type === 'over_result') dispatch({ type: 'over_result', msg: m });
        else if (m.type === 'chat') dispatch({ type: 'chat', msg: m });
      };
      ws.onclose = (ev) => {
        clearInterval(pingTimer); clearTimeout(pongTimer);
        if (stopped) return;
        dispatch({ type: 'conn', conn: 'reconnecting' });
        const delay = Math.min(10000, 500 * 2 ** attempt) * (0.5 + Math.random() / 2); // exponential backoff + jitter
        attempt += 1;
        retryTimer = setTimeout(connect, delay);
      };
      ws.onerror = () => ws.close();
    };

    (async () => {
      // Keep retrying the first load (cold-started free hosts can take a while to wake up).
      while (!stopped && !(await load())) await new Promise((r) => setTimeout(r, 3000));
      if (!stopped && !started) { started = true; connect(); }
    })();

    const wake = () => { if (!stopped && started && (!ws || ws.readyState > 1)) { clearTimeout(retryTimer); attempt = 0; connect(); } };
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
    return () => { stopped = true; clearTimeout(retryTimer); clearInterval(pingTimer); clearTimeout(pongTimer); window.removeEventListener('online', wake); ws?.close(); };
  }, []);

  return { state, dispatch, reload: load, offlineCopy };
}
