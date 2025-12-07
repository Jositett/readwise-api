import { Hono } from 'hono'

export interface LoggerOptions {
  format?: 'json' | 'text'
  level?: 'debug' | 'info' | 'warn' | 'error'
  includeRequest?: boolean
  includeResponse?: boolean
  includeTiming?: boolean
  includeUser?: boolean
  excludePaths?: string[]
}

export function logger(options: LoggerOptions = {}) {
  const {
    format = 'json',
    level = 'info',
    includeRequest = true,
    includeResponse = true,
    includeTiming = true,
    includeUser = true,
    excludePaths = ['/health', '/ping', '/favicon.ico']
  } = options

  return async (c: any, next: any) => {
    const startTime = Date.now()
    const request = c.req
    const method = request.method
    const url = request.url
    const path = new URL(url).pathname

    // Skip logging for excluded paths
    if (excludePaths.includes(path)) {
      return await next()
    }

    // Get request info
    const requestInfo = includeRequest ? {
      method,
      url,
      headers: getRequestHeaders(request),
      body: await getRequestBody(request)
    } : undefined

    // Get user info
    const user = includeUser ? c.get('user') : undefined

    try {
      // Execute the route handler
      const response = await next()
      const endTime = Date.now()
      const responseTime = endTime - startTime

      // Determine log level based on response status
      const logLevel = response.status >= 400 ? 'warn' : 'info'
      const message = response.status >= 400 
        ? `Request failed with status ${response.status}`
        : 'Request completed successfully'

      // Log successful request
      const logData = {
        timestamp: new Date().toISOString(),
        level: logLevel,
        message,
        request: requestInfo,
        response: includeResponse ? {
          status: response.status,
          headers: getResponseHeaders(response)
        } : undefined,
        user: user ? sanitizeUserForLogging(user) : undefined,
        timing: includeTiming ? {
          responseTime,
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString()
        } : undefined,
        metadata: {
          ip: sanitizeIP(request.header('x-forwarded-for') || request.header('x-real-ip') || c.ip),
          userAgent: sanitizeUserAgent(request.header('user-agent')),
          path,
          method,
          requestId: generateRequestId()
        }
      }

      log(logData, format, logLevel)

      return response
    } catch (error: any) {
      const endTime = Date.now()
      const responseTime = endTime - startTime

      // Log error request with enhanced error details
      const logData = {
        timestamp: new Date().toISOString(),
        level: 'error',
        message: 'Request failed with unhandled error',
        request: requestInfo,
        error: {
          name: error.name,
          message: error.message,
          stack: error.stack,
          code: error.code,
          statusCode: error.statusCode || 500
        },
        user: user ? sanitizeUserForLogging(user) : undefined,
        timing: includeTiming ? {
          responseTime,
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString()
        } : undefined,
        metadata: {
          ip: sanitizeIP(request.header('x-forwarded-for') || request.header('x-real-ip') || c.ip),
          userAgent: sanitizeUserAgent(request.header('user-agent')),
          path,
          method,
          requestId: generateRequestId()
        }
      }

      log(logData, format, 'error')

      throw error
    }
  }
}

function getRequestHeaders(request: any): Record<string, string> {
  const headers: Record<string, string> = {}
  const headerNames = [
    'content-type',
    'authorization',
    'user-agent',
    'accept',
    'accept-language',
    'accept-encoding',
    'referer',
    'x-forwarded-for',
    'x-real-ip',
    'x-user-id'
  ]

  for (const name of headerNames) {
    const value = request.header(name)
    if (value) {
      headers[name] = value
    }
  }

  return headers
}

function getResponseHeaders(response: any): Record<string, string> {
  const headers: Record<string, string> = {}
  const headerNames = [
    'content-type',
    'content-length',
    'x-ratelimit-limit',
    'x-ratelimit-remaining',
    'x-ratelimit-reset'
  ]

  for (const name of headerNames) {
    const value = response.headers.get(name)
    if (value) {
      headers[name] = value
    }
  }

  return headers
}

async function getRequestBody(request: any): Promise<any> {
  try {
    // Only log body for certain methods and content types
    if (!['POST', 'PUT', 'PATCH'].includes(request.method)) {
      return undefined
    }

    const contentType = request.header('content-type') || ''
    if (!contentType.includes('application/json') && !contentType.includes('application/x-www-form-urlencoded')) {
      return undefined
    }

    // Clone request to read body without consuming it
    const body = await request.clone().json().catch(() => undefined)
    return sanitizeRequestBody(body)
  } catch (error) {
    return undefined
  }
}

function log(data: any, format: string, level: string) {
  if (shouldLog(level)) {
    if (format === 'json') {
      console.log(JSON.stringify(data))
    } else {
      const message = formatTextLog(data)
      console.log(message)
    }
  }
}

function shouldLog(level: string): boolean {
  const levels = ['debug', 'info', 'warn', 'error']
  const currentLevelIndex = levels.indexOf((typeof process !== 'undefined' ? process.env.LOG_LEVEL : undefined) || 'info')
  const messageLevelIndex = levels.indexOf(level)
  return messageLevelIndex >= currentLevelIndex
}

