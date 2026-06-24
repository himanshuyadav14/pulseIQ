/**
 * Prisma Configuration (Prisma 7+)
 *
 * WHY THIS FILE EXISTS:
 * Prisma 7 moved the database URL out of schema.prisma and into this
 * TypeScript config file. This provides:
 *   1. Type-safe configuration
 *   2. Dynamic URL resolution (different URLs per environment)
 *   3. Separation of schema definition from connection details
 */

import path from 'node:path';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  earlyAccess: true,
  schema: path.join(__dirname, 'prisma', 'schema.prisma'),
  migrate: {
    async url() {
      return process.env['DATABASE_URL'] ?? 'postgresql://postgres:postgres@localhost:5432/pulseiq';
    },
  },
});
