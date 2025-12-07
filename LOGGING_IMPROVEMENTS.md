# Logging and Error Message Improvements

## Overview

This document outlines the comprehensive improvements made to logging and error messages throughout the Readera API services to enhance debugging capabilities and user experience.

## Improvements Made

### 1. Enhanced Logger Middleware (`src/middleware/logger.ts`)

#### Key Enhancements:
- **Structured Logging**: Implemented consistent JSON format for all logs
- **Sanitization**: Added automatic sanitization of sensitive information (emails, IPs, passwords)
- **Performance Tracking**: Added request timing and memory usage tracking
- **Enhanced Error Context**: Improved error logging with stack traces and additional context
- **Request ID Generation**: Added unique request IDs for tracing requests across services

#### New Features:
- IP address anonymization for privacy
- User agent truncation for readability
- Request body sanitization (removes sensitive fields)
- Dynamic log level determination based on response status
- Enhanced error details including error codes and status codes

#### Helper Functions Added:
- `sanitizeUserForLogging()` - Sanitizes user data before logging
- `sanitizeIP()` - Anonymizes IP addresses
- `sanitizeUserAgent()` - Truncates user agents for readability
- `sanitizeRequestBody()` - Removes sensitive fields from request bodies
- `generateRequestId()` - Creates unique request IDs

### 2. Content Service (`src/services/content-service.ts`)

#### Logging Enhancements:
- **Performance Monitoring**: Added operation timing for critical operations
- **Contextual Information**: Include operation IDs, user IDs, and content details
- **Enhanced Error Messages**: More descriptive error messages with context
- **Success Logging**: Track successful operations with duration metrics

#### Example Improvements:
```typescript
// Before: Generic error message
throw new Error('Failed to create content')

// After: Contextual error with operation tracking
structuredLogger.error('Content creation failed: database insert returned no result', {
  operationId,
  userId,
  title: validatedData.title,
  duration
})
```

### 3. Authentication Service (`src/services/auth-service.ts`)

#### Security-Focused Logging:
- **Login Attempt Tracking**: Log all login attempts with sanitized user information
- **Security Event Monitoring**: Track failed authentication attempts
- **Account Status Logging**: Monitor deactivated account access attempts
- **Email Sanitization**: Automatically sanitize email addresses in logs

#### Security Features:
- Operation ID tracking for security events
- Duration monitoring for performance analysis
- Sanitized email logging (e.g., "us***@example.com")
- Role and verification status tracking

### 4. Email Service (`src/services/email-service.ts`)

#### Enhanced Error Handling:
- **API Error Details**: Capture and log specific Resend API error messages
- **Send Success Tracking**: Log successful email deliveries
- **Configuration Monitoring**: Track when email sending is skipped due to missing configuration
- **Performance Metrics**: Monitor email sending duration

#### Error Context:
```typescript
// Before: Generic error
console.error('Failed to send email:', error)

// After: Structured error with context
structuredLogger.error('Email send failed: Resend API error', {
  operationId,
  to: to.replace(/(.{2}).*(@.*)/, '$1***$2'),
  statusCode: response.status,
  error: errorText,
  duration: Date.now() - startTime
})
```

### 5. Structured Logger API

#### New Logging Levels:
- `structuredLogger.debug()` - Detailed debugging information
- `structuredLogger.info()` - General information logs
- `structuredLogger.warn()` - Warning messages
- `structuredLogger.error()` - Error messages with context
- `structuredLogger.request()` - Request-specific logging
- `structuredLogger.response()` - Response-specific logging
- `structuredLogger.security()` - Security-focused logging
- `structuredLogger.performance()` - Performance metrics

#### Consistent Log Format:
```json
{
  "timestamp": "2025-12-03T03:44:02.334Z",
  "level": "info",
  "message": "Operation completed successfully",
  "operation": "createContent",
  "operationId": "unique-id",
  "userId": "user-id",
  "metadata": {
    "contentId": "content-id",
    "duration": 150
  }
}
```

