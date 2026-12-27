import { sendNotification } from 'web-push';
import { getMatch } from '../matches/repo.js';

// Browsers only ever give out endpoints on their vendor's push service. Checking the host stops someone from
// registering an arbitrary URL and making this server send requests to it.
// Only Chrome's FCM host, not every *.googleapis.com name (those include public storage buckets anyone can create).
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/, /(^|\.)push\.apple\.com$/];
export function validEndpoint(endpoint) {
  try { const u = new URL(endpoint); return u.protocol === 'https:' && endpoint.length < 600 && PUSH_HOSTS.some((re) => re.test(u.hostname)); } catch { return false; }
}

const MAX_SUBSCRIPTIONS = 5000;

export const wicketPayload = (dto, match) => ({
  title: `Wicket! ${match ? `${match.team_a} v ${match.team_b}` : 'Krikbuzz Live'}`,
  body: `${dto.dismissed || dto.batter} ${dto.wicketKind ?? 'out'}${dto.wicketKind === 'run out' ? '' : `, bowler ${dto.bowler}`}. ${dto.score.runs}/${dto.score.wickets} after ${dto.score.overs} overs.`,
  tag: `wicket-${dto.matchId}`, url: `/match/${dto.matchId}`,
});

// Web push is switched on only when both VAPID keys are set. Without them every method is a harmless no-op.
export function createPush({ pool, config, send = sendNotification }) {
  const enabled = !!(config.vapidPublicKey && config.vapidPrivateKey);
  const options = enabled ? { vapidDetails: { subject: config.vapidSubject, publicKey: config.vapidPublicKey, privateKey: config.vapidPrivateKey }, TTL: 60 } : null;

  return {
    enabled,
    publicKey: enabled ? config.vapidPublicKey : null,

    async subscribe(sub, matchId) {
      const { rows: [{ n }] } = await pool.query('SELECT count(*)::int AS n FROM push_subscriptions');
      if (n >= MAX_SUBSCRIPTIONS) return false;
      await pool.query(
        `INSERT INTO push_subscriptions (endpoint, p256dh, auth, match_id) VALUES ($1,$2,$3,$4)
         ON CONFLICT (endpoint) DO UPDATE SET p256dh = $2, auth = $3, match_id = $4`,
        [sub.endpoint, sub.keys.p256dh, sub.keys.auth, matchId ?? null]);
      return true;
    },

    async unsubscribe(endpoint) { await pool.query('DELETE FROM push_subscriptions WHERE endpoint = $1', [endpoint]); },

    // Called once per stored ball by the instance that runs the simulator, so a wicket is never pushed twice.
    async notifyWicket(dto) {
      if (!enabled || !dto.wicket) return 0;
      const { rows } = await pool.query('SELECT * FROM push_subscriptions WHERE match_id IS NULL OR match_id = $1', [dto.matchId]);
      if (!rows.length) return 0;
      const payload = JSON.stringify(wicketPayload(dto, await getMatch(pool, dto.matchId)));
      let sent = 0;
      await Promise.all(rows.map(async (r) => {
        try { await send({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, payload, options); sent += 1; }
        catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await pool.query('DELETE FROM push_subscriptions WHERE endpoint = $1', [r.endpoint]); }
      }));
      return sent;
    },
  };
}
