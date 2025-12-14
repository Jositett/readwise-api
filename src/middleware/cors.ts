import { Hono } from 'hono'

export interface CORSEntry {
  origin: string | string[]
  methods?: string[]
  allowedHeaders?: string[]
  exposedHeaders?: string[]
  credentials?: boolean
  maxAge?: number
  preflightContinue?: boolean
  optionsSuccessStatus?: number
}

export function cors(options: CORSEntry = { origin: process.env.FRONTEND_URL || 'http://localhost:8080' }) {
  const {
    origin = process.env.FRONTEND_URL || 'http://localhost:8080',
    methods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders = ['Content-Type', 'Authorization', 'X-User-Id', 'X-Session-Id', 'X-Requested-With'],
    exposedHeaders = ['X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset'],
    credentials = true,
    maxAge = 86400, // 24 hours
    preflightContinue = false,
    optionsSuccessStatus = 204
  } = options

  return async (c: any, next: any) => {
    const requestOrigin = c.req.header('origin')
    const isPreflight = c.req.method === 'OPTIONS'

    // Set CORS headers
    const allowedOrigin = getOrigin(requestOrigin, origin)

    if (allowedOrigin) {
      c.header('Access-Control-Allow-Origin', allowedOrigin)
    }

    if (credentials) {
      c.header('Access-Control-Allow-Credentials', 'true')
    }

    if (exposedHeaders.length > 0) {
      c.header('Access-Control-Expose-Headers', exposedHeaders.join(', '))
    }

    if (isPreflight) {
      // Always set these headers for preflight requests
      c.header('Access-Control-Allow-Methods', methods.join(', '))
      c.header('Access-Control-Allow-Headers', allowedHeaders.join(', '))
      c.header('Access-Control-Max-Age', maxAge.toString())
      
      // Return early for preflight requests to prevent further processing
      return c.body(null, optionsSuccessStatus)
    } else {
      // For non-preflight requests, set headers and continue
      c.header('Access-Control-Allow-Methods', methods.join(', '))
      c.header('Access-Control-Allow-Headers', allowedHeaders.join(', '))
    }

    return next()
  }
}

function getOrigin(requestOrigin: string | undefined, originConfig: string | string[]): string | false {
  if (!requestOrigin) {
    return false
  }

  if (typeof originConfig === 'string') {
    if (originConfig === '*') {
      return requestOrigin
    }
    return originConfig === requestOrigin ? requestOrigin : false
  }

  if (Array.isArray(originConfig)) {
    if (originConfig.includes('*')) {
      return requestOrigin
    }
    return originConfig.includes(requestOrigin) ? requestOrigin : false
  }

  return false
}

// Predefined CORS configurations
export const defaultCORS = cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:8080',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-User-Id', 'X-Session-Id'],
  credentials: true
})

export const strictCORS = cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:8081',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
  exposedHeaders: ['X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset']
})

export const apiCORS = cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:8081',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
  credentials: true
})

export const uploadCORS = cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:8081',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-File-Name', 'X-File-Type', 'X-File-Size'],
  credentials: true,
  maxAge: 600 // 10 minutes for uploads
})

export const developmentCORS = cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:8080',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-User-Id', 'X-Session-Id'],
  credentials: true
})

// Dynamic CORS based on environment
export function environmentCORS() {
  const env = process.env.NODE_ENV || 'development'
  
  switch (env) {
    case 'production':
      return strictCORS
    case 'staging':
      return apiCORS
    case 'development':
    default:
      return developmentCORS
  }
}

// Export middleware functions for testing
export const corsMiddleware = cors()
