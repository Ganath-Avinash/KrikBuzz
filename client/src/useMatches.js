import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

// The match list with live scores, refreshed every few seconds while the tab is visible.
export function useMatches(everyMs = 4000) {
  const [matches, setMatches] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setMatches((await api('/api/matches')).matches); setError(''); } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, everyMs);
    const wake = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', wake);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', wake); };
  }, [load, everyMs]);

  return { matches, error, reload: load };
}