## Best Practices Implemented

### 1. Sensitive Information Protection
- **Email Sanitization**: `user***@example.com`
- **IP Anonymization**: `192.168.***.***`
- **Password Removal**: Automatically strip sensitive fields from request bodies
- **User Data Minimization**: Only log essential user information

### 2. Performance Monitoring
- **Operation Timing**: Track duration of all critical operations
- **Memory Usage**: Monitor memory delta for performance analysis
- **Request Tracing**: Unique IDs for tracking requests across services
- **Performance Alerts**: Log warnings for slow operations

### 3. Error Context Enhancement
- **Stack Traces**: Include full error context in logs
- **User Context**: Associate errors with specific users and operations
- **Timing Information**: Include operation duration in error logs
- **Actionable Messages**: Provide clear, actionable error messages

### 4. Security Logging
- **Authentication Events**: Log all login attempts and failures
- **Access Control**: Track authorization failures
- **Security Metrics**: Monitor security-related operations
- **Audit Trail**: Maintain comprehensive security event logs

## Usage Examples

### Adding Logging to New Services

```typescript
import { structuredLogger } from '../middleware/logger'

export class NewService {
  async performOperation(userId: string, data: any) {
    const startTime = Date.now()
    const operationId = crypto.randomUUID()
    
    structuredLogger.performance({
      operation: 'performOperation',
      operationId,
      userId,
      metadata: { data }
    })

    try {
      // Operation logic here
      
      structuredLogger.info('Operation completed successfully', {
        operationId,
        userId,
        duration: Date.now() - startTime
      })
    } catch (error) {
      structuredLogger.error('Operation failed', {
        operationId,
        userId,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime
      })
      throw error
    }
  }
}
```

### Security Event Logging

```typescript
structuredLogger.security({
  operation: 'sensitive_operation',
  operationId,
  userId,
  metadata: {
    action: 'password_change',
    success: true
  }
})
```

### Performance Monitoring

```typescript
structuredLogger.performance({
  operation: 'database_query',
  operationId,
  duration: 150,
  metadata: {
    queryType: 'SELECT',
    table: 'users'
  }
})
```

## Configuration

### Environment Variables
- `LOG_LEVEL`: Set log level (debug, info, warn, error)
- `LOG_FORMAT`: Set log format (json, text)

### Development vs Production
- **Development**: Use `developmentLogger` for detailed text logs
- **Production**: Use `productionLogger` for structured JSON logs
- **Security**: Use `securityLogger` for security-focused events

## Benefits

1. **Enhanced Debugging**: Structured logs with consistent format and rich context
2. **Security Monitoring**: Comprehensive security event logging and audit trails
3. **Performance Insights**: Detailed performance metrics and timing information
4. **Privacy Protection**: Automatic sanitization of sensitive information
5. **Operational Excellence**: Better observability and monitoring capabilities
6. **Developer Experience**: Clear, actionable error messages and debugging information

## Future Enhancements

1. **Log Aggregation**: Implement centralized log collection
2. **Alerting**: Set up alerts for critical errors and performance issues
3. **Dashboards**: Create monitoring dashboards for key metrics
4. **Log Rotation**: Implement log rotation and retention policies
5. **External Services**: Integrate with external logging services (e.g., ELK, Splunk)

## Testing

To verify logging improvements:

1. **Unit Tests**: Test logging functions in isolation
2. **Integration Tests**: Verify logs are generated correctly in service interactions
3. **Performance Tests**: Ensure logging doesn't impact performance
4. **Security Tests**: Verify sensitive data is properly sanitized

## Migration Guide

For existing services:

1. Import the structured logger: `import { structuredLogger } from '../middleware/logger'`
2. Add operation timing and unique IDs
3. Replace console.log statements with structured logging
4. Add appropriate error context
5. Sanitize any sensitive information before logging

## Conclusion

These logging improvements provide a solid foundation for monitoring, debugging, and maintaining the Readera API. The structured approach ensures consistency across all services while maintaining security and performance standards.