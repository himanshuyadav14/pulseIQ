/**
 * AppError — Typed Application Error
 *
 * WHY THIS FILE EXISTS:
 * Express's default error handling is unstructured — `throw new Error("bad")`
 * gives you a 500 with an HTML page. AppError provides:
 *   1. HTTP status code (400, 401, 403, 404, 409, 429, 500)
 *   2. Machine-readable error code ("UNAUTHORIZED", "NOT_FOUND")
 *   3. Human-readable message
 *   4. Optional details array (e.g., Zod validation errors)
 *   5. `isOperational` flag to distinguish expected errors (bad input)
 *      from unexpected errors (DB down, null pointer) — only unexpected
 *      errors get logged at ERROR level.
 *
 * Factory methods (AppError.badRequest(), AppError.notFound(), etc.) keep
 * service code clean and consistent.
 */

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;
  public readonly details?: unknown[];

  constructor(params: {
    message: string;
    statusCode?: number;
    code?: string;
    isOperational?: boolean;
    details?: unknown[];
  }) {
    super(params.message);
    this.statusCode = params.statusCode ?? 500;
    this.code = params.code ?? 'INTERNAL_ERROR';
    this.isOperational = params.isOperational ?? true;
    this.details = params.details;

    // Preserve proper stack trace in V8
    Error.captureStackTrace(this, this.constructor);
    Object.setPrototypeOf(this, AppError.prototype);
  }

  // ── Factory Methods ─────────────────────────────

  static badRequest(message: string, details?: unknown[]): AppError {
    return new AppError({
      message,
      statusCode: 400,
      code: 'BAD_REQUEST',
      details,
    });
  }

  static unauthorized(message = 'Unauthorized'): AppError {
    return new AppError({
      message,
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  }

  static forbidden(message = 'Forbidden'): AppError {
    return new AppError({
      message,
      statusCode: 403,
      code: 'FORBIDDEN',
    });
  }

  static notFound(message = 'Resource not found'): AppError {
    return new AppError({
      message,
      statusCode: 404,
      code: 'NOT_FOUND',
    });
  }

  static conflict(message: string): AppError {
    return new AppError({
      message,
      statusCode: 409,
      code: 'CONFLICT',
    });
  }

  static tooManyRequests(message = 'Too many requests'): AppError {
    return new AppError({
      message,
      statusCode: 429,
      code: 'TOO_MANY_REQUESTS',
    });
  }

  static internal(message = 'Internal server error'): AppError {
    return new AppError({
      message,
      statusCode: 500,
      code: 'INTERNAL_ERROR',
      isOperational: false,
    });
  }
}
