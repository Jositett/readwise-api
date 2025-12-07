# Error Handling Guide for Readera Cloudflare API

This document outlines the standardized error handling patterns implemented across the Readera Cloudflare codebase.

## Table of Contents

1. [Overview](#overview)
2. [Error Types](#error-types)
3. [Error Infrastructure](#error-infrastructure)
4. [Service Error Handling](#service-error-handling)
5. [Route Error Handling](#route-error-handling)
6. [Error Recovery Strategies](#error-recovery-strategies)
7. [Logging and Monitoring](#logging-and-monitoring)
8. [Best Practices](#best-practices)
9. [Migration Guide](#migration-guide)

## Overview

The Readera Cloudflare API now implements a consistent, comprehensive error handling system that ensures:

- **Consistent error responses** across all endpoints
- **Proper HTTP status codes** for different error types
- **Structured error logging** for debugging and monitoring
- **Error recovery strategies** for resilience
- **Security-conscious error messages** that don't leak sensitive information

## Error Types

### Base Error Class: `AppError`

All errors in the system extend from the `AppError` base class, which provides:

```typescript
class AppError extends Error {
  readonly timestamp: Date;
  readonly stackTrace?: string;
  
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500,
    public details?: any
  )
}
```

### Error Categories

#### 1. Client Errors (4xx)
- `ValidationError` - Input validation failures
- `NotFoundError` - Resource not found
- `ConflictError` - Resource conflicts
- `ForbiddenError` - Access denied
- `UnauthorizedError` - Authentication failures

#### 2. Server Errors (5xx)
- `DatabaseError` - Database operation failures
- `ExternalServiceError` - Third-party service failures
- `FileProcessingError` - File operation failures
- `BusinessLogicError` - Application logic failures

#### 3. Utility Error Classes
- `EmailServiceError` - Email sending failures
- `PaymentError` - Payment processing failures
- `SearchError` - Search operation failures
- `EncryptionError` - Cryptographic operation failures

### Error Response Format

All error responses follow a consistent format:

```json
{
  "success": false,
  "message": "Human-readable error message",
  "code": "ERROR_CODE",
  "statusCode": 400,
  "timestamp": "2025-12-03T03:17:44.027Z",
  "details": {
    // Optional additional error details
  }
}
```

## Error Infrastructure

### Core Files

1. **`src/lib/errors.ts`** - Base error classes and utility functions
2. **`src/lib/error-handler.ts`** - Service-level error handling utilities
3. **`src/lib/route-handler.ts`** - Route-level error handling utilities
4. **`src/middleware/error.ts`** - Global error middleware

### Error Utility Functions

```typescript
// Check error types
isAppError(error)           // Check if error is AppError
isValidationError(error)    // Check if error is ValidationError
isNotFoundError(error)      // Check if error is NotFoundError
isForbiddenError(error)     // Check if error is ForbiddenError
isUnauthorizedError(error)  // Check if error is UnauthorizedError
isConflictError(error)      // Check if error is ConflictError

// Create safe errors from unknown errors
createErrorFromUnknown(error, defaultMessage)

// Log errors with context
logError(error, context)
```

## Service Error Handling

### Using ErrorHandler Class

Services should use the `ErrorHandler` class for consistent error handling:

```typescript
import { ErrorHandler } from '../lib/error-handler';

class MyService {
  async createUser(userData: any) {
    try {
      // Database operation
      const result = await this.db.insert(users).values(userData).returning();
      return result;
    } catch (error) {
      // Handle database errors
      throw ErrorHandler.handleDatabaseError(error, 'Create user');
    }
  }
  
  async validateInput(data: any) {
    try {
      // Validation logic
      const validated = schema.parse(data);
      return validated;
    } catch (error) {
      // Handle validation errors
      throw ErrorHandler.handleValidationError(error, 'User input');
    }
  }
}
```

### Error Handling Methods

- `handleDatabaseError(error, operation)` - Handle database errors
- `handleValidationError(error, context)` - Handle validation errors
- `handleExternalServiceError(error, service)` - Handle external service errors
- `handleAuthError(error, context)` - Handle authentication errors
- `handleFileError(error, operation)` - Handle file operation errors
- `handleBusinessLogicError(error, context)` - Handle business logic errors
- `handleGenericError(error, context)` - Handle any error

### Error Recovery Strategies

```typescript
// Retry with exponential backoff
const result = await ErrorHandler.retryOperation(
  () => this.db.query('SELECT * FROM users'),
  3, // max retries
  1000, // base delay
  'Database query'
);

// Wrap async operations
const result = await ErrorHandler.wrapAsyncOperation(
  () => this.processData(data),
  'Data processing',
  (error) => this.customErrorMapper(error)
);
```

## Route Error Handling

### Using RouteHandler Class

Routes should use the `RouteHandler` class for consistent error handling:

```typescript
import { RouteHandler } from '../lib/route-handler';

const app = new Hono();

// Basic route handling
app.post('/users', async (c) => {
  return RouteHandler.execute(c, async (ctx) => {
    const data = await ctx.req.json();
    const user = await userService.createUser(data);
    return user;
  }, 'Create user');
});

// Authenticated route handling
app.get('/profile', async (c) => {
  return RouteHandler.executeAuthenticated(c, async (ctx, userId) => {
    const profile = await userService.getUserProfile(userId);
    return profile;
  }, 'Get user profile');
});

// Authorized route handling
app.put('/users/:id', async (c) => {
  return RouteHandler.executeAuthorized(
    c,
    async (ctx, userId) => {
      const data = await ctx.req.json();
      const user = await userService.updateUser(userId, data);
      return user;
    },
    async (userId, ctx) => {
      // Check if user can update this profile
      const targetUserId = ctx.req.param('id');
      return userId === targetUserId || await hasAdminRole(userId);
    },
    'Update user'
  );
});

// Route with validation
app.post('/users', async (c) => {
  return RouteHandler.executeWithValidation(
    c,
    async (ctx) => {
      const data = await ctx.req.json();
      return userSchema.parse(data); // Throws ValidationError if invalid
    },
    async (ctx, validatedData) => {
      const user = await userService.createUser(validatedData);
      return user;
    },
    'Create user'
  );
});
```

### Route Handler Methods

- `execute(ctx, handler, operation)` - Basic route execution
- `executeWithResponse(ctx, handler, operation)` - Route that returns Response
- `executeAuthenticated(ctx, handler, operation)` - Authenticated route
- `executeAuthorized(ctx, handler, authCheck, operation)` - Authorized route
- `executeWithValidation(ctx, validation, handler, operation)` - Route with validation
- `executeWithPagination(ctx, handler, operation)` - Route with pagination
- `executeFileUpload(ctx, handler, operation)` - File upload route

## Error Recovery Strategies

### Retry Mechanism

```typescript
// Retry database operations
const result = await ErrorHandler.retryOperation(
  () => this.db.query('SELECT * FROM users'),
  3, // max retries
  1000, // base delay in ms
  'Database query'
);
```

### Fallback Mechanism

```typescript
// Fallback to cache if primary service fails
const result = await ErrorHandler.errorRecovery.fallback(
  () => this.primaryService.getData(),
  () => this.cacheService.getData()
);
```

### Circuit Breaker Pattern

For external services, implement circuit breaker pattern:

```typescript
class CircuitBreakerService {
  private failureCount = 0;
  private lastFailureTime = 0;
  private readonly maxFailures = 5;
  private readonly timeout = 60000; // 1 minute
  
  async callExternalService() {
    if (this.isCircuitOpen()) {
      throw new ExternalServiceError('Service temporarily unavailable');
    }
    
    try {
      const result = await this.externalService.call();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }
  
  private isCircuitOpen(): boolean {
    return this.failureCount >= this.maxFailures && 
           Date.now() - this.lastFailureTime < this.timeout;
  }
  
  private onSuccess() {
    this.failureCount = 0;
  }
  
  private onFailure() {
    this.failureCount++;
    this.lastFailureTime = Date.now();
  }
}
```

## Logging and Monitoring

### Error Logging

All errors are automatically logged with context:

```typescript
logError(error, 'Context description');
```

Log format includes:
- Error message and code
- Stack trace (in development)
- Timestamp
- Context information
- User ID (if available)
- Request details

### Error Tracking

The system tracks errors in the database for monitoring:

```typescript
const errorService = new ErrorTrackingService(db);
await errorService.logError({
  message: error.message,
  level: 'error',
  stack: error.stack,
  context: {
    method: 'POST',
    url: '/api/users',
    userId: 'user-123',
    statusCode: 500
  },
  userId: 'user-123',
  url: '/api/users',
  userAgent: 'Mozilla/5.0...',
  ipAddress: '192.168.1.1',
  environment: 'production',
  tags: ['api', 'error', 'database_error'],
  metadata: {
    errorName: 'DatabaseError',
    errorCode: 'DATABASE_ERROR',
    statusCode: 500,
    details: { originalError: 'Connection timeout' }
  }
});
```

### Audit Logging

Security-related events are logged for audit purposes:

```typescript
const auditService = new AuditService(db);
await auditService.logError(requestInfo, error);
```

## Best Practices

### 1. Always Use Custom Error Types

❌ **Bad:**
```typescript
throw new Error('User not found');
```

✅ **Good:**
```typescript
throw new NotFoundError('User not found');
```

### 2. Provide Meaningful Error Messages

❌ **Bad:**
```typescript
throw new AppError('Error', 'UNKNOWN_ERROR');
```

✅ **Good:**
```typescript
throw new AppError('Failed to create user', 'USER_CREATION_FAILED', 500, {
  originalError: error.message
});
```

### 3. Include Context in Error Details

✅ **Good:**
```typescript
throw new DatabaseError('Failed to insert user', {
  operation: 'INSERT',
  table: 'users',
  originalError: error.message
});
```

### 4. Handle Errors at Appropriate Levels

- **Service layer:** Handle technical errors (database, external services)
- **Route layer:** Handle business logic errors and validation
- **Middleware:** Handle unexpected errors and provide fallback responses

### 5. Don't Expose Sensitive Information

❌ **Bad:**
```typescript
throw new AppError(`Database connection failed: ${dbConnectionString}`, 'DB_ERROR');
```

✅ **Good:**
```typescript
throw new DatabaseError('Database connection failed');
```

### 6. Use Appropriate HTTP Status Codes

- **400** - Bad Request (validation errors)
- **401** - Unauthorized (authentication required)
- **403** - Forbidden (insufficient permissions)
- **404** - Not Found (resource not found)
- **409** - Conflict (resource conflicts)
- **429** - Too Many Requests (rate limiting)
- **500** - Internal Server Error (unexpected errors)
- **502/503** - Bad Gateway/Service Unavailable (external services)

### 7. Implement Error Recovery

```typescript
// Retry transient failures
const result = await ErrorHandler.retryOperation(
  () => this.externalService.call(),
  3,
  1000
);
```

## Migration Guide

### Migrating Existing Services

1. **Import ErrorHandler:**
```typescript
import { ErrorHandler } from '../lib/error-handler';
```

2. **Wrap database operations:**
```typescript
// Before
const result = await this.db.query('SELECT * FROM users');

// After
const result = await ErrorHandler.wrapAsyncOperation(
  () => this.db.query('SELECT * FROM users'),
  'Get users'
);
```

3. **Replace raw errors with custom error types:**
```typescript
// Before
throw new Error('User not found');

// After
throw new NotFoundError('User not found');
```

### Migrating Existing Routes

1. **Import RouteHandler:**
```typescript
import { RouteHandler } from '../lib/route-handler';
```

2. **Wrap route handlers:**
```typescript
// Before
app.get('/users', async (c) => {
  const users = await userService.getUsers();
  return c.json(users);
});

// After
app.get('/users', async (c) => {
  return RouteHandler.execute(c, async (ctx) => {
    const users = await userService.getUsers();
    return users;
  }, 'Get users');
});
```

3. **Replace manual error handling:**
```typescript
// Before
app.get('/users/:id', async (c) => {
  try {
    const user = await userService.getUser(c.req.param('id'));
    return c.json(user);
  } catch (error) {
    if (error.name === 'NotFoundError') {
      return c.json({ message: 'User not found' }, 404);
    }
    return c.json({ message: 'Internal server error' }, 500);
  }
});

// After
app.get('/users/:id', async (c) => {
  return RouteHandler.execute(c, async (ctx) => {
    const user = await userService.getUser(c.req.param('id'));
    return user;
  }, 'Get user');
});
```

### Updating Error Middleware

Replace existing error middleware with the new standardized version:

```typescript
// Remove old error middleware
// app.use('*', errorMiddleware());

// Use new error middleware
app.use('*', errorMiddleware());
```

## Conclusion

The standardized error handling system provides:

- **Consistency:** All errors follow the same patterns and formats
- **Reliability:** Proper error recovery and resilience strategies
- **Security:** Safe error messages that don't leak sensitive information
- **Observability:** Comprehensive logging and monitoring
- **Maintainability:** Clear separation of concerns and reusable utilities

By following this guide, developers can ensure consistent, robust error handling across the entire Readera Cloudflare API.