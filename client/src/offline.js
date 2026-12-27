// Offline scorecard: the last match snapshot is kept in localStorage so the page still shows a scorecard with no network.
const key = (matchId) => `krikbuzz.snap.${matchId}`;

export function saveSnapshot(matchId, data, store = globalThis.localStorage, now = Date.now()) {
  try { store.setItem(key(matchId), JSON.stringify({ savedAt: now, data })); } catch { /* storage full or blocked: offline copy is a bonus */ }
}

export function loadSnapshot(matchId, store = globalThis.localStorage) {
  try {
    const s = JSON.parse(store.getItem(key(matchId)));
    return s && s.data?.match && s.data?.scorecard && Array.isArray(s.data?.recent) ? s : null;
  } catch { return null; }
}
