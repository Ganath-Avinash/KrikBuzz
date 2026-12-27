import { useEffect, useRef, useState } from 'react';
import { alertsSupported, disableAlerts, enableAlerts, getPref, showWicket } from '../push.js';

// Toggle for wicket notifications. When the server has push keys this is a real web push (tab can be closed);
// otherwise it alerts from the live feed while the page is open.
export default function WicketAlerts({ state }) {
  const matchId = state.match.id;
  const [pref, setPref] = useState(() => { const p = getPref(); return alertsSupported() && p && p.matchId === matchId && Notification.permission === 'granted' ? p : null; });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const seen = useRef(state.lastSeq); // only balls after the page opened (or alerts were switched on) can alert

  useEffect(() => {
    if (pref?.mode !== 'inapp' || state.lastSeq <= seen.current) return;
    const fresh = state.balls.filter((b) => b.seq > seen.current && b.wicket);
    seen.current = state.lastSeq;
    if (state.resume) return; // replayed after a reconnect: those wickets are old news
    for (const b of fresh) showWicket(b, state.match);
  }, [state.lastSeq]);

  if (!alertsSupported()) return null;
  const toggle = async () => {
    setBusy(true); setError('');
    try {
      if (pref) { await disableAlerts(); setPref(null); }
      else { seen.current = state.lastSeq; setPref(await enableAlerts(matchId)); }
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="alerts">
      <button type="button" className={`btn secondary sm${pref ? ' on' : ''}`} onClick={toggle} aria-pressed={!!pref} disabled={busy}>
        {pref ? '🔔 Wicket alerts on' : '🔕 Alert me on wickets'}
      </button>
      {pref?.mode === 'inapp' && <span className="hint">Alerts show while this page is open.</span>}
      {error && <span role="alert" className="error">{error}</span>}
    </div>
  );
}
