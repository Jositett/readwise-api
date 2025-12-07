import { AppError, ValidationError, NotFoundError, ForbiddenError, UnauthorizedError, DatabaseError, ExternalServiceError, createErrorFromUnknown, logError } from './errors'

/**
 * Centralized error handler for services
 */
export class ErrorHandler {
  /**
   * Handle database errors and convert them to appropriate AppError types
   */
  static handleDatabaseError(error: any, operation: string = 'Database operation'): AppError {
    const normalizedError = createErrorFromUnknown(error);
    
    logError(normalizedError, `Database error in ${operation}`);
    
    // Check for specific database error patterns
    if (error.code) {
      switch (error.code) {
        case 'SQLITE_CONSTRAINT_UNIQUE':
        case '23505': // PostgreSQL unique constraint violation
          return new AppError(`${operation} failed: Unique constraint violation`, 'DUPLICATE_ENTRY', 409, error);
          
        case 'SQLITE_CONSTRAINT_FOREIGNKEY':
        case '23503': // PostgreSQL foreign key constraint violation
          return new AppError(`${operation} failed: Invalid reference`, 'INVALID_REFERENCE', 400, error);
          
        case 'SQLITE_CONSTRAINT_NOTNULL':
        case '23502': // PostgreSQL not null constraint violation
          return new AppError(`${operation} failed: Required field missing`, 'MISSING_REQUIRED_FIELD', 400, error);
          
        case 'SQLITE_BUSY':
        case '55P03': // PostgreSQL lock timeout
          return new AppError(`${operation} failed: Resource temporarily unavailable`, 'RESOURCE_BUSY', 423, error);
          
        default:
          break;
      }
    }
    
    // Check for timeout errors
    if (error.message && error.message.includes('timeout')) {
      return new DatabaseError(`${operation} timed out`, error);
    }
    
    // Default database error
    return new DatabaseError(`${operation} failed`, error);
  }

  /**
   * Handle validation errors and convert them to ValidationError
   */
  static handleValidationError(error: any, context: string = 'Validation'): ValidationError {
    const normalizedError = createErrorFromUnknown(error);
    
    logError(normalizedError, `Validation error in ${context}`);
    
    let errors: any[] = [];
    
    // Handle different validation error formats
    if (error.issues) {
      // Zod error format
      errors = error.issues.map((issue: any) => ({
        field: issue.path.join('.'),
        message: issue.message,
        code: issue.code,
        received: issue.received
      }));
    } else if (error.details) {
      // Custom validation error format
      errors = Array.isArray(error.details) ? error.details : [error.details];
    } else if (error.message) {
      // Simple error message
      errors = [{ message: error.message }];
    }
    
    return new ValidationError(`${context} failed`, errors);
  }

  /**
   * Handle external service errors
   */
  static handleExternalServiceError(error: any, service: string = 'External service'): ExternalServiceError {
    const normalizedError = createErrorFromUnknown(error);
    
    logError(normalizedError, `External service error: ${service}`);
    
    return new ExternalServiceError(`${service} is currently unavailable`, error);
  }

  /**
   * Handle authentication/authorization errors
   */
  static handleAuthError(error: any, context: string = 'Authentication'): AppError {
    const normalizedError = createErrorFromUnknown(error);
    
    logError(normalizedError, `Auth error in ${context}`);
    
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return new UnauthorizedError('Invalid or expired authentication token');
    }
    
    if (error.name === 'UnauthorizedError') {
      return new UnauthorizedError(error.message || 'Unauthorized access');
    }
    
    if (error.name === 'ForbiddenError') {
      return new ForbiddenError(error.message || 'Access forbidden');
    }
    
