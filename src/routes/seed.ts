import { Hono } from 'hono'
import { seedDemoData } from '../db/demo-seed'
import type { Context } from 'hono'

const app = new Hono()

/**
 * POST /api/v1/seed/demo
 * Seed the database with demo data for testing
 */
app.post('/demo', async (c: Context) => {
  try {
    console.log('[SEED] Starting demo data seeding...')

    // Only allow in development environment or when database is available (for local testing)
    const environment = c.env?.ENVIRONMENT
    const hasDatabase = !!c.get('db')
    if (environment !== 'development' && !hasDatabase) {
      return c.json({
        success: false,
        message: 'Demo seeding is only allowed in development environment',
        code: 'SEEDING_NOT_ALLOWED'
      }, 403)
    }

    // Get database from context
    const db = c.get('db')
    if (!db) {
      return c.json({
        success: false,
        message: 'Database not available',
        code: 'DATABASE_UNAVAILABLE'
      }, 500)
    }

    // Run demo seeding
    await seedDemoData(db)

    return c.json({
      success: true,
      message: 'Demo data seeded successfully',
      code: 'SEEDING_SUCCESS',
      data: {
        accounts: [
          {
            email: 'admin@readwise-demo.com',
            password: 'demo123',
            role: 'admin',
            description: 'Full access admin account with extensive reading history'
          },
          {
            email: 'reader@readwise-demo.com',
            password: 'demo123',
            role: 'premium user',
            description: 'Regular user with personal library and reading progress'
          },
          {
            email: 'newbie@readwise-demo.com',
            password: 'demo123',
            role: 'free user',
            description: 'New user with minimal data, recently registered'
          }
        ]
      }
    })

  } catch (error: any) {
    console.error('[SEED] Error seeding demo data:', error)
    return c.json({
      success: false,
      message: 'Failed to seed demo data',
      code: 'SEEDING_FAILED',
      error: error.message
    }, 500)
  }
})

export default app