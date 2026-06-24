/**
 * Express App Factory
 *
 * WHY THIS FILE EXISTS:
 * Separating app creation from server startup (index.ts) enables:
 *   1. Testing — import the app without starting a server
 *   2. Clarity — middleware stack is visible in one place
 *   3. Flexibility — multiple entry points can share the same app
 *
 * Middleware execution order matters:
 *   Helmet (security headers)
 *   → CORS (cross-origin policy)
 *   → Request logging (pino-http)
 *   → Body parsing (JSON + URL-encoded)
 *   → Routes
 *   → 404 handler
 *   → Global error handler (MUST be last)
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';

import { corsOptions } from './config/cors.js';
import { logger } from './shared/logger.js';
import { healthRouter } from './routes/health.route.js';
import { errorHandler } from './middleware/errorHandler.middleware.js';
import { sendError } from './shared/helpers/response.js';

export function createApp(): express.Application {
  const app = express();

  // ── Security Headers ──────────────────────────────
  // Helmet sets 15+ HTTP headers (X-Content-Type-Options, X-Frame-Options,
  // Strict-Transport-Security, etc.) to protect against common attacks.
  app.use(helmet());

  // ── CORS ──────────────────────────────────────────
  // Must come before routes. Allows the React frontend (localhost:5173)
  // and SDK clients to make cross-origin requests.
  app.use(cors(corsOptions));

  // ── Request Logging ───────────────────────────────
  // pino-http automatically logs every request with status code, duration,
  // and assigns a unique request ID for correlation.
  app.use(
    pinoHttp({
      logger,
      autoLogging: {
        ignore: (req) => req.url === '/health', // Don't log health checks
      },
    }),
  );

  // ── Body Parsing ──────────────────────────────────
  // 1MB limit prevents oversized payloads. SDK batch endpoint sends
  // max 50 events/request, well under this limit.
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false }));

  // ── Routes ────────────────────────────────────────
  // Health check (unversioned — load balancers hit this directly)
  app.use(healthRouter);

  // API v1 routes will be mounted here:
  // app.use('/api/v1/auth', authRouter);
  // app.use('/api/v1/workspaces', workspacesRouter);
  // ... etc.

  // ── 404 Handler ───────────────────────────────────
  // Catch all unmatched routes BEFORE the error handler.
  app.use((_req, res) => {
    sendError(res, 404, 'NOT_FOUND', 'Route not found');
  });

  // ── Global Error Handler (MUST be last) ───────────
  app.use(errorHandler);

  return app;
}
