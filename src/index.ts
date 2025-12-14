console.log('DEBUG: Starting application initialization at module level')

import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { prettyJSON } from 'hono/pretty-json'
import { secureHeaders } from 'hono/secure-headers'
import { HTTPException } from 'hono/http-exception'
console.log('DEBUG: Hono imports completed')

import { dbMiddleware } from './middleware/db';
import type { Database } from './db'
console.log('DEBUG: Database middleware imported')

import { authRoutes } from './routes/auth'
import { userRoutes } from './routes/users'
import { contentRoutes } from './routes/content'
import { chapterRoutes } from './routes/chapters'
import { highlightRoutes } from './routes/highlights'
import { progressRoutes } from './routes/progress'
import { bookmarkRoutes } from './routes/bookmarks'
import { uploadRoutes } from './routes/upload'
import { adminRoutes } from './routes/admin'
import seedRoutes from './routes/seed'
console.log('DEBUG: Route imports completed')

import { authMiddleware, optionalAuthMiddleware } from './middleware/auth'
import { errorMiddleware, notFoundMiddleware } from './middleware/error'
import { logger as structuredLogger } from './middleware/logger'
import { defaultCORS } from './middleware/cors'
console.log('DEBUG: Middleware imports completed')

import { apiRateLimit, uploadRateLimit, authRateLimit } from './middleware/rate-limit'
console.log('DEBUG: Rate limit middleware imported - this may trigger global scope errors')

import { validateBody, validateQuery, validateParams } from './middleware/validation'
console.log('DEBUG: Validation middleware imported - this may trigger global scope errors')

import { z } from 'zod'
import { ValidationError, NotFoundError, ForbiddenError, UnauthorizedError, DatabaseError, ExternalServiceError } from './lib/errors'
console.log('DEBUG: All imports completed, starting app creation')

// Create Hono app
console.log('DEBUG: Creating Hono app instance')
const app = new Hono()
console.log('DEBUG: Hono app created successfully')

// Apply global middleware
console.log('DEBUG: Applying global middleware...')
app.use('*', dbMiddleware());
console.log('DEBUG: Database middleware applied')
app.use('*', secureHeaders())
console.log('DEBUG: Secure headers middleware applied')
app.use('*', defaultCORS)
console.log('DEBUG: CORS middleware applied')
app.use('*', logger())
console.log('DEBUG: Logger middleware applied')
app.use('*', prettyJSON())
console.log('DEBUG: Pretty JSON middleware applied')
console.log('DEBUG: All global middleware applied successfully')

// Health check endpoint
app.get('/health', (c) => {
  return c.json({
    success: true,
    message: 'ReadWise API is healthy',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version ?? '1.0.0',
    environment: process.env.ENVIRONMENT ?? 'development'
  })
})

// API routes with rate limiting and CORS
app.route('/api/v1/auth', authRoutes)
app.route('/api/v1/users', userRoutes)
app.route('/api/v1/content', contentRoutes)
app.route('/api/v1/chapters', chapterRoutes)
app.route('/api/v1/highlights', highlightRoutes)
app.route('/api/v1/progress', progressRoutes)
app.route('/api/v1/bookmarks', bookmarkRoutes)
app.route('/api/v1/upload', uploadRoutes)
app.route('/api/v1/admin', adminRoutes)
app.route('/api/v1/seed', seedRoutes)

// 404 handler
app.notFound(notFoundMiddleware())

// Error handler
app.onError((err, c) => {
  console.error('Global error:', err)

  if (err instanceof HTTPException) {
    return c.json({
      success: false,
      message: err.message || 'An unexpected error occurred',
      code: 'HTTP_ERROR',
      status: err.status
    }, err.status)
  }

  return c.json({
    success: false,
    message: (process.env.ENVIRONMENT ?? 'development') === 'production'
      ? 'An unexpected error occurred'
      : err.message || 'Internal server error',
    code: 'GLOBAL_ERROR'
  }, 500)
})

export default app
export { app }