/**
 * @pulseiq/shared-types
 *
 * Shared Zod schemas and TypeScript types for the PulseIQ platform.
 *
 * This package is the single source of truth for:
 * - API request/response types
 * - Entity model types (mirrors Prisma models)
 * - Zod validation schemas (used by both frontend forms and backend validators)
 *
 * All workspace packages (@pulseiq/api, @pulseiq/web, @pulseiq/sdk) depend on this.
 */

// ── Re-export Zod for convenience ──────────────
export { z } from 'zod';

// ── Placeholder exports (will be populated in Step 4) ──
// export * from './api/auth.types';
// export * from './api/workspace.types';
// export * from './api/project.types';
// export * from './api/event.types';
// export * from './api/analytics.types';
// export * from './validators/auth.schema';
// export * from './validators/workspace.schema';
// export * from './validators/project.schema';
// export * from './validators/event.schema';

// ── API Response Envelope Types ─────────────────
export interface ApiSuccessResponse<T> {
  data: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown[];
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
