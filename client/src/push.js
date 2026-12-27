import { api } from './api.js';

// Wicket alerts. "push": a real web push subscription (works with the tab closed; needs the server's VAPID keys).
// "inapp": no server keys, so notify from the live feed while the tab is open.
const PREF = 'krikbuzz.alerts';
export const alertsSupported = () => typeof window !== 'undefined' && 'Notification' in window;
export const getPref = (store = globalThis.localStorage) => { try { return JSON.parse(store.getItem(PREF)) || null; } catch { return null; } };
const setPref = (v) => { try { v ? localStorage.setItem(PREF, JSON.stringify(v)) : localStorage.removeItem(PREF); } catch { /* ignore */ } };

export function keyBytes(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

// Returns { mode } or throws an Error with a message for the fan.
export async function enableAlerts(matchId) {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Notifications are blocked. Allow them in your browser settings to get wicket alerts.');
  let mode = 'inapp';
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg && 'PushManager' in window) {
      const { publicKey } = await api('/api/push/key'); // 404 when the server has no VAPID keys
      const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
      await api('/api/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON(), matchId } });
      mode = 'push';
    }
  } catch { mode = 'inapp'; }
  const pref = { mode, matchId };
  setPref(pref);
  return pref;
}

export async function disableAlerts() {
  const pref = getPref(); setPref(null);
  if (pref?.mode === 'push') {
    try {
      const reg = await navigator.serviceWorker.getRegistration(); const sub = await reg?.pushManager.getSubscription();
      if (sub) { await api('/api/push/unsubscribe', { method: 'POST', body: { endpoint: sub.endpoint } }); await sub.unsubscribe(); }
    } catch { /* best effort */ }
  }
}

export async function showWicket(ball, match) {
  const title = `Wicket! ${match.teamA} v ${match.teamB}`;
  const body = `${ball.dismissed || ball.batter} ${ball.wicketKind ?? 'out'}. ${ball.score.runs}/${ball.score.wickets} after ${ball.score.overs} overs.`;
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
  if (reg) reg.showNotification(title, { body, tag: `wicket-${ball.matchId}`, data: { url: `/match/${ball.matchId}` } });
  else new Notification(title, { body });
}
