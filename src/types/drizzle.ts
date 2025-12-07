// Drizzle ORM Type Definitions
// These types help eliminate the need for 'as any' assertions when working with Drizzle results

/**
 * Type for Drizzle delete operation result
 */
export interface DrizzleDeleteResult {
  changes?: number;
  lastRowId?: number;
}

/**
 * Type for Drizzle insert operation result
 */
export interface DrizzleInsertResult {
  changes?: number;
  lastRowId?: number;
}

/**
 * Type for Drizzle update operation result
 */
export interface DrizzleUpdateResult {
  changes?: number;
  lastRowId?: number;
}

/**
 * Type for Drizzle select operation result
 */
export interface DrizzleSelectResult<T> {
  [key: string]: T;
}

/**
 * Type for Drizzle memory object with specific properties
 */
export interface MemoryUsage {
  rss: number;
  heapUsed: number;
  heapTotal: number;
  external: number;
}

/**
 * Type for Drizzle enum values that need filtering
 */
export type ContentStatus = 'draft' | 'published' | 'archived' | 'deleted';
export type ContentType = 'book' | 'article' | 'document';
export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink' | 'purple';
export type BookmarkColor = 'red' | 'orange' | 'yellow' | 'green' | 'blue';

/**
 * Type guard for ContentStatus
 */
export function isContentStatus(value: any): value is ContentStatus {
  return ['draft', 'published', 'archived', 'deleted'].includes(value);
}

/**
 * Type guard for ContentType
 */
export function isContentType(value: any): value is ContentType {
  return ['book', 'article', 'document'].includes(value);
}

/**
 * Type guard for HighlightColor
 */
export function isHighlightColor(value: any): value is HighlightColor {
  return ['yellow', 'green', 'blue', 'pink', 'purple'].includes(value);
}

/**
 * Type guard for BookmarkColor
 */
export function isBookmarkColor(value: any): value is BookmarkColor {
  return ['red', 'orange', 'yellow', 'green', 'blue'].includes(value);
}

/**
 * Type for function with cleanup flag property
 */
export interface CleanupFunction extends Function {
  _cleanupStarted?: boolean;
}

/**
 * Type for Drizzle chunk data
 */
export interface ChunkData {
  chunkIndex: number;
  chunkSize: number;
  chunkHash: string;
}

/**
 * Type for Drizzle file metadata
 */
export interface FileMetadata {
  fileName: string;
  fileType: string;
  fileSize: number;
  uploadedAt: Date;
  uploadedBy: string;
  chunkCount: number;
  metadata?: any;
}