#!/usr/bin/env bun

import { drizzle } from 'drizzle-orm/d1'
import * as schema from '../src/db/schema'
import { seedDemoData } from '../src/db/demo-seed'
import { seed } from '../src/db/seed'

console.log('🚀 Starting database setup...')

// Check if D1 database is available
if (!process.env.DB) {
  console.error('❌ D1 database binding not found. Please ensure you have:')
  console.error('1. D1 database created in Cloudflare dashboard')
  console.error('2. Database ID configured in wrangler.toml')
  console.error('3. Running with: bun run dev or wrangler dev')
  console.error('4. Or set DATABASE_ID in .env for local development')
  process.exit(1)
}

try {
  // Initialize database connection
  const db = drizzle(process.env.DB as any, { schema })
  console.log('✅ Database connection established')

  // Check if tables exist by trying to query a table
  try {
    await db.query.users.findFirst()
    console.log('✅ Database tables exist')
  } catch (error: any) {
    if (error.message?.includes('no such table') || error.message?.includes('SQLITE_ERROR')) {
      console.error('❌ Database tables not found. Please run migrations first:')
      console.error('   bun run db:migrate')
      process.exit(1)
    }
    throw error
  }

  // Seed demo data
  console.log('🌱 Seeding demo data...')
  await seedDemoData(db)
  console.log('✅ Demo data seeded successfully')

  console.log('\n🎉 Database setup complete!')
  console.log('\nDemo Accounts:')
  console.log('==============')
  console.log('Admin: admin@readwise-demo.com / demo123')
  console.log('User:  reader@readwise-demo.com / demo123')
  console.log('New:   newbie@readwise-demo.com / demo123')

} catch (error) {
  console.error('❌ Database setup failed:', error)
  process.exit(1)
}