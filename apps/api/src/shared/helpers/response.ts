/**
 * Response Helpers — Standardized API Responses
 *
 * WHY THIS FILE EXISTS:
 * Every API response must follow the envelope format defined in shared-types:
 *   Success: { "data": T, "meta"?: { page, limit, total, totalPages } }
 *   Error:   { "error": { "code": "...", "message": "...", "details"?: [...] } }
 *
 * Without these helpers, every controller would manually construct the
 * envelope, leading to inconsistency. `sendSuccess` and `sendError` ensure
 * 100% of responses match the contract that the frontend expects.
 */

import type { Response } from 'express';
import type { ApiSuccessResponse, ApiErrorResponse } from '@pulseiq/shared-types';

/**
 * Send a standardized success response.
 *
 * @example
 * sendSuccess(res, { user: { id: '1', name: 'Jane' } });
 * // → 200 { "data": { "user": { "id": "1", "name": "Jane" } } }
 *
 * @example
 * sendSuccess(res, users, 200, { page: 1, limit: 25, total: 100, totalPages: 4 });
 * // → 200 { "data": [...], "meta": { "page": 1, ... } }
 */
export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
  meta?: ApiSuccessResponse<T>['meta'],
): void {
  const response: ApiSuccessResponse<T> = { data };
  if (meta) {
    response.meta = meta;
  }
  res.status(statusCode).json(response);
}

/**
 * Send a standardized error response.
 *
 * @example
 * sendError(res, 404, 'NOT_FOUND', 'User not found');
 * // → 404 { "error": { "code": "NOT_FOUND", "message": "User not found" } }
 */
export function sendError(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: unknown[],
): void {
  const response: ApiErrorResponse = {
    error: { code, message },
  };
  if (details) {
    response.error.details = details;
  }
  res.status(statusCode).json(response);
}
