/**
 * @pulseiq/api — Express Server Entry Point
 *
 * This is the main entry point for the PulseIQ backend.
 * In Step 2, this will be replaced with a full Express app setup.
 *
 * Architecture (from frozen design):
 *   Request → Middleware → Route → Controller → Service → Prisma → PostgreSQL
 *
 * Modules (to be built in Steps 5–9, 14):
 *   - Auth           (Step 5)
 *   - Workspaces     (Step 6)
 *   - Projects       (Step 7)
 *   - API Keys       (Step 8)
 *   - Events         (Step 9)
 *   - Analytics      (Step 14)
 *   - AI Insights    (Phase 1B)
 */

import type { ApiSuccessResponse, ApiErrorResponse } from '@pulseiq/shared-types';

// ── Placeholder: verify shared-types import works ──
const healthResponse: ApiSuccessResponse<{ status: string; timestamp: string }> = {
  data: {
    status: 'ok',
    timestamp: new Date().toISOString(),
  },
};

console.log('[PulseIQ API] Server placeholder');
console.log('[PulseIQ API] Health check:', JSON.stringify(healthResponse));
console.log('[PulseIQ API] shared-types import: OK');

// ── Type guard placeholder ──────────────────────
function isErrorResponse(res: ApiSuccessResponse<unknown> | ApiErrorResponse): res is ApiErrorResponse {
  return 'error' in res;
}

export { healthResponse, isErrorResponse };
