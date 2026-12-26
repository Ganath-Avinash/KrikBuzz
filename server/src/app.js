import express from 'express';
import cors from 'cors';
import { authMiddleware } from './auth/middleware.js';
import { authRoutes } from './auth/routes.js';
import { matchRoutes } from './matches/routes.js';
import { predictionRoutes } from './predictions/routes.js';
import { errorHandler } from './util/errors.js';

// Builds the Express app. Takes its dependencies as arguments so tests can inject a test DB.
export function createApp(ctx) {
  const { config } = ctx;
  const auth = authMiddleware(ctx);
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: config.corsOrigins.length ? config.corsOrigins : true }));
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes({ ...ctx, auth }));

  app.use('/api/matches', matchRoutes({ ...ctx, auth }));
  app.use('/api/matches', predictionRoutes({ ...ctx, auth }));

  // Kept as a tiny role-check probe used by the contract tests.
  app.get('/api/admin/ping', ...auth.requireRole('admin'), (_req, res) => res.json({ ok: true }));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use(errorHandler);
  return { app, auth };
}
