/**
 * Server Entry Point
 *
 * WHY THIS FILE EXISTS:
 * This is the ONLY file that calls `app.listen()`. Separating it from app.ts
 * means the Express app can be imported for integration testing without
 * actually starting a server on a port.
 *
 * Also handles graceful shutdown — when the process receives SIGTERM (Docker
 * stop, Railway deploy) or SIGINT (Ctrl+C), it:
 *   1. Stops accepting new connections
 *   2. Waits for in-flight requests to complete
 *   3. Exits cleanly with code 0
 */

import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './shared/logger.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(
    {
      port: env.PORT,
      env: env.NODE_ENV,
      pid: process.pid,
    },
    `🚀 PulseIQ API running on http://localhost:${env.PORT}`,
  );
});

// ── Graceful Shutdown ──────────────────────────────
function shutdown(signal: string): void {
  logger.info(`${signal} received — shutting down gracefully...`);

  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });

  // Force shutdown after 10 seconds if connections don't close
  setTimeout(() => {
    logger.error('Forced shutdown — connections did not close in time');
    process.exit(1);
  }, 10_000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// ── Uncaught Exception Safety Net ──────────────────
process.on('unhandledRejection', (reason) => {
  logger.error({ reason }, 'Unhandled Promise Rejection');
  // Don't exit — let the error handler deal with it
});

process.on('uncaughtException', (error) => {
  logger.fatal({ error }, 'Uncaught Exception — shutting down');
  process.exit(1);
});
