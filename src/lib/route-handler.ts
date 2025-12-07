import type { Context, Next } from 'hono'
import { AppError, ValidationError, NotFoundError, ForbiddenError, UnauthorizedError, DatabaseError, ExternalServiceError, createErrorFromUnknown, logError } from './errors'
import { ErrorHandler } from './error-handler'

/**
 * Standardized route handler that ensures consistent error handling
 */
export class RouteHandler {
  /**
   * Execute a route handler with standardized error handling
   */
  static async execute<T>(
    ctx: Context,
    handler: (ctx: Context) => Promise<T>,
    operation: string = 'Request'
  ): Promise<Response> {
    try {
      const result = await handler(ctx);
      
      // Return success response
      return ctx.json({
        success: true,
        message: `${operation} completed successfully`,
        data: result
      }, 200);
    } catch (error) {
      // Normalize and handle the error
      const normalizedError = createErrorFromUnknown(error);
      
      // Log the error with context
      logError(normalizedError, `Route error: ${operation} - ${ctx.req.method} ${ctx.req.path}`);
      
      // Create appropriate error response
      const errorResponse = ErrorHandler.createSafeErrorResponse(
        normalizedError,
        process.env.NODE_ENV === 'development'
      );
      
      // Return error response with appropriate status code
      return ctx.json(errorResponse, normalizedError.statusCode as any);
    }
  }

  /**
   * Execute a route handler that returns a direct response
   */
  static async executeWithResponse(
    ctx: Context,
    handler: (ctx: Context) => Promise<Response>,
    operation: string = 'Request'
  ): Promise<Response> {
    try {
      return await handler(ctx);
    } catch (error) {
      // Normalize and handle the error
      const normalizedError = createErrorFromUnknown(error);
      
      // Log the error with context
      logError(normalizedError, `Route error: ${operation} - ${ctx.req.method} ${ctx.req.path}`);
      
      // Create appropriate error response
      const errorResponse = ErrorHandler.createSafeErrorResponse(
        normalizedError,
        process.env.NODE_ENV === 'development'
      );
      
      // Return error response with appropriate status code
      return ctx.json(errorResponse, normalizedError.statusCode as any);
    }
  }

  /**
   * Execute a route handler with authentication required
   */
  static async executeAuthenticated<T>(
    ctx: Context,
    handler: (ctx: Context, userId: string) => Promise<T>,
    operation: string = 'Authenticated request'
  ): Promise<Response> {
    try {
      const user = ctx.get('user');
      
      if (!user) {
        throw new UnauthorizedError('Authentication required');
      }
      
      const result = await handler(ctx, user.id);
      
      // Return success response
      return ctx.json({
        success: true,
        message: `${operation} completed successfully`,
        data: result
      }, 200);
    } catch (error) {
      // Normalize and handle the error
      const normalizedError = createErrorFromUnknown(error);
      
      // Log the error with context
      logError(normalizedError, `Authenticated route error: ${operation} - ${ctx.req.method} ${ctx.req.path}`);
      
      // Create appropriate error response
      const errorResponse = ErrorHandler.createSafeErrorResponse(
        normalizedError,
        process.env.NODE_ENV === 'development'
      );
      
      // Return error response with appropriate status code
      return ctx.json(errorResponse, normalizedError.statusCode as any);
    }
  }

  /**
   * Execute a route handler with authorization check
   */
  static async executeAuthorized<T>(
    ctx: Context,
    handler: (ctx: Context, userId: string) => Promise<T>,
    authorizationCheck: (userId: string, ctx: Context) => Promise<boolean> | boolean,
    operation: string = 'Authorized request'
  ): Promise<Response> {
    try {
      const user = ctx.get('user');
      
      if (!user) {
        throw new UnauthorizedError('Authentication required');
      }
      
      const hasPermission = await authorizationCheck(user.id, ctx);
      
      if (!hasPermission) {
        throw new ForbiddenError('Insufficient permissions');
      }
      
      const result = await handler(ctx, user.id);
      
      // Return success response
      return ctx.json({
        success: true,
        message: `${operation} completed successfully`,
        data: result
      }, 200);
    } catch (error) {
      // Normalize and handle the error
      const normalizedError = createErrorFromUnknown(error);
      
      // Log the error with context
      logError(normalizedError, `Authorized route error: ${operation} - ${ctx.req.method} ${ctx.req.path}`);
      
      // Create appropriate error response
      const errorResponse = ErrorHandler.createSafeErrorResponse(
        normalizedError,
        process.env.NODE_ENV === 'development'
      );
      
      // Return error response with appropriate status code
      return ctx.json(errorResponse, normalizedError.statusCode as any);
    }
  }

  /**
   * Execute a route handler with validation
   */
  static async executeWithValidation<T>(
    ctx: Context,
    validation: (ctx: Context) => Promise<any> | any,
    handler: (ctx: Context, validatedData: any) => Promise<T>,
    operation: string = 'Validated request'
  ): Promise<Response> {
    try {
      // Validate input
      const validatedData = await validation(ctx);
      
      // Execute handler
      const result = await handler(ctx, validatedData);
      
      // Return success response
      return ctx.json({
        success: true,
        message: `${operation} completed successfully`,
        data: result
      }, 200);
    } catch (error) {
      // Handle validation errors specifically
      if (error instanceof ValidationError) {
        const errorResponse = ErrorHandler.createSafeErrorResponse(error, true);
        return ctx.json(errorResponse, error.statusCode as any);
      }
      
      // Normalize and handle other errors
      const normalizedError = createErrorFromUnknown(error);
      
      // Log the error with context
      logError(normalizedError, `Validation route error: ${operation} - ${ctx.req.method} ${ctx.req.path}`);
      
      // Create appropriate error response
      const errorResponse = ErrorHandler.createSafeErrorResponse(
        normalizedError,
        process.env.NODE_ENV === 'development'
      );
      
      // Return error response with appropriate status code
      return ctx.json(errorResponse, normalizedError.statusCode as any);
    }
  }

