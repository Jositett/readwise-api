import { Hono } from 'hono'
import type { Database } from '../db'
import { auditLog, users } from '../db/schema';
import { 
  AppError, 
  ValidationError, 
  NotFoundError, 
  ForbiddenError, 
  UnauthorizedError, 
  DatabaseError, 
  ExternalServiceError,
  isAppError,
  isValidationError,
  isNotFoundError,
  isForbiddenError,
  isUnauthorizedError,
  isConflictError,
  createErrorFromUnknown,
  logError
} from '../lib/errors'
import { ErrorTrackingService } from '../services/error-tracking-service'

declare module 'hono' {
  interface ContextVariableMap {
    db: Database
  }
}

export function errorMiddleware() {
  return async (c: any, next: any) => {
    const startTime = Date.now();
    
    try {
      await next()
      
      // Log successful requests
      const responseTime = Date.now() - startTime;
      const requestInfo = {
        method: c.req.method,
        url: c.req.url,
        ip: c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || c.ip,
        userAgent: c.req.header('user-agent'),
        userId: c.get('user')?.id || null
      };
      
      try {
        const db = c.get('db');
        const auditService = new AuditService(db);
        await auditService.logAccess(requestInfo, { 
          statusCode: c.res.status, 
          responseTime 
        });
      } catch (auditError) {
        console.error('Failed to log access:', auditError);
      }
      
    } catch (error: any) {
      const responseTime = Date.now() - startTime;
      
      // Normalize error
      const normalizedError = createErrorFromUnknown(error);
      
      // Log error with context
      const requestInfo = {
        method: c.req.method,
        url: c.req.url,
        ip: c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || c.ip,
        userAgent: c.req.header('user-agent'),
        userId: c.get('user')?.id || null
      };
      
      logError(normalizedError, `Request: ${requestInfo.method} ${requestInfo.url}`);
      
      // Track error in D1
      try {
        const db = c.get('db');
        const errorService = new ErrorTrackingService(db);
        await errorService.logError({
          message: normalizedError.message,
          level: normalizedError.isClientError() ? 'warning' : 'error',
          stack: normalizedError.stackTrace,
          context: JSON.stringify({
            method: requestInfo.method,
            url: requestInfo.url,
            userId: requestInfo.userId,
            statusCode: normalizedError.statusCode,
            responseTime
          }),
          userId: requestInfo.userId,
          url: requestInfo.url,
          userAgent: requestInfo.userAgent,
          ipAddress: requestInfo.ip,
          environment: c.env?.ENVIRONMENT ?? 'development',
          tags: ['api', 'error', normalizedError.code],
          metadata: {
            errorName: normalizedError.name,
            errorCode: normalizedError.code,
            statusCode: normalizedError.statusCode,
            details: normalizedError.details
          }
        });
      } catch (trackingError) {
        console.error('Failed to track error:', trackingError);
      }

      // Audit log the error
      try {
        const db = c.get('db');
        const auditService = new AuditService(db);
        await auditService.logError(requestInfo, normalizedError);
      } catch (auditError) {
        console.error('Failed to log error to audit service:', auditError);
      }

      // Handle different error types with consistent responses
      if (isAppError(normalizedError)) {
        return c.json({
          success: false,
          message: normalizedError.message,
          code: normalizedError.code,
          statusCode: normalizedError.statusCode,
          timestamp: normalizedError.timestamp.toISOString(),
          details: normalizedError.details
        }, normalizedError.statusCode);
      }

      // Handle Zod validation errors
      if (error.name === 'ZodError') {
        const validationError = new ValidationError('Validation failed', error.issues);
        return c.json({
          success: false,
          message: validationError.message,
          code: validationError.code,
          statusCode: validationError.statusCode,
          timestamp: validationError.timestamp.toISOString(),
          errors: error.issues.map((issue: any) => ({
            field: issue.path.join('.'),
            message: issue.message,
            code: issue.code,
            received: issue.received
          })),
          details: validationError.details
        }, validationError.statusCode);
      }

      // Handle JWT errors
      if (error.name === 'JWTError') {
        const authError = new UnauthorizedError('Invalid or expired token');
        return c.json({
          success: false,
          message: authError.message,
          code: authError.code,
          statusCode: authError.statusCode,
          timestamp: authError.timestamp.toISOString()
        }, authError.statusCode);
      }

      // Handle Drizzle ORM errors
      if (error.name === 'DrizzleError') {
        const dbError = new DatabaseError('Database operation failed', {
          originalError: error.message,
          code: error.code
        });
        return c.json({
          success: false,
          message: dbError.message,
          code: dbError.code,
          statusCode: dbError.statusCode,
          timestamp: dbError.timestamp.toISOString(),
          details: dbError.details
        }, dbError.statusCode);
      }

      // Handle generic HTTP errors
      if (error.status || error.statusCode) {
        const httpError = new AppError(
          error.message || 'An error occurred',
          error.code || 'HTTP_ERROR',
          error.status || error.statusCode,
          { originalError: error.name }
        );
        return c.json({
          success: false,
          message: httpError.message,
          code: httpError.code,
          statusCode: httpError.statusCode,
          timestamp: httpError.timestamp.toISOString(),
          details: httpError.details
        }, httpError.statusCode);
      }

      // Handle unknown errors
      const unknownError = new AppError(
        (c.env?.ENVIRONMENT ?? 'development') === 'production'
          ? 'An unexpected error occurred'
          : error.message || 'Internal server error',
        'INTERNAL_ERROR',
        500,
        process.env.NODE_ENV === 'development' ? { 
          originalError: error.name,
          stack: error.stack 
        } : undefined
      );
      
      return c.json({
        success: false,
        message: unknownError.message,
        code: unknownError.code,
        statusCode: unknownError.statusCode,
        timestamp: unknownError.timestamp.toISOString(),
        ...(process.env.NODE_ENV === 'development' && { details: unknownError.details })
      }, unknownError.statusCode);
    }
  }
}

export function notFoundMiddleware() {
  return async (c: any) => {
    const notFoundError = new NotFoundError('Endpoint not found');
    return c.json({
      success: false,
      message: notFoundError.message,
      code: notFoundError.code,
      statusCode: notFoundError.statusCode,
      timestamp: notFoundError.timestamp.toISOString()
    }, notFoundError.statusCode);
  }
}

export function globalErrorHandler() {
  return (error: any, c: any) => {
    const normalizedError = createErrorFromUnknown(error);
    logError(normalizedError, 'Global error handler');
    
    return c.json({
      success: false,
      message: normalizedError.message,
      code: normalizedError.code,
      statusCode: normalizedError.statusCode,
      timestamp: normalizedError.timestamp.toISOString(),
      ...(process.env.NODE_ENV === 'development' && { details: normalizedError.details })
    }, normalizedError.statusCode);
  }
}

// Service for audit logging
export class AuditService {
  private db: Database

  constructor(db: Database) {
    this.db = db
  }

  async logError(requestInfo: any, error: AppError) {
    try {
      await this.db.insert(auditLog).values({
        id: crypto.randomUUID(),
        action: 'ERROR',
        resourceType: 'SYSTEM',
        resourceId: '',
        ipAddress: requestInfo.ip,
        userAgent: requestInfo.userAgent,
        metadata: JSON.stringify({
          method: requestInfo.method,
          url: requestInfo.url,
          userId: requestInfo.userId,
          error: {
            name: error.name,
            message: error.message,
            stack: error.stackTrace,
            code: error.code,
            statusCode: error.statusCode,
            details: error.details,
            timestamp: error.timestamp.toISOString()
          }
        }),
        createdAt: new Date()
      });
    } catch (auditError) {
      console.error('Failed to log audit:', auditError);
    }
  }

  async logAccess(requestInfo: any, responseInfo: any) {
    try {
      await this.db.insert(auditLog).values({
        id: crypto.randomUUID(),
        action: 'ACCESS',
        resourceType: 'API',
        resourceId: '',
        ipAddress: requestInfo.ip,
        userAgent: requestInfo.userAgent,
        metadata: JSON.stringify({
          method: requestInfo.method,
          url: requestInfo.url,
          userId: requestInfo.userId,
          statusCode: responseInfo.statusCode,
          responseTime: responseInfo.responseTime
        }),
        createdAt: new Date()
      });
    } catch (auditError) {
      console.error('Failed to log access:', auditError);
    }
  }
}

// Error response formatters
export function formatError(error: AppError, includeStack = false) {
  const response = {
    success: false,
    message: error.message,
    code: error.code,
    statusCode: error.statusCode,
    timestamp: error.timestamp.toISOString(),
    ...(error.details && { details: error.details })
  };

  if (includeStack && error.stackTrace) {
    return {
      ...response,
      stack: error.stackTrace
    };
  }

  return response;
}

// Custom error classes for common scenarios
export class BusinessLogicError extends AppError {
  constructor(message: string, details?: any) {
    super(message, 'BUSINESS_LOGIC_ERROR', 422, details);
  }
}

export class ConfigurationError extends AppError {
  constructor(message: string) {
    super(message, 'CONFIGURATION_ERROR', 500);
  }
}

export class MaintenanceError extends AppError {
  constructor(message: string = 'Service is temporarily unavailable for maintenance') {
    super(message, 'MAINTENANCE_ERROR', 503);
  }
}

// Error recovery strategies
export const errorRecovery = {
  retry: (fn: Function, retries = 3, delay = 1000) => {
    return async (...args: any[]) => {
      for (let i = 0; i < retries; i++) {
        try {
          return await fn(...args);
        } catch (error) {
          if (i === retries - 1) throw error;
          await new Promise(resolve => setTimeout(resolve, delay * Math.pow(2, i)));
        }
      }
    };
  },

  fallback: (primaryFn: Function, fallbackFn: Function) => {
    return async (...args: any[]) => {
      try {
        return await primaryFn(...args);
      } catch (error) {
        console.warn('Primary function failed, using fallback:', (error as Error).message);
        return await fallbackFn(...args);
      }
    };
  }
};