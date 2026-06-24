/**
 * Prisma Client Singleton
 *
 * WHY THIS FILE EXISTS:
 * Prisma Client must be instantiated as a singleton. Without this pattern,
 * hot-reloading in development (tsx watch) creates a new PrismaClient on
 * every file change — exhausting PostgreSQL's connection pool within minutes.
 *
 * The `globalForPrisma` trick stores the client on `globalThis`, which
 * survives hot-reloads. In production, this is a no-op (only one instance).
 *
 * NOTE: This file becomes functional after Step 3 (Database Schema)
 * when `prisma generate` creates the typed client. Until then, it serves
 * as the placeholder with the correct singleton pattern.
 */

import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma: PrismaClient =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
