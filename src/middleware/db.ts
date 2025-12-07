import { drizzle } from 'drizzle-orm/d1';
import type { Context, Next } from 'hono';
import type { Bindings } from '../types/env';
import type { Database } from '../db';
import type { D1Database } from '@cloudflare/workers-types';
import * as schema from '../db/schema';

declare module 'hono' {
  interface ContextVariableMap {
    db: Database;
  }
}

export function dbMiddleware() {
  return async (c: Context<{ Bindings: Bindings }>, next: Next) => {
    try {
      console.log('[MIDDLEWARE] Database - Initializing');
      
      // Handle test environment where c.env might not have DB binding
      let dbInstance: D1Database;
      
      if (c.env && c.env.DB) {
        // Production/Cloudflare environment
        dbInstance = c.env.DB as D1Database;
        console.log('[MIDDLEWARE] Database - Using production DB binding');
      } else if (typeof globalThis !== 'undefined' && (globalThis as any).DB) {
        // Test environment - use global mock
        dbInstance = (globalThis as any).DB as D1Database;
        console.log('[MIDDLEWARE] Database - Using test mock DB');
      } else {
        // In local development, throw an error instead of creating a mock
        // This will help identify configuration issues early
        const errorMessage = '[MIDDLEWARE] Database - No DB binding found. Please ensure D1 database is properly configured in wrangler.toml and environment variables.';
        console.error(errorMessage);
        throw new Error(errorMessage);
      }
      
      const db = drizzle(dbInstance, {
        logger: Boolean(c.env?.ENVIRONMENT === 'development'), // Only enable logger in development (Workers-compatible)
        schema
      });
      
      c.set('db', db);
      console.log('[MIDDLEWARE] Database - Successfully set context');
      
      await next();
    } catch (error: any) {
      console.error('[MIDDLEWARE] Database - Failed to initialize:', error);
      throw error;
    }
  };
}