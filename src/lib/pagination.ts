import { z } from 'zod'

/**
 * Enhanced pagination schemas and utilities
 */

// Base pagination parameters
export const basePaginationSchema = z.object({
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0),
  sortBy: z.enum([
    'createdAt', 'updatedAt', 'title', 'author', 'name', 'email', 
    'rating', 'viewCount', 'downloadCount', 'order', 'level'
  ]).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
})

// Page-based pagination parameters
export const pagePaginationSchema = basePaginationSchema.extend({
  page: z.number().int().min(1)
})

// Cursor-based pagination parameters
export const cursorPaginationSchema = basePaginationSchema.extend({
  cursor: z.string()
})

// Search pagination parameters
export const searchPaginationSchema = basePaginationSchema.extend({
  query: z.string().min(1).max(200).optional(),
  filters: z.object({
    contentType: z.enum(['all', 'ebook', 'article', 'document']).optional(),
    author: z.string().optional(),
    tags: z.array(z.string()).optional(),
    dateRange: z.object({
      start: z.string().optional(),
      end: z.string().optional()
    }).optional(),
    isPublic: z.boolean().optional(),
    minViews: z.number().int().min(0).optional(),
    minDownloads: z.number().int().min(0).optional(),
    rating: z.object({
      min: z.number().min(1).max(5).optional(),
      max: z.number().min(1).max(5).optional()
    }).optional()
  }).optional()
})

// Pagination response metadata
export const paginationResponseSchema = z.object({
  total: z.number().int().min(0),
  page: z.number().int().min(0).optional(),
  limit: z.number().int().min(1).max(100),
  offset: z.number().int().min(0),
  totalPages: z.number().int().min(0),
  hasNext: z.boolean(),
  hasPrev: z.boolean(),
  nextCursor: z.string().optional(),
  prevCursor: z.string().optional()
})

// Type definitions
export type BasePaginationParams = z.infer<typeof basePaginationSchema>
export type PagePaginationParams = z.infer<typeof pagePaginationSchema>
export type CursorPaginationParams = z.infer<typeof cursorPaginationSchema>
export type SearchPaginationParams = z.infer<typeof searchPaginationSchema>
export type PaginationResponse = z.infer<typeof paginationResponseSchema>

/**
 * Pagination utility class
 */
export class PaginationHelper {
  /**
   * Calculate pagination metadata
   */
  static calculateMetadata(
    total: number,
    params: BasePaginationParams | PagePaginationParams | CursorPaginationParams
  ): PaginationResponse {
    const limit = params.limit
    const offset = 'offset' in params ? params.offset : 0
    const page = 'page' in params ? params.page : Math.floor(offset / limit) + 1
    
    const totalPages = Math.ceil(total / limit)
    const hasNext = offset + limit < total
    const hasPrev = offset > 0
    
    return {
      total,
      page,
      limit,
      offset,
      totalPages,
      hasNext,
      hasPrev
    }
  }

  /**
   * Parse pagination parameters from request query
   */
  static parsePagination(query: Record<string, any>): BasePaginationParams {
    const limit = query.limit ? parseInt(query.limit) : 20
    const offset = query.offset ? parseInt(query.offset) : 0
    const sortBy = query.sortBy || 'createdAt'
    const sortOrder = query.sortOrder || 'desc'

    return {
      limit: Math.max(1, Math.min(100, limit)),
      offset: Math.max(0, offset),
      sortBy,
      sortOrder
    }
  }

  /**
   * Parse page-based pagination parameters
   */
  static parsePagePagination(query: Record<string, any>): PagePaginationParams {
    const params = this.parsePagination(query)
    const page = query.page ? parseInt(query.page) : 1
    
    return {
      ...params,
      page: Math.max(1, page)
    }
  }

  /**
   * Parse cursor-based pagination parameters
   */
  static parseCursorPagination(query: Record<string, any>): CursorPaginationParams {
    const params = this.parsePagination(query)
    const cursor = query.cursor
    
    return {
      ...params,
      cursor
    }
  }

  /**
   * Build SQL ORDER BY clause from pagination parameters
   */
  static buildOrderBy(params: BasePaginationParams): string {
    const { sortBy, sortOrder } = params
    const direction = sortOrder === 'asc' ? 'ASC' : 'DESC'
    
    // Map field names to database columns
    const fieldMap: Record<string, string> = {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      title: 'title',
      author: 'author',
      name: 'name',
      email: 'email',
      rating: 'rating',
      viewCount: 'view_count',
      downloadCount: 'download_count',
      order: 'order',
      level: 'level'
    }
    
    const column = fieldMap[sortBy] || sortBy
    return `${column} ${direction}`
  }

  /**
   * Build SQL LIMIT/OFFSET clause
   */
  static buildLimitOffset(params: BasePaginationParams): string {
    const { limit, offset } = params
    return `LIMIT ${limit} OFFSET ${offset}`
  }

  /**
   * Validate pagination parameters
   */
  static validatePagination(params: any): BasePaginationParams {
    return basePaginationSchema.parse(params)
  }

  /**
   * Validate page-based pagination parameters
   */
  static validatePagePagination(params: any): PagePaginationParams {
    return pagePaginationSchema.parse(params)
  }

  /**
   * Validate cursor-based pagination parameters
   */
  static validateCursorPagination(params: any): CursorPaginationParams {
    return cursorPaginationSchema.parse(params)
  }

  /**
   * Validate search pagination parameters
   */
  static validateSearchPagination(params: any): SearchPaginationParams {
    return searchPaginationSchema.parse(params)
  }

  /**
   * Create pagination response with data
   */
  static createResponse<T>(
    data: T[],
    total: number,
    params: BasePaginationParams | PagePaginationParams | CursorPaginationParams
  ): {
    data: T[]
    pagination: PaginationResponse
  } {
    return {
      data,
      pagination: this.calculateMetadata(total, params)
    }
  }

  /**
   * Apply pagination to a database query result
   */
  static applyPagination<T>(
    items: T[],
    total: number,
    params: BasePaginationParams
  ): {
    items: T[]
    pagination: PaginationResponse
  } {
    const metadata = this.calculateMetadata(total, params)
    
    return {
      items,
      pagination: metadata
    }
  }
}

/**
 * Utility function to create consistent pagination responses
 */
export function createPaginatedResponse<T>(
  data: T[],
  total: number,
  params: BasePaginationParams
): { data: T[]; pagination: PaginationResponse } {
  return PaginationHelper.createResponse(data, total, params)
}

/**
 * Utility function to validate and parse pagination from query parameters
 */
export function parseQueryPagination(query: Record<string, any>): BasePaginationParams {
  return PaginationHelper.parsePagination(query)
}