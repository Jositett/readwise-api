import { Hono } from 'hono'
import { z } from 'zod'
import { ValidationError } from '../lib/errors'

export function validateBody(schema: z.ZodSchema) {
  return async (c: any, next: any) => {
    try {
      const body = await c.req.json()
      const validatedData = schema.parse(body)
      c.set('validatedData', validatedData)
      await next()
    } catch (error: any) {
      if (error && typeof error === 'object' && 'issues' in error) {
        return c.json({
          success: false,
          message: 'Validation error',
          errors: error.issues.map((err: any) => ({
            field: err.path.join('.'),
            message: err.message,
            code: err.code
          }))
        }, 400)
      }
      throw error
    }
  }
}

export function validateQuery(schema: z.ZodSchema) {
  return async (c: any, next: any) => {
    try {
      const query = c.req.query()
      const validatedData = schema.parse(query)
      c.set('validatedQuery', validatedData)
      await next()
    } catch (error: any) {
      if (error && typeof error === 'object' && 'issues' in error) {
        return c.json({
          success: false,
          message: 'Invalid query parameters',
          errors: error.errors.map((err: any) => ({
            field: err.path.join('.'),
            message: err.message,
            code: err.code
          }))
        }, 400)
      }
      throw error
    }
  }
}

export function validateParams(schema: z.ZodSchema) {
  return async (c: any, next: any) => {
    try {
      const params = c.req.param()
      const validatedData = schema.parse(params)
      c.set('validatedParams', validatedData)
      await next()
    } catch (error: any) {
      if (error && typeof error === 'object' && 'issues' in error) {
        return c.json({
          success: false,
          message: 'Invalid parameters',
          errors: error.errors.map((err: any) => ({
            field: err.path.join('.'),
            message: err.message,
            code: err.code
          }))
        }, 400)
      }
      throw error
    }
  }
}

export function validateHeaders(schema: z.ZodSchema) {
  return async (c: any, next: any) => {
    try {
      const headers = c.req.header()
      const validatedData = schema.parse(headers)
      c.set('validatedHeaders', validatedData)
      await next()
    } catch (error: any) {
      if (error && typeof error === 'object' && 'issues' in error) {
        return c.json({
          success: false,
          message: 'Invalid headers',
          errors: error.errors.map((err: any) => ({
            field: err.path.join('.'),
            message: err.message,
            code: err.code
          }))
        }, 400)
      }
      throw error
    }
  }
}

export function validateFileUpload(options: {
  maxSize?: number
  allowedTypes?: string[]
  required?: boolean
} = {}) {
  const { maxSize = 10 * 1024 * 1024, allowedTypes = [], required = true } = options

  return async (c: any, next: any) => {
    try {
      const formData = await c.req.formData()
      const file = formData.get('file') as File | null

      if (required && !file) {
        return c.json({
          success: false,
          message: 'File is required'
        }, 400)
      }

      if (!file) {
        return await next()
      }

      // Validate file size
      if (file.size > maxSize) {
        return c.json({
          success: false,
          message: `File size ${file.size} exceeds maximum ${maxSize}`
        }, 413)
      }

      // Validate file type
      if (allowedTypes.length > 0 && !allowedTypes.includes(file.type)) {
        return c.json({
          success: false,
          message: `File type ${file.type} is not supported`
        }, 415)
      }

      c.set('uploadedFile', file)
      await next()
    } catch (error: any) {
      if (error instanceof ValidationError) {
        return c.json({
          success: false,
          message: error.message,
          errors: error.details
        }, 400)
      }
      throw error
    }
  }
}

export function validatePagination(defaults: {
  limit?: number
  offset?: number
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
} = {}) {
  const { limit = 20, offset = 0, sortBy = 'createdAt', sortOrder = 'desc' } = defaults

  return async (c: any, next: any) => {
    try {
      const query = c.req.query()
      const validatedData = {
        limit: query.limit ? Math.min(parseInt(query.limit), 100) : limit,
        offset: query.offset ? parseInt(query.offset) : offset,
        sortBy: query.sortBy || sortBy,
        sortOrder: query.sortOrder === 'asc' ? 'asc' : 'desc'
      }

      c.set('pagination', validatedData)
      await next()
    } catch (error: any) {
      return c.json({
        success: false,
        message: 'Invalid pagination parameters'
      }, 400)
    }
  }
}

export function sanitizeInput() {
  return async (c: any, next: any) => {
    try {
      // Sanitize request body
      let body: any = {}
      try {
        body = await c.req.json()
      } catch (parseError) {
        // If JSON parsing fails, body remains empty object
        body = {}
      }
      
      if (body && typeof body === 'object') {
        const sanitizedBody = sanitizeObject(body)
        c.set('sanitizedBody', sanitizedBody)
      }

      // Sanitize query parameters
      const query = c.req.query()
      const sanitizedQuery = sanitizeObject(query)
      c.set('sanitizedQuery', sanitizedQuery)

      await next()
    } catch (error: any) {
      return c.json({
        success: false,
        message: 'Input sanitization failed'
      }, 400)
    }
  }
}

function sanitizeObject(obj: any): any {
  if (typeof obj !== 'object' || obj === null) {
    return sanitizeValue(obj)
  }

  if (Array.isArray(obj)) {
    return obj.map(sanitizeObject)
  }

  const sanitized: any = {}
  for (const [key, value] of Object.entries(obj)) {
    // Remove potentially dangerous keys
    if (key.startsWith('__') || key.includes('.') || key.includes('$')) {
      continue
    }
    sanitized[key] = sanitizeValue(value)
  }
  return sanitized
}

function sanitizeValue(value: any): any {
  if (typeof value === 'string') {
    // Remove potentially dangerous characters
    return value
      .replace(/[<>]/g, '') // Remove HTML tags
      .replace(/javascript:/gi, '') // Remove JS protocols
      .replace(/on\w+=/gi, '') // Remove event handlers
      .trim()
  }
  return value
}

export function validateCSRF() {
  return async (c: any, next: any) => {
    // For now, skip CSRF validation
    // In production, implement CSRF token validation
    await next()
  }
}

export function validateRateLimit(options: {
  windowMs?: number
  maxRequests?: number
  keyGenerator?: (c: any) => string
} = {}) {
  const { windowMs = 15 * 60 * 1000, maxRequests = 100, keyGenerator = (c: any) => c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || c.ip } = options

  // Cloudflare Workers compatible cleanup - no setInterval at module level
  const requests = new Map()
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
    c.header('X-RateLimit-Limit', maxRequests.toString())
    c.header('X-RateLimit-Remaining', Math.max(0, maxRequests - data.count).toString())
    c.header('X-RateLimit-Reset', new Date(data.windowStart + windowMs).toISOString())

    if (data.count > maxRequests) {
      return c.json({
        success: false,
        message: 'Too many requests, please try again later',
        retryAfter: Math.ceil(windowMs / 1000)
      }, 429)
    }

    await next()
  }
}

// Add cleanup flag to function
(validateRateLimit as any)._cleanupStarted = false
