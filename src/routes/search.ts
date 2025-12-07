import { Hono } from 'hono'
import { z } from 'zod'
import { SearchService } from '../services/search-service'
import { PaginationHelper } from '../lib/pagination'
import { ValidationError, NotFoundError } from '../lib/errors'
import { eq, count } from 'drizzle-orm'
import { content, chapters, highlights, bookmarks } from '../db/schema'

const searchRoutes = new Hono()

// Search content, chapters, highlights, or bookmarks
searchRoutes.get('/', async (c) => {
  try {
    const query = c.req.query()
    const validatedQuery = z.object({
      q: z.string().min(2, 'Search query must be at least 2 characters'),
      type: z.enum(['content', 'chapter', 'highlight', 'bookmark', 'all']).optional().default('all'),
      limit: z.string().optional().transform(val => val ? parseInt(val) : undefined),
      offset: z.string().optional().transform(val => val ? parseInt(val) : undefined),
      sortBy: z.enum(['relevance', 'date', 'title']).optional().default('relevance'),
      sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
      userId: z.string().optional(),
      contentId: z.string().optional()
    }).parse(query)

    const searchService = new SearchService(c.get('db'))
    
    const results = await searchService.search({
      query: validatedQuery.q,
      type: validatedQuery.type,
      userId: validatedQuery.userId,
      contentId: validatedQuery.contentId,
      limit: validatedQuery.limit,
      offset: validatedQuery.offset,
      sortBy: validatedQuery.sortBy,
      sortOrder: validatedQuery.sortOrder
    })

    return c.json({
      success: true,
      message: 'Search completed successfully',
      data: results,
      meta: {
        query: validatedQuery.q,
        type: validatedQuery.type,
        total: results.length
      }
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new ValidationError('Invalid search parameters', error.issues)
    }
    throw error
  }
})

// Get search suggestions
searchRoutes.get('/suggestions', async (c) => {
  try {
    const query = c.req.query()
    const validatedQuery = z.object({
      q: z.string().min(2, 'Search query must be at least 2 characters'),
      limit: z.string().optional().transform(val => val ? parseInt(val) : 5)
    }).parse(query)

    const searchService = new SearchService(c.get('db'))
    
    const suggestions = await searchService.getSearchSuggestions(validatedQuery.q, validatedQuery.limit)

    return c.json({
      success: true,
      message: 'Search suggestions retrieved successfully',
      data: suggestions
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new ValidationError('Invalid search parameters', error.issues)
    }
    throw error
  }
})

// Get search statistics
searchRoutes.get('/stats', async (c) => {
  try {
    const query = c.req.query()
    const validatedQuery = z.object({
      contentId: z.string().optional()
    }).parse(query)

    const searchService = new SearchService(c.get('db'))
    
    // Get content count
    const contentCount = await searchService.database.select({ count: count() })
      .from(content)
      .where(validatedQuery.contentId ? eq(content.id, validatedQuery.contentId) : undefined)
      .get()

    // Get chapter count
    const chapterCount = await searchService.database.select({ count: count() })
      .from(chapters)
      .where(validatedQuery.contentId ? eq(chapters.contentId, validatedQuery.contentId) : undefined)
      .get()

    // Get highlight count
    const highlightCount = await searchService.database.select({ count: count() })
      .from(highlights)
      .where(validatedQuery.contentId ? eq(highlights.contentId, validatedQuery.contentId) : undefined)
      .get()

    // Get bookmark count
    const bookmarkCount = await searchService.database.select({ count: count() })
      .from(bookmarks)
      .where(validatedQuery.contentId ? eq(bookmarks.contentId, validatedQuery.contentId) : undefined)
      .get()

    return c.json({
      success: true,
      message: 'Search statistics retrieved successfully',
      data: {
        contentCount: contentCount?.count || 0,
        chapterCount: chapterCount?.count || 0,
        highlightCount: highlightCount?.count || 0,
        bookmarkCount: bookmarkCount?.count || 0
      }
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new ValidationError('Invalid parameters', error.issues)
    }
    throw error
  }
})

// Rebuild search index (admin only)
searchRoutes.post('/reindex', async (c) => {
  try {
    const searchService = new SearchService(c.get('db'))
    
    await searchService.reindexAll()

    return c.json({
      success: true,
      message: 'Search index rebuild completed successfully'
    })
  } catch (error) {
    throw error
  }
})

// Delete from search index (admin only)
searchRoutes.delete('/:contentId', async (c) => {
  try {
    const { contentId } = c.req.param()
    
    const searchService = new SearchService(c.get('db'))
    
    await searchService.deleteFromIndex(contentId)

    return c.json({
      success: true,
      message: 'Content removed from search index successfully'
    })
  } catch (error) {
    throw error
  }
})

export { searchRoutes }