/**
 * CORS Configuration
 *
 * WHY THIS FILE EXISTS:
 * Separating CORS options from app.ts keeps the middleware stack clean.
 * Key decisions:
 *   - `credentials: true` — Required for HTTP-only refresh token cookies
 *   - `x-api-key` in allowedHeaders — SDK uses this header for authentication
 *   - `CORS_ORIGIN` supports comma-separated origins (e.g., for staging + prod)
 *   - `maxAge: 86400` — Browsers cache preflight for 24h, reducing OPTIONS requests
 */

import type { CorsOptions } from 'cors';
import { env } from './env.js';

export const corsOptions: CorsOptions = {
  origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key'],
  maxAge: 86400, // 24 hours — reduces preflight requests
};