    return new UnauthorizedError(`${context} failed`);
  }

  /**
   * Handle file processing errors
   */
  static handleFileError(error: any, operation: string = 'File operation'): AppError {
    const normalizedError = createErrorFromUnknown(error);
    
    logError(normalizedError, `File error in ${operation}`);
    
    if (error.code === 'FILE_TOO_LARGE') {
      return new AppError('File size exceeds maximum allowed limit', 'FILE_TOO_LARGE', 413, error);
    }
    
    if (error.code === 'UNSUPPORTED_FILE_TYPE') {
      return new AppError('File type is not supported', 'UNSUPPORTED_FILE_TYPE', 415, error);
    }
    
    if (error.code === 'FILE_NOT_FOUND') {
      return new NotFoundError('File not found');
    }
    
    return new AppError(`${operation} failed`, 'FILE_PROCESSING_ERROR', 500, error);
  }

  /**
   * Handle business logic errors
   */
  static handleBusinessLogicError(error: any, context: string = 'Business logic'): AppError {
    const normalizedError = createErrorFromUnknown(error);
    
    logError(normalizedError, `Business logic error in ${context}`);
    
    // Check for specific business logic error patterns
    if (error.message && error.message.includes('not found')) {
      return new NotFoundError(error.message);
    }
    
    if (error.message && error.message.includes('already exists')) {
      return new AppError(error.message, 'ALREADY_EXISTS', 409, error);
    }
    
    if (error.message && error.message.includes('insufficient permissions')) {
      return new ForbiddenError(error.message);
    }
    
    return new AppError(`${context} failed`, 'BUSINESS_LOGIC_ERROR', 422, error);
  }

  /**
   * Generic error handler that determines the appropriate error type
   */
  static handleGenericError(error: any, context: string = 'Operation'): AppError {
    const normalizedError = createErrorFromUnknown(error);
    
    logError(normalizedError, `Generic error in ${context}`);
    
    // Try to determine error type based on properties
    if (normalizedError.code) {
      switch (normalizedError.code) {
        case 'VALIDATION_ERROR':
          return this.handleValidationError(error, context);
        case 'NOT_FOUND':
          return new NotFoundError(normalizedError.message);
        case 'FORBIDDEN':
          return new ForbiddenError(normalizedError.message);
        case 'UNAUTHORIZED':
          return new UnauthorizedError(normalizedError.message);
        case 'DATABASE_ERROR':
          return this.handleDatabaseError(error, context);
        case 'EXTERNAL_SERVICE_ERROR':
          return this.handleExternalServiceError(error, context);
        default:
          break;
      }
    }
    
    // Try to determine based on error name
    if (normalizedError.name) {
      switch (normalizedError.name) {
        case 'ValidationError':
          return this.handleValidationError(error, context);
        case 'NotFoundError':
          return new NotFoundError(normalizedError.message);
        case 'ForbiddenError':
          return new ForbiddenError(normalizedError.message);
        case 'UnauthorizedError':
          return new UnauthorizedError(normalizedError.message);
        case 'DatabaseError':
          return this.handleDatabaseError(error, context);
        case 'ExternalServiceError':
          return this.handleExternalServiceError(error, context);
        default:
          break;
      }
    }
    
    // Default to generic AppError
    return new AppError(`${context} failed`, 'OPERATION_FAILED', 500, normalizedError);
  }

  /**
   * Create a safe error response for clients
   */
  static createSafeErrorResponse(error: AppError, includeDetails: boolean = false) {
    const response: any = {
      success: false,
      message: error.message,
      code: error.code,
      statusCode: error.statusCode,
      timestamp: error.timestamp.toISOString()
    };
    
    // Include details only in development or if explicitly requested
    if (includeDetails || process.env.NODE_ENV === 'development') {
      response.details = error.details;
    }
    
    return response;
  }

  /**
   * Wrap async operations with error handling
   */
  static async wrapAsyncOperation<T>(
    operation: () => Promise<T>,
    context: string = 'Operation',
    errorMapper?: (error: any) => AppError
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      const handledError = errorMapper 
        ? errorMapper(error)
        : this.handleGenericError(error, context);
      
      throw handledError;
    }
  }

  /**
   * Retry operation with exponential backoff
   */
  static async retryOperation<T>(
    operation: () => Promise<T>,
    maxRetries: number = 3,
    baseDelay: number = 1000,
    context: string = 'Operation'
  ): Promise<T> {
    let lastError: any;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await this.wrapAsyncOperation(operation, context);
      } catch (error) {
        lastError = error;
        
        if (attempt === maxRetries) {
          throw this.handleGenericError(error, `${context} (after ${maxRetries} retries)`);
        }
        
        const delay = baseDelay * Math.pow(2, attempt);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    throw lastError;
  }
}

/**
 * Decorator for automatically handling errors in class methods
 */
export function HandleErrors(context?: string) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;
    
    descriptor.value = async function (...args: any[]) {
      const methodContext = context || `${target.constructor.name}.${propertyKey}`;
      
      try {
        return await ErrorHandler.wrapAsyncOperation(
          () => originalMethod.apply(this, args),
          methodContext
        );
      } catch (error) {
        // Re-throw the handled error
        throw error;
      }
    };
    
    return descriptor;
  };
}

/**
 * Utility function to check if an error is safe to expose to clients
 */
export function isSafeError(error: AppError): boolean {
  const safeErrorCodes = [
    'VALIDATION_ERROR',
    'NOT_FOUND',
    'FORBIDDEN',
    'UNAUTHORIZED',
    'CONFLICT',
    'RATE_LIMIT_EXCEEDED',
    'FILE_TOO_LARGE',
    'UNSUPPORTED_FILE_TYPE'
  ];
  
  return safeErrorCodes.includes(error.code) || error.isClientError();
}