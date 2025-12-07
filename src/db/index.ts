import type { Env } from '@/types/env';
import { drizzle } from 'drizzle-orm/d1';
import type { D1Database } from '@cloudflare/workers-types';
import { Hono } from 'hono'
import * as schema from './schema';

// Create a consistent database type that works across all files
// This ensures all files get the same inferred type for the database instance
export type Database = ReturnType<typeof createDatabase>;

// Helper function to create database instance with proper typing
function createDatabase(d1: D1Database) {
  return drizzle(d1, { schema });
}

declare module 'hono' {
  interface ContextVariableMap {
    db: Database
  }
}

export function setupDatabase(app: Hono<{ Bindings: Env }>) {
  app.use('*', async (c, next) => {
    // Handle test environment where c.env might not have DB binding
    let dbInstance: D1Database;

    // Use optional chaining for safer property access
    if (c.env?.DB) {
      // Production/Cloudflare environment
      dbInstance = c.env.DB;
    } else if (typeof globalThis !== 'undefined' && (globalThis as any).DB) {
      // Test environment - use global mock
      dbInstance = (globalThis as any).DB as D1Database;
    } else {
      // Fallback - create a minimal mock
      const createMockStatement = () => ({
        all: () => Promise.resolve([]),
        first: () => Promise.resolve(null),
        run: () => Promise.resolve({}),
      });

      dbInstance = {
        prepare: () => ({
          bind: createMockStatement,
        }),
      } as unknown as D1Database;
    }

    const db = createDatabase(dbInstance);
    c.set('db', db);
    await next()
  })
}