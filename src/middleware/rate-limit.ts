import { Hono } from 'hono'

export interface RateLimitOptions {
  windowMs?: number
  maxRequests?: number
  keyGenerator?: (c: any) => string
  skipSuccessfulRequests?: boolean
  skipFailedRequests?: boolean
  message?: string | object
  standardHeaders?: boolean
  legacyHeaders?: boolean
}

export function rateLimit(options: RateLimitOptions = {}) {
  const {
    windowMs = 15 * 60 * 1000, // 15 minutes
    maxRequests = 100,
    keyGenerator = (c: any) => c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || c.ip,
    skipSuccessfulRequests = false,
    skipFailedRequests = false,
    message = { success: false, message: 'Too many requests, please try again later' },
    standardHeaders = true,
    legacyHeaders = true
  } = options

  // Cloudflare Workers compatible cleanup - no setInterval at module level
  const requests = new Map<string, { count: number; windowStart: number }>()
  const cleanupInterval = 60000 // 1 minute
  let lastCleanup = Date.now()

  // Cleanup old entries on-demand during request processing
  const cleanupIfNeeded = () => {
    const now = Date.now()
    if (now - lastCleanup >= cleanupInterval) {
      for (const [key, data] of requests.entries()) {
        if (now - data.windowStart > windowMs) {
          requests.delete(key)
        }
      }
      lastCleanup = now
    }
  }

  return async (c: any, next: any) => {
    // Perform cleanup before processing request
    cleanupIfNeeded()

    const key = keyGenerator(c)
    const now = Date.now()

    if (!requests.has(key)) {
      requests.set(key, {
        count: 0,
        windowStart: now
      })
    }

    const data = requests.get(key)!

    // Reset window if needed
    if (now - data.windowStart > windowMs) {
      data.count = 0
      data.windowStart = now
    }

    data.count++

    // Set rate limit headers
    if (legacyHeaders) {
      c.header('X-RateLimit-Limit', maxRequests.toString())
      c.header('X-RateLimit-Remaining', Math.max(0, maxRequests - data.count).toString())
      c.header('X-RateLimit-Reset', new Date(data.windowStart + windowMs).toISOString())
    }

    if (standardHeaders) {
      c.header('RateLimit-Limit', maxRequests.toString())
      c.header('RateLimit-Remaining', Math.max(0, maxRequests - data.count).toString())
      c.header('RateLimit-Reset', Math.ceil((data.windowStart + windowMs) / 1000).toString())
    }

    if (data.count > maxRequests) {
      return c.json(
        typeof message === 'string' ? { message } : message,
        429
      )
    }

    // Execute the route handler
    const response = await next()

    // Check if we should skip counting based on response status
    if (skipSuccessfulRequests && response && response.status >= 200 && response.status < 300) {
      data.count--
    } else if (skipFailedRequests && response && response.status >= 400) {
      data.count--
    }

    return response
  }
}

// Add cleanup flag to function
(rateLimit as any)._cleanupStarted = false

// Predefined rate limit configurations
export const strictRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 5, // 5 requests per window
  message: { success: false, message: 'Too many requests. Please try again later.' }
})

export const moderateRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 20, // 20 requests per window
  message: { success: false, message: 'Too many requests. Please try again later.' }
})

export const looseRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 100, // 100 requests per window
  message: { success: false, message: 'Too many requests. Please try again later.' }
})

// Authentication-specific rate limits
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 5, // 5 auth attempts per window
  keyGenerator: (c: any) => c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || c.ip || 'auth',
  message: { success: false, message: 'Too many authentication attempts. Please try again later.' }
})

export const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 3, // 3 login attempts per window
  keyGenerator: (c: any) => c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || c.ip || 'login',
  message: { success: false, message: 'Too many login attempts. Please try again later.' }
})

// API-specific rate limits
export const apiRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 60, // 60 requests per minute
  message: { success: false, message: 'API rate limit exceeded. Please try again later.' }
})

export const searchRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 30, // 30 search requests per minute
  message: { success: false, message: 'Search rate limit exceeded. Please try again later.' }
})

// File upload rate limits
export const uploadRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 10, // 10 uploads per minute
  message: { success: false, message: 'Upload rate limit exceeded. Please try again later.' }
})

// Admin-specific rate limits
export const adminRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 100, // 100 admin requests per window
  keyGenerator: (c: any) => {
    const user = c.get('user')
    return user ? user.id : (c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || c.ip || 'admin')
  },
  message: { success: false, message: 'Admin rate limit exceeded. Please try again later.' }
})

// Export middleware function for testing
export const rateLimitMiddleware = rateLimit()
