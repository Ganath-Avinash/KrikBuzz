import express from 'express';
import cors from 'cors';
import { authMiddleware } from './auth/middleware.js';
import { authRoutes } from './auth/routes.js';
import { matchRoutes } from './matches/routes.js';
import { predictionRoutes } from './predictions/routes.js';
import { chatRoutes } from './chat/routes.js';
import { RateLimiter } from './chat/rateLimit.js';
import { createModerator } from './chat/moderation.js';
import { createGroq } from './ai/groq.js';
import { askRoutes } from './ai/routes.js';
import { summaryRoutes } from './ai/summary.js';
import { pushRoutes } from './push/routes.js';
import { createPush } from './push/service.js';
import { errorHandler } from './util/errors.js';
import { rejectNullBytes } from './util/validate.js';

// Builds the Express app. Takes its dependencies as arguments so tests can inject a test DB.
export function createApp(ctx) {
  const { config } = ctx;
  const auth = authMiddleware(ctx);
  const groq = ctx.groq ?? createGroq({ apiKey: config.groqApiKey, model: config.groqModel });
  const push = ctx.push ?? createPush({ pool: ctx.pool, config });
  const limiter = ctx.limiter ?? new RateLimiter({ limit: 5, windowMs: 10_000 });
  setInterval(() => limiter.sweep(), 60_000).unref();
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind Render's proxy: req.ip is the real client
  app.use(cors({ origin: config.corsOrigins.length ? config.corsOrigins : true }));
  app.use((_req, res, next) => { // cheap hardening headers; this API only serves JSON
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 'Cache-Control': 'no-store' });
    next();
  });
  app.use(express.json({ limit: '10kb' }));
  app.use(rejectNullBytes);

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes({ ...ctx, auth }));

  app.use('/api/matches', matchRoutes({ ...ctx, auth }));
  app.use('/api/matches', predictionRoutes({ ...ctx, auth }));
  app.use('/api/matches', askRoutes({ ...ctx, auth, groq }));
  app.use('/api/matches', summaryRoutes({ ...ctx, groq }));
  app.use('/api/push', pushRoutes({ ...ctx, push }));
  app.use('/api/matches', chatRoutes({ ...ctx, auth, limiter, moderate: createModerator({ groq }) }));

  // Kept as a tiny role-check probe used by the contract tests.
  app.get('/api/admin/ping', ...auth.requireRole('admin'), (_req, res) => res.json({ ok: true }));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use(errorHandler);
  return { app, auth, groq, limiter, push };
}
