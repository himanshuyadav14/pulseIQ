/**
 * Health Check Route
 *
 * WHY THIS FILE EXISTS:
 * Every production API needs a health endpoint for:
 *   1. Load balancer health checks (AWS ALB, Nginx, Railway)
 *   2. Docker HEALTHCHECK instruction
 *   3. Uptime monitoring (Uptime Robot, Pingdom)
 *   4. Kubernetes liveness/readiness probes
 *   5. Quick manual verification that the server is running
 *
 * The response includes uptime and environment info — useful for debugging
 * without exposing sensitive data.
 */

import { Router, type Request, type Response } from 'express';
import { sendSuccess } from '../shared/helpers/response.js';

const router: Router = Router();

router.get('/health', (_req: Request, res: Response) => {
  sendSuccess(res, {
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
    environment: process.env['NODE_ENV'] ?? 'development',
  });
});

export { router as healthRouter };
