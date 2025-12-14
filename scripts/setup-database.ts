#!/usr/bin/env bun

import { drizzle } from 'drizzle-orm/d1'
import * as schema from '../src/db/schema'
import { seedDemoData } from '../src/db/demo-seed'
import { seed } from '../src/db/seed'

console.log('🚀 Starting database setup...')

// Check if we're in a Cloudflare Workers environment
const isCloudflareEnv = typeof process.env !== 'undefined' && process.env.ENVIRONMENT === 'development'

if (isCloudflareEnv) {
  console.log('✅ Running in Cloudflare Workers environment')
  console.log('💡 Note: Database operations should be run through wrangler dev')
  console.log('💡 To run migrations: wrangler d1 migrations apply readwise-dev --local')
  console.log('💡 To seed data: Use the /api/seed endpoint with proper authentication')
  process.exit(0)
} else {
  console.log('⚠️  Running in standalone mode - this script is designed for Cloudflare Workers')
  console.log('💡 To properly set up the database, run:')
  console.log('   1. wrangler d1 migrations apply readwise-dev --local')
  console.log('   2. Access /api/seed endpoint through the development server')
  process.exit(0)
}