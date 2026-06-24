/**
 * @pulseiq/web — React SPA Entry Point
 *
 * This is a placeholder entry point for the PulseIQ dashboard.
 * In Step 11, this directory will be re-initialized with:
 *   - Vite
 *   - React + React Router
 *   - Tailwind CSS
 *   - Shadcn UI
 *   - TanStack Query
 *   - Zustand
 *
 * For now, it validates that the workspace:* dependency on
 * @pulseiq/shared-types compiles correctly.
 */

import type { ApiSuccessResponse, ApiErrorResponse } from '@pulseiq/shared-types';

// ── Placeholder: verify shared-types import works ──
export type HealthResponse = ApiSuccessResponse<{
  status: string;
  timestamp: string;
}>;

export type ErrorResponse = ApiErrorResponse;

console.log('[PulseIQ Web] Placeholder — Vite setup pending (Step 11)');
