// Enhanced error types with better categorization and additional utility methods

export class AppError extends Error {
  public readonly timestamp: Date;
  public readonly stackTrace?: string;

  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500,
    public details?: any
  ) {
    super(message);
    this.name = 'AppError';
    this.timestamp = new Date();
    
    // Capture stack trace for debugging
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
    this.stackTrace = this.stack;
  }

  /**
   * Convert error to JSON for logging and API responses
   */
  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      statusCode: this.statusCode,
      timestamp: this.timestamp.toISOString(),
      details: this.details,
      stack: process.env.NODE_ENV === 'development' ? this.stackTrace : undefined
    };
  }

  /**
   * Check if error is a client error (4xx)
   */
  isClientError(): boolean {
    return this.statusCode >= 400 && this.statusCode < 500;
  }

  /**
   * Check if error is a server error (5xx)
   */
  isServerError(): boolean {
    return this.statusCode >= 500;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, public errors: any[] = []) {
    super(message, 'VALIDATION_ERROR', 400, { validationErrors: errors });
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Resource not found') {
    super(message, 'NOT_FOUND', 404);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends AppError {
  constructor(message: string = 'Resource conflict') {
    super(message, 'CONFLICT', 409);
    this.name = 'ConflictError';
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Access forbidden') {
    super(message, 'FORBIDDEN', 403);
    this.name = 'ForbiddenError';
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized') {
    super(message, 'UNAUTHORIZED', 401);
    this.name = 'UnauthorizedError';
  }
}

export class UserNotFoundError extends NotFoundError {
  constructor(message: string = 'User not found') {
    super(message);
    this.name = 'UserNotFoundError';
  }
}

export class ContentNotFoundError extends NotFoundError {
  constructor(message: string = 'Content not found') {
    super(message);
    this.name = 'ContentNotFoundError';
  }
}

export class ChapterNotFoundError extends NotFoundError {
  constructor(message: string = 'Chapter not found') {
    super(message);
    this.name = 'ChapterNotFoundError';
  }
}

export class BookmarkNotFoundError extends NotFoundError {
  constructor(message: string = 'Bookmark not found') {
    super(message);
    this.name = 'BookmarkNotFoundError';
  }
}

export class HighlightNotFoundError extends NotFoundError {
  constructor(message: string = 'Highlight not found') {
    super(message);
    this.name = 'HighlightNotFoundError';
  }
}

export class ProgressNotFoundError extends NotFoundError {
  constructor(message: string = 'Reading progress not found') {
    super(message);
    this.name = 'ProgressNotFoundError';
  }
}

export class InvalidCredentialsError extends UnauthorizedError {
  constructor(message: string = 'Invalid credentials') {
    super(message);
    this.name = 'InvalidCredentialsError';
  }
}

export class EmailAlreadyExistsError extends ConflictError {
  constructor(message: string = 'Email already exists') {
    super(message);
    this.name = 'EmailAlreadyExistsError';
  }
}

export class UsernameAlreadyExistsError extends ConflictError {
  constructor(message: string = 'Username already exists') {
    super(message);
    this.name = 'UsernameAlreadyExistsError';
  }
}

export class FileProcessingError extends AppError {
  constructor(message: string = 'File processing failed', details?: any) {
    super(message, 'FILE_PROCESSING_ERROR', 500, details);
    this.name = 'FileProcessingError';
  }
}

export class FileTooLargeError extends AppError {
  constructor(message: string = 'File too large', details?: any) {
    super(message, 'FILE_TOO_LARGE', 413, details);
    this.name = 'FileTooLargeError';
  }
}

export class UnsupportedFileTypeError extends AppError {
  constructor(message: string = 'Unsupported file type', details?: any) {
    super(message, 'UNSUPPORTED_FILE_TYPE', 415, details);
    this.name = 'UnsupportedFileTypeError';
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = 'Rate limit exceeded', details?: any) {
    super(message, 'RATE_LIMIT_EXCEEDED', 429, details);
    this.name = 'RateLimitError';
  }
}

export class DatabaseError extends AppError {
  constructor(message: string = 'Database operation failed', details?: any) {
    super(message, 'DATABASE_ERROR', 500, details);
    this.name = 'DatabaseError';
  }
}

export class ExternalServiceError extends AppError {
  constructor(message: string = 'External service error', details?: any) {
    super(message, 'EXTERNAL_SERVICE_ERROR', 502, details);
    this.name = 'ExternalServiceError';
  }
}

export class EmailServiceError extends AppError {
  constructor(message: string = 'Email service error', details?: any) {
    super(message, 'EMAIL_SERVICE_ERROR', 500, details);
    this.name = 'EmailServiceError';
  }
}

export class PaymentError extends AppError {
  constructor(message: string = 'Payment processing failed', details?: any) {
    super(message, 'PAYMENT_ERROR', 400, details);
    this.name = 'PaymentError';
  }
}

export class StripeWebhookError extends AppError {
  constructor(message: string = 'Invalid Stripe webhook', details?: any) {
    super(message, 'STRIPE_WEBHOOK_ERROR', 400, details);
    this.name = 'StripeWebhookError';
  }
}

export class SearchError extends AppError {
  constructor(message: string = 'Search operation failed', details?: any) {
    super(message, 'SEARCH_ERROR', 500, details);
    this.name = 'SearchError';
  }
}

export class EncryptionError extends AppError {
  constructor(message: string = 'Encryption failed', details?: any) {
    super(message, 'ENCRYPTION_ERROR', 500, details);
    this.name = 'EncryptionError';
  }
}

export class DecryptionError extends AppError {
  constructor(message: string = 'Decryption failed', details?: any) {
    super(message, 'DECRYPTION_ERROR', 500, details);
    this.name = 'DecryptionError';
  }
}

export class AccessDeniedError extends ForbiddenError {
  constructor(message: string = 'Access denied') {
    super(message);
    this.name = 'AccessDeniedError';
  }
}

export class InsufficientPermissionsError extends ForbiddenError {
  constructor(message: string = 'Insufficient permissions') {
    super(message);
    this.name = 'InsufficientPermissionsError';
  }
}

export class ContentAccessError extends ForbiddenError {
  constructor(message: string = 'Content access denied') {
    super(message);
    this.name = 'ContentAccessError';
  }
}

export class ContentAlreadyExistsError extends ConflictError {
  constructor(message: string = 'Content already exists') {
    super(message);
    this.name = 'ContentAlreadyExistsError';
  }
}

export class ChapterAlreadyExistsError extends ConflictError {
  constructor(message: string = 'Chapter already exists') {
    super(message);
    this.name = 'ChapterAlreadyExistsError';
  }
}

export class BookmarkAlreadyExistsError extends ConflictError {
  constructor(message: string = 'Bookmark already exists') {
    super(message);
    this.name = 'BookmarkAlreadyExistsError';
  }
}

export class HighlightAlreadyExistsError extends ConflictError {
  constructor(message: string = 'Highlight already exists') {
    super(message);
    this.name = 'HighlightAlreadyExistsError';
  }
}

export class ProgressAlreadyExistsError extends ConflictError {
  constructor(message: string = 'Reading progress already exists') {
    super(message);
    this.name = 'ProgressAlreadyExistsError';
  }
}

export class ContentNotPublishedError extends ForbiddenError {
  constructor(message: string = 'Content is not published') {
    super(message);
    this.name = 'ContentNotPublishedError';
  }
}

export class ContentNotPublicError extends ForbiddenError {
  constructor(message: string = 'Content is not public') {
    super(message);
    this.name = 'ContentNotPublicError';
  }
}

export class ContentNotFreeError extends ForbiddenError {
  constructor(message: string = 'Content is not free') {
    super(message);
    this.name = 'ContentNotFreeError';
  }
}

export class ContentNotOwnedError extends ForbiddenError {
  constructor(message: string = 'Content is not owned') {
    super(message);
    this.name = 'ContentNotOwnedError';
  }
}

export class ContentNotDownloadableError extends ForbiddenError {
  constructor(message: string = 'Content is not downloadable') {
    super(message);
    this.name = 'ContentNotDownloadableError';
  }
}

export class ContentNotReadableError extends ForbiddenError {
  constructor(message: string = 'Content is not readable') {
    super(message);
    this.name = 'ContentNotReadableError';
  }
}

export class ContentNotSearchableError extends ForbiddenError {
  constructor(message: string = 'Content is not searchable') {
    super(message);
    this.name = 'ContentNotSearchableError';
  }
}

export class ContentNotIndexableError extends ForbiddenError {
  constructor(message: string = 'Content is not indexable') {
    super(message);
    this.name = 'ContentNotIndexableError';
  }
}

export class ContentNotProcessableError extends ForbiddenError {
  constructor(message: string = 'Content is not processable') {
    super(message);
    this.name = 'ContentNotProcessableError';
  }
}

export class ContentNotDeletableError extends ForbiddenError {
  constructor(message: string = 'Content is not deletable') {
    super(message);
    this.name = 'ContentNotDeletableError';
  }
}

export class ContentNotUpdatableError extends ForbiddenError {
  constructor(message: string = 'Content is not updatable') {
    super(message);
    this.name = 'ContentNotUpdatableError';
  }
}

export class ContentNotCreatableError extends ForbiddenError {
  constructor(message: string = 'Content is not creatable') {
    super(message);
    this.name = 'ContentNotCreatableError';
  }
}

export class ContentNotListableError extends ForbiddenError {
  constructor(message: string = 'Content is not listable') {
    super(message);
    this.name = 'ContentNotListableError';
  }
}

export class ContentNotViewableError extends ForbiddenError {
  constructor(message: string = 'Content is not viewable') {
    super(message);
    this.name = 'ContentNotViewableError';
  }
}

export class ContentNotShareableError extends ForbiddenError {
  constructor(message: string = 'Content is not shareable') {
    super(message);
    this.name = 'ContentNotShareableError';
  }
}

export class ContentNotCommentableError extends ForbiddenError {
  constructor(message: string = 'Content is not commentable') {
    super(message);
    this.name = 'ContentNotCommentableError';
  }
}

export class ContentNotRatingableError extends ForbiddenError {
  constructor(message: string = 'Content is not ratingable') {
    super(message);
    this.name = 'ContentNotRatingableError';
  }
}

export class ContentNotReviewableError extends ForbiddenError {
  constructor(message: string = 'Content is not reviewable') {
    super(message);
    this.name = 'ContentNotReviewableError';
  }
}

export class ContentNotBookmarkableError extends ForbiddenError {
  constructor(message: string = 'Content is not bookmarkable') {
    super(message);
    this.name = 'ContentNotBookmarkableError';
  }
}

export class ContentNotHighlightableError extends ForbiddenError {
  constructor(message: string = 'Content is not highlightable') {
    super(message);
    this.name = 'ContentNotHighlightableError';
  }
}

export class ContentNotProgressableError extends ForbiddenError {
  constructor(message: string = 'Content is not progressable') {
    super(message);
    this.name = 'ContentNotProgressableError';
  }
}

// Utility functions for error handling
export function isAppError(error: any): error is AppError {
  return error instanceof AppError || (error && error.name && error.code && typeof error.statusCode === 'number');
}

export function isValidationError(error: any): error is ValidationError {
  return error instanceof ValidationError || (error && error.code === 'VALIDATION_ERROR');
}

export function isNotFoundError(error: any): error is NotFoundError {
  return error instanceof NotFoundError || (error && error.code === 'NOT_FOUND');
}

export function isForbiddenError(error: any): error is ForbiddenError {
  return error instanceof ForbiddenError || (error && error.code === 'FORBIDDEN');
}

export function isUnauthorizedError(error: any): error is UnauthorizedError {
  return error instanceof UnauthorizedError || (error && error.code === 'UNAUTHORIZED');
}

export function isConflictError(error: any): error is ConflictError {
  return error instanceof ConflictError || (error && error.code === 'CONFLICT');
}

export function createErrorFromUnknown(error: unknown, defaultMessage: string = 'An unexpected error occurred'): AppError {
  if (isAppError(error)) {
    return error;
  }

  if (error instanceof Error) {
    return new AppError(error.message, 'UNKNOWN_ERROR', 500, {
      originalError: error.name,
      stack: error.stack
    });
  }

  if (typeof error === 'string') {
    return new AppError(error, 'UNKNOWN_ERROR', 500);
  }

  return new AppError(defaultMessage, 'UNKNOWN_ERROR', 500, { originalError: error });
}

export function logError(error: AppError, context?: string): void {
  const logData = {
    level: error.isClientError() ? 'warn' : 'error',
    message: error.message,
    error: error.toJSON(),
    context,
    timestamp: new Date().toISOString()
  };

  if (process.env.NODE_ENV === 'development') {
    console.error(JSON.stringify(logData, null, 2));
  } else {
    console.error(JSON.stringify(logData));
  }
}