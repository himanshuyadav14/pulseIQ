/**
 * @pulseiq/sdk
 *
 * PulseIQ JavaScript SDK for event tracking and product analytics.
 *
 * Features (to be implemented in Step 10):
 * - track()           — Track custom events
 * - identify()        — Identify users with traits
 * - reset()           — Reset identity on logout
 * - Auto page views   — SPA-aware page view tracking
 * - Session tracking  — 30-min inactivity timeout
 * - Client batching   — Queue events, flush by timer/size/unload
 * - Auto-enrichment   — Device info, URL, referrer
 * - Idempotency       — SDK-generated event_id per event
 *
 * Target: < 5KB gzipped, zero runtime dependencies.
 */

import type { ApiSuccessResponse } from '@pulseiq/shared-types';

// ── Placeholder: SDK configuration type ─────────
export interface PulseIQConfig {
  apiKey: string;
  host?: string;
  flushInterval?: number;
  flushSize?: number;
  sessionTimeout?: number;
  autoPageView?: boolean;
  debug?: boolean;
}

// ── Placeholder: SDK class ──────────────────────
export class PulseIQ {
  private config: PulseIQConfig;

  constructor(config: PulseIQConfig) {
    this.config = {
      host: 'https://api.pulseiq.dev',
      flushInterval: 5000,
      flushSize: 20,
      sessionTimeout: 30 * 60 * 1000,
      autoPageView: true,
      debug: false,
      ...config,
    };

    if (this.config.debug) {
      console.log('[PulseIQ] Initialized with config:', this.config);
    }
  }

  track(_event: string, _properties?: Record<string, unknown>): void {
    // Will be implemented in Step 10
  }

  identify(_distinctId: string, _traits?: Record<string, unknown>): void {
    // Will be implemented in Step 10
  }

  reset(): void {
    // Will be implemented in Step 10
  }
}

// ── Type re-export for consumers ────────────────
export type { ApiSuccessResponse };