function formatTextLog(data: any): string {
  const { timestamp, level, message, metadata, timing, user } = data
  const time = new Date(timestamp).toISOString()
  const userStr = user ? `[User: ${user.id}]` : ''
  const timingStr = timing ? `[${timing.responseTime}ms]` : ''
  const pathStr = metadata ? `[${metadata.method} ${metadata.path}]` : ''

  return `${time} [${level.toUpperCase()}] ${message} ${userStr} ${timingStr} ${pathStr}`
}

// Structured logging functions
export const structuredLogger = {
  debug: (message: string, data?: any) => logMessage('debug', message, data),
  info: (message: string, data?: any) => logMessage('info', message, data),
  warn: (message: string, data?: any) => logMessage('warn', message, data),
  error: (message: string, data?: any) => logMessage('error', message, data),
  request: (data: any) => logRequest(data),
  response: (data: any) => logResponse(data),
  security: (message: string, data?: any) => logSecurity(message, data),
  performance: (data: any) => logPerformance(data)
}

function logMessage(level: string, message: string, data?: any) {
  const logData = {
    timestamp: new Date().toISOString(),
    level,
    message,
    data
  }
  log(logData, 'json', level)
}

function logRequest(data: any) {
  const logData = {
    timestamp: new Date().toISOString(),
    level: 'info',
    type: 'request',
    ...data
  }
  log(logData, 'json', 'info')
}

function logResponse(data: any) {
  const logData = {
    timestamp: new Date().toISOString(),
    level: 'info',
    type: 'response',
    ...data
  }
  log(logData, 'json', 'info')
}

function logSecurity(message: string, data?: any) {
  const logData = {
    timestamp: new Date().toISOString(),
    level: 'warn',
    type: 'security',
    message,
    data
  }
  log(logData, 'json', 'warn')
}

function logPerformance(data: any) {
  const logData = {
    timestamp: new Date().toISOString(),
    level: 'info',
    type: 'performance',
    ...data
  }
  log(logData, 'json', 'info')
}

// Performance monitoring
export function performanceLogger() {
  return async (c: any, next: any) => {
    const startTime = performance.now()
    const startMemory = { rss: 0, heapUsed: 0, heapTotal: 0, external: 0 } as any

    try {
      const response = await next()
      const endTime = performance.now()
      const endMemory = { rss: 0, heapUsed: 0, heapTotal: 0, external: 0 } as any

      const performanceData = {
        duration: endTime - startTime,
        memoryDelta: {
          rss: endMemory.rss - startMemory.rss,
          heapUsed: endMemory.heapUsed - startMemory.heapUsed,
          heapTotal: endMemory.heapTotal - startMemory.heapTotal,
          external: endMemory.external - startMemory.external
        },
        request: {
          method: c.req.method,
          path: new URL(c.req.url).pathname,
          userAgent: c.req.header('user-agent')
        },
        response: {
          status: response.status
        }
      }

      structuredLogger.performance(performanceData)

      return response
    } catch (error) {
      const endTime = performance.now()
      const endMemory = { rss: 0, heapUsed: 0, heapTotal: 0, external: 0 } as any

      const performanceData = {
        duration: endTime - startTime,
        memoryDelta: {
          rss: endMemory.rss - startMemory.rss,
          heapUsed: endMemory.heapUsed - startMemory.heapUsed,
          heapTotal: endMemory.heapTotal - startMemory.heapTotal,
          external: endMemory.external - startMemory.external
        },
        request: {
          method: c.req.method,
          path: new URL(c.req.url).pathname,
          userAgent: c.req.header('user-agent')
        },
        error: {
          name: (error as Error).name,
          message: (error as Error).message
        }
      }

      structuredLogger.performance(performanceData)

      throw error
    }
  }
}

// Predefined logger configurations
export const developmentLogger = logger({
  format: 'text',
  level: 'debug',
  includeRequest: true,
  includeResponse: true,
  includeTiming: true,
  includeUser: true
})

export const productionLogger = logger({
  format: 'json',
  level: 'info',
  includeRequest: false,
  includeResponse: false,
  includeTiming: true,
  includeUser: true
})

export const securityLogger = logger({
  format: 'json',
  level: 'warn',
  includeRequest: true,
  includeResponse: false,
  includeTiming: false,
  includeUser: true
})

// Helper functions for sanitization
function sanitizeUserForLogging(user: any): any {
  if (!user) return undefined
  
  return {
    id: user.id,
    email: user.email ? user.email.replace(/(.{2}).*(@.*)/, '$1***$2') : undefined,
    username: user.username,
    role: user.role,
    isVerified: user.isVerified
  }
}

function sanitizeIP(ip: string | undefined): string | undefined {
  if (!ip) return undefined
  
  // Truncate IP for privacy
  const ipParts = ip.split('.')
  if (ipParts.length === 4) {
    return `${ipParts[0]}.${ipParts[1]}.***.***`
  }
  
  return ip
}

function sanitizeUserAgent(userAgent: string | undefined): string | undefined {
  if (!userAgent) return undefined
  
  // Truncate user agent for readability
  if (userAgent.length > 100) {
    return userAgent.substring(0, 100) + '...'
  }
  
  return userAgent
}

function sanitizeRequestBody(body: any): any {
  if (!body) return undefined
  
  // Remove sensitive fields from request body
  const sensitiveFields = ['password', 'token', 'secret', 'key', 'auth']
  const sanitized = { ...body }
  
  for (const field of sensitiveFields) {
    if (sanitized[field]) {
      sanitized[field] = '***'
    }
  }
  
  return sanitized
}

function generateRequestId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
}