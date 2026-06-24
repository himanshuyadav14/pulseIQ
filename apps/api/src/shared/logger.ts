/**
 * Logger — Pino Instance
 *
 * WHY THIS FILE EXISTS:
 * Centralized logger instance. Every file imports `logger` from here
 * instead of using `console.log`. Benefits:
 *   1. Structured JSON logs in production (machine-parseable by Datadog, ELK, etc.)
 *   2. Pretty-printed colored logs in development (human-readable)
 *   3. Log levels (debug, info, warn, error) — production only logs info+
 *   4. Request correlation via pino-http (added in app.ts)
 *   5. 30x faster than console.log (pino uses async I/O)
 */

import pino from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  level: env.NODE_ENV === 'production' ? 'info' : 'debug',
  transport:
    env.NODE_ENV !== 'production'
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:HH:MM:ss.l',
            ignore: 'pid,hostname',
          },
        }
      : undefined,
});
