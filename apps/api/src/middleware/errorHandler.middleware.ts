/**
 * Global Error Handler Middleware
 *
 * WHY THIS FILE EXISTS:
 * Express requires a 4-parameter middleware (err, req, res, next) to catch
 * errors. This is the SINGLE place where all errors are converted to the
 * standard API error envelope. Without it:
 *   - Unhandled errors would return Express's default HTML error page
 *   - Each controller would need its own try-catch + response formatting
 *   - Error logging would be scattered and inconsistent
 *
 * Error handling priority:
 *   1. AppError (operational) → respond with its status + code
 *   2. AppError (non-operational) → log at ERROR level, then respond
 *   3. ZodError → 400 with validation details
 *   4. JSON parse error → 400 with clear message
 *   5. Unknown error → 500, hide details in production
 */

import type { ErrorRequestHandler } from 'express';
import { AppError } from '../shared/errors/AppError.js';
import { logger } from '../shared/logger.js';
import { sendError } from '../shared/helpers/response.js';
import { env } from '../config/env.js';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  // ── 1. AppError — our own operational/non-operational errors ───
  if (err instanceof AppError) {
    if (!err.isOperational) {
      logger.error({ err, stack: err.stack }, 'Non-operational error');
    }
    sendError(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  // ── 2. Zod validation error (fallback — normally caught by validate middleware) ───
  if (err.name === 'ZodError') {
    sendError(res, 400, 'VALIDATION_ERROR', 'Request validation failed', err.issues);
    return;
  }

  // ── 3. JSON parse error from express.json() ───
  if (err.type === 'entity.parse.failed') {
    sendError(res, 400, 'INVALID_JSON', 'Invalid JSON in request body');
    return;
  }

  // ── 4. Payload too large ───
  if (err.type === 'entity.too.large') {
    sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds the 1MB limit');
    return;
  }

  // ── 5. Unknown error — log full details, hide in production ───
  logger.error({ err, stack: err.stack }, 'Unhandled error');
  sendError(
    res,
    500,
    'INTERNAL_ERROR',
    env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error',
  );
};
