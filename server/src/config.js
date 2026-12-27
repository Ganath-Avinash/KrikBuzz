// Central env parsing. Everything else imports from here, never process.env directly.
// Load server/.env when present (real environment variables win, so Render's settings are never overridden).
try {
  process.loadEnvFile(new URL('../.env', import.meta.url));
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
const env = process.env;

export function loadConfig(overrides = {}) {
  const cfg = {
    port: Number(env.PORT || 8080),
    databaseUrl: env.DATABASE_URL || 'postgres://krik:krik@localhost:5432/krikbuzz',
    jwtSecret: env.JWT_SECRET || 'dev-only-secret-change-me',
    adminEmail: (env.ADMIN_EMAIL || '').toLowerCase(),
    adminPassword: env.ADMIN_PASSWORD || '',
    seedDemoFan: env.SEED_DEMO_FAN === 'true',
    ballMs: Number(env.SIM_BALL_MS || 3000),
    corsOrigins: (env.CORS_ORIGINS || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean),
    groqApiKey: env.GROQ_API_KEY || '',
    groqModel: env.GROQ_MODEL || 'openai/gpt-oss-120b',
    redisUrl: env.REDIS_URL || '',   // optional: set to share the live feed between several API instances
    simulate: env.SIM_ENABLED !== 'false', // exactly ONE instance runs the match simulator; set false on the others
    commentaryMode: env.COMMENTARY_MODE === 'live' ? 'live' : 'bank',
    groqCommentaryModel: env.GROQ_COMMENTARY_MODEL || 'openai/gpt-oss-20b',
    // Web push (optional). Generate once with `npx web-push generate-vapid-keys`; both keys must be set to switch it on.
    vapidPublicKey: env.VAPID_PUBLIC_KEY || '',
    vapidPrivateKey: env.VAPID_PRIVATE_KEY || '',
    vapidSubject: env.VAPID_SUBJECT || 'mailto:admin@krikbuzz.example',
    ...overrides,
  };
  if (env.NODE_ENV === 'production' && cfg.jwtSecret === 'dev-only-secret-change-me') {
    throw new Error('JWT_SECRET must be set in production');
  }
  return cfg;
}