  /**
   * Execute a route handler with pagination support
   */
  static async executeWithPagination<T>(
    ctx: Context,
    handler: (ctx: Context, pagination: { limit: number; offset: number; sortBy?: string; sortOrder?: string }) => Promise<{ items: T[]; total: number }>,
    operation: string = 'Paginated request'
  ): Promise<Response> {
    try {
      // Extract pagination parameters
      const query = ctx.req.query();
      const pagination = {
        limit: query.limit ? parseInt(query.limit) : 20,
        offset: query.offset ? parseInt(query.offset) : 0,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder as 'asc' | 'desc' || 'desc'
      };
      
      // Execute handler
      const result = await handler(ctx, pagination);
      
      // Return success response with pagination info
      return ctx.json({
        success: true,
        message: `${operation} completed successfully`,
        data: result.items,
        pagination: {
          total: result.total,
          limit: pagination.limit,
          offset: pagination.offset,
          hasMore: result.total > pagination.offset + pagination.limit
        }
      }, 200);
    } catch (error) {
      // Normalize and handle the error
      const normalizedError = createErrorFromUnknown(error);
      
      // Log the error with context
      logError(normalizedError, `Paginated route error: ${operation} - ${ctx.req.method} ${ctx.req.path}`);
      
      // Create appropriate error response
      const errorResponse = ErrorHandler.createSafeErrorResponse(
        normalizedError,
        process.env.NODE_ENV === 'development'
      );
      
      // Return error response with appropriate status code
      return ctx.json(errorResponse, normalizedError.statusCode as any);
    }
  }

  /**
   * Execute a file upload route handler
   */
  static async executeFileUpload<T>(
    ctx: Context,
    handler: (ctx: Context, file: File, metadata?: any) => Promise<T>,
    operation: string = 'File upload'
  ): Promise<Response> {
    try {
      const formData = await ctx.req.formData();
      const file = formData.get('file') as File | null;
      
      if (!file) {
        throw new ValidationError('No file provided', [{ field: 'file', message: 'File is required' }]);
      }
      
      // Extract additional metadata if provided
      const metadata: any = {};
      for (const [key, value] of formData.entries()) {
        if (key !== 'file') {
          metadata[key] = value;
        }
      }
      
      const result = await handler(ctx, file, metadata);
      
      // Return success response
      return ctx.json({
        success: true,
        message: `${operation} completed successfully`,
        data: result
      }, 200);
    } catch (error) {
      // Handle file-specific errors
      if (error instanceof AppError && error.code === 'FILE_TOO_LARGE') {
        const errorResponse = ErrorHandler.createSafeErrorResponse(error, true);
        return ctx.json(errorResponse, error.statusCode as any);
      }
      
      if (error instanceof AppError && error.code === 'UNSUPPORTED_FILE_TYPE') {
        const errorResponse = ErrorHandler.createSafeErrorResponse(error, true);
        return ctx.json(errorResponse, error.statusCode as any);
      }
      
      // Normalize and handle other errors
      const normalizedError = createErrorFromUnknown(error);
      
      // Log the error with context
      logError(normalizedError, `File upload error: ${operation} - ${ctx.req.method} ${ctx.req.path}`);
      
      // Create appropriate error response
      const errorResponse = ErrorHandler.createSafeErrorResponse(
        normalizedError,
        process.env.NODE_ENV === 'development'
      );
      
      // Return error response with appropriate status code
      return ctx.json(errorResponse, normalizedError.statusCode as any);
    }
  }

  /**
   * Create a middleware that adds standardized error handling to routes
   */
  static createErrorHandlingMiddleware() {
    return async (ctx: Context, next: Next) => {
      try {
        await next();
      } catch (error) {
        // Normalize and handle the error
        const normalizedError = createErrorFromUnknown(error);
        
        // Log the error with context
        logError(normalizedError, `Middleware error: ${ctx.req.method} ${ctx.req.path}`);
        
        // Create appropriate error response
        const errorResponse = ErrorHandler.createSafeErrorResponse(
          normalizedError,
          process.env.NODE_ENV === 'development'
        );
        
        // Return error response with appropriate status code
        return ctx.json(errorResponse, normalizedError.statusCode as any);
      }
    };
  }
}

/**
 * Decorator for automatically adding error handling to route handlers
 */
export function RouteHandlerDecorator(operation?: string) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;
    
    descriptor.value = async function (ctx: Context, ...args: any[]) {
      const operationName = operation || `${target.constructor.name}.${propertyKey}`;
      
      return RouteHandler.execute(ctx, async (context: Context) => {
        return originalMethod.call(this, context, ...args);
      }, operationName);
    };
    
    return descriptor;
  };
}

/**
 * Utility function to create a standardized success response
 */
export function createSuccessResponse<T>(data: T, message: string = 'Operation completed successfully'): any {
  return {
    success: true,
    message,
    data
  };
}

/**
 * Utility function to create a standardized error response
 */
export function createErrorResponse(error: AppError, includeDetails: boolean = false): any {
  return ErrorHandler.createSafeErrorResponse(error, includeDetails);
}