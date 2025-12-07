import { Hono } from 'hono'
import { z } from 'zod'
import { eq, desc } from 'drizzle-orm';
import { progress } from '../db/schema';
import { ContentService } from '../services/content-service'
import { 
  contentCreateSchema, 
  contentUpdateSchema, 
  paginationSchema,
  searchSchema 
} from '../lib/validators'
import { 
  ContentNotFoundError, 
  ValidationError, 
  ForbiddenError 
} from '../lib/errors'

const app = new Hono()

// Create new content
app.post('/', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    if (!userId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    const data = await c.req.json()
    const validatedData = contentCreateSchema.parse(data)
    
    const content = await contentService.createContent(userId, validatedData)

    return c.json({
      success: true,
      message: 'Content created successfully',
      data: content
    }, 201)
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return c.json({
        success: false,
        message: 'Validation error',
        errors: error.errors
      }, 400)
    }
    if (error.name === 'ConflictError') {
      return c.json({
        success: false,
        message: 'Content with this title already exists'
      }, 409)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to create content'
    }, 500)
  }
})

// Get content by ID
app.get('/:contentId', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    const contentId = c.req.param('contentId')
    const content = await contentService.getContentById(contentId, userId)

    if (!content) {
      return c.json({
        success: false,
        message: 'Content not found'
      }, 404)
    }

    return c.json({
      success: true,
      data: content
    })
  } catch (error: any) {
    if (error.name === 'ForbiddenError') {
      return c.json({
        success: false,
        message: 'Access denied to this content'
      }, 403)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to get content'
    }, 500)
  }
})

// Get content by slug
app.get('/slug/:slug', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    const slug = c.req.param('slug')
    const content = await contentService.getContentBySlug(slug, userId)

    if (!content) {
      return c.json({
        success: false,
        message: 'Content not found'
      }, 404)
    }

    return c.json({
      success: true,
      data: content
    })
  } catch (error: any) {
    if (error.name === 'ForbiddenError') {
      return c.json({
        success: false,
        message: 'Access denied to this content'
      }, 403)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to get content'
    }, 500)
  }
})

// Update content
app.put('/:contentId', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    if (!userId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    const contentId = c.req.param('contentId')
    const data = await c.req.json()
    const validatedData = contentUpdateSchema.parse(data)
    
    const content = await contentService.updateContent(contentId, userId, validatedData)

    return c.json({
      success: true,
      message: 'Content updated successfully',
      data: content
    })
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return c.json({
        success: false,
        message: 'Validation error',
        errors: error.errors
      }, 400)
    }
    if (error.name === 'ContentNotFoundError') {
      return c.json({
        success: false,
        message: 'Content not found'
      }, 404)
    }
    if (error.name === 'ForbiddenError') {
      return c.json({
        success: false,
        message: 'You do not have permission to update this content'
      }, 403)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to update content'
    }, 500)
  }
})

// Delete content
app.delete('/:contentId', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    if (!userId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    const contentId = c.req.param('contentId')
    await contentService.deleteContent(contentId, userId)

    return c.json({
      success: true,
      message: 'Content deleted successfully'
    })
  } catch (error: any) {
    if (error.name === 'ContentNotFoundError') {
      return c.json({
        success: false,
        message: 'Content not found'
      }, 404)
    }
    if (error.name === 'ForbiddenError') {
      return c.json({
        success: false,
        message: 'You do not have permission to delete this content'
      }, 403)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to delete content'
    }, 500)
  }
})

// List content with filters
app.get('/', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    const query = c.req.query()
    const filters = {
      type: query.type,
      status: query.status,
      isPublic: query.isPublic === 'true' ? true : query.isPublic === 'false' ? false : undefined,
      createdBy: query.createdBy,
      search: query.search
    }
    
    const pagination = {
      limit: query.limit ? parseInt(query.limit) : undefined,
      offset: query.offset ? parseInt(query.offset) : undefined,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder
    }
    
    const validatedPagination = paginationSchema.parse(pagination)
    
    const result = await contentService.listContent(userId, filters, validatedPagination)

    return c.json({
      success: true,
      data: result.items,
      pagination: {
        total: result.total,
        limit: validatedPagination.limit,
        offset: validatedPagination.offset
      }
    })
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return c.json({
        success: false,
        message: 'Invalid pagination parameters',
        errors: error.errors
      }, 400)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to list content'
    }, 500)
  }
})

// Search content
app.get('/search', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    const query = c.req.query()
    const searchQuery = query.q || ''
    const limit = query.limit ? parseInt(query.limit) : 20
    
    const validatedQuery = searchSchema.parse({
      query: searchQuery,
      limit
    })
    
    const results = await contentService.searchContent(validatedQuery.query, userId)

    return c.json({
      success: true,
      data: results,
      query: validatedQuery.query
    })
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return c.json({
        success: false,
        message: 'Invalid search parameters',
        errors: error.errors
      }, 400)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to search content'
    }, 500)
  }
})

// Get content chapters
app.get('/:contentId/chapters', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    const contentId = c.req.param('contentId')
    const chapters = await contentService.listChapters(contentId)

    return c.json({
      success: true,
      data: chapters
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get chapters'
    }, 500)
  }
})

// Get user's owned content
app.get('/user/:userId/owned', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    const userId = c.req.param('userId')
    const query = c.req.query()
    
    const pagination = {
      limit: query.limit ? parseInt(query.limit) : undefined,
      offset: query.offset ? parseInt(query.offset) : undefined,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder
    }
    
    const validatedPagination = paginationSchema.parse(pagination)
    
    const result = await contentService.listContent(userId, { createdBy: userId }, validatedPagination)

    return c.json({
      success: true,
      data: result.items,
      pagination: {
        total: result.total,
        limit: validatedPagination.limit,
        offset: validatedPagination.offset
      }
    })
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return c.json({
        success: false,
        message: 'Invalid pagination parameters',
        errors: error.errors
      }, 400)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to get user content'
    }, 500)
  }
})

// Get user's reading history
app.get('/user/:userId/history', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    const userId = c.req.param('userId')
    
    // Get user's progress records
    const progressRecords = await db.query.progress.findMany({
      where: eq(progress.userId, userId),
      orderBy: [desc(progress.lastReadAt)],
      limit: 50,
      with: {
        content: true
      }
    })

    const contentList = progressRecords.map((record: any) => record.content).filter(Boolean)

    return c.json({
      success: true,
      data: contentList
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get reading history'
    }, 500)
  }
})

// Increment view count
app.post('/:contentId/views', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    const contentId = c.req.param('contentId')
    
    // For now, use a simple session approach - in production this would be more sophisticated
    const sessionId = c.req.header('X-Session-Id') || Math.random().toString(36)
    
    await contentService.incrementViewCount(contentId, sessionId)

    return c.json({
      success: true,
      message: 'View count incremented'
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to increment view count'
    }, 500)
  }
})

// Increment download count
app.post('/:contentId/downloads', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    const contentId = c.req.param('contentId')
    
    await contentService.incrementDownloadCount(contentId)

    return c.json({
      success: true,
      message: 'Download count incremented'
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to increment download count'
    }, 500)
  }
})

export const contentRoutes = app
