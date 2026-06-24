/**
 * Environment Configuration — Zod-Validated
 *
 * WHY THIS FILE EXISTS:
 * Instead of scattering `process.env.XYZ` throughout the codebase (which is
 * untyped, nullable, and error-prone), we validate ALL env vars at startup
 * using Zod. If anything is missing or malformed, the server crashes
 * immediately with a clear error — not at 3 AM when a request hits an
 * undefined variable.
 *
 * All other files import `env` from here, never from `process.env` directly.
 */

import { z } from 'zod';

const envSchema = z.object({
  // ── Server ────────────────────────────────────────
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().default(3000),

  // ── Database ──────────────────────────────────────
  DATABASE_URL: z
    .string()
    .default('postgresql://postgres:postgres@localhost:5432/pulseiq'),

  // ── Auth (used in Step 5: Auth Module) ────────────
  JWT_ACCESS_SECRET: z
    .string()
    .min(1)
    .default('dev-access-secret-change-in-production-min-32-chars'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(1)
    .default('dev-refresh-secret-change-in-production-min-32-chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

  // ── CORS ──────────────────────────────────────────
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
});

export type Env = z.infer<typeof envSchema>;

function validateEnv(): Env {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    console.error('❌ Invalid environment variables:');
    console.error(JSON.stringify(parsed.error.flatten().fieldErrors, null, 2));
    process.exit(1);
  }

  return parsed.data;
}

export const env = validateEnv();
