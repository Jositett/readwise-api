import { Hono } from 'hono'
import { z } from 'zod'
import { eq, and, asc, desc } from 'drizzle-orm';
import { highlights, content, chapters, users } from '../db/schema';
import { ContentService } from '../services/content-service'
import { 
  highlightCreateSchema, 
  highlightUpdateSchema 
} from '../lib/validators'
import { 
  ValidationError, 
  NotFoundError,
  ForbiddenError 
} from '../lib/errors'

// Define a schema for bulk highlight creation
const bulkHighlightCreateSchema = z.object({
  highlights: z.array(highlightCreateSchema)
});

const app = new Hono()

// Create new highlight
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
    const validatedData = highlightCreateSchema.parse(data)
    
    const highlight = await contentService.createHighlight(userId, validatedData)

    return c.json({
      success: true,
      message: 'Highlight created successfully',
      data: highlight
    }, 201)
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return c.json({
        success: false,
        message: 'Validation error',
        errors: error.errors
      }, 400)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to create highlight'
    }, 500)
  }
})

// Get highlight by ID
app.get('/:highlightId', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    const highlightId = c.req.param('highlightId')
    const highlight = await contentService.getHighlightById(highlightId)

    if (!highlight) {
      return c.json({
        success: false,
        message: 'Highlight not found'
      }, 404)
    }

    return c.json({
      success: true,
      data: highlight
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get highlight'
    }, 500)
  }
})

// Update highlight
app.put('/:highlightId', async (c) => {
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

    const highlightId = c.req.param('highlightId')
    const data = await c.req.json()
    const validatedData = highlightUpdateSchema.parse(data)
    
    const highlight = await contentService.updateHighlight(highlightId, userId, validatedData)

    return c.json({
      success: true,
      message: 'Highlight updated successfully',
      data: highlight
    })
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return c.json({
        success: false,
        message: 'Validation error',
        errors: error.errors
      }, 400)
    }
    if (error.name === 'NotFoundError') {
      return c.json({
        success: false,
        message: 'Highlight not found'
      }, 404)
    }
    if (error.name === 'ForbiddenError') {
      return c.json({
        success: false,
        message: 'You do not have permission to update this highlight'
      }, 403)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to update highlight'
    }, 500)
  }
})

// Delete highlight
app.delete('/:highlightId', async (c) => {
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

    const highlightId = c.req.param('highlightId')
    await contentService.deleteHighlight(highlightId, userId)

    return c.json({
      success: true,
      message: 'Highlight deleted successfully'
    })
  } catch (error: any) {
    if (error.name === 'NotFoundError') {
      return c.json({
        success: false,
        message: 'Highlight not found'
      }, 404)
    }
    if (error.name === 'ForbiddenError') {
      return c.json({
        success: false,
        message: 'You do not have permission to delete this highlight'
      }, 403)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to delete highlight'
    }, 500)
  }
})

// List highlights for content
app.get('/content/:contentId', async (c) => {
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
    const highlights = await contentService.listHighlights(contentId, userId)

    return c.json({
      success: true,
      data: highlights
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get highlights'
    }, 500)
  }
})

// List highlights for chapter
app.get('/chapter/:chapterId', async (c) => {
  try {
    const db = c.get('db')
    
    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    if (!userId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    const chapterId = c.req.param('chapterId')
    
    const chapterHighlights = await db.query.highlights.findMany({
      where: and(
        eq(highlights.chapterId, chapterId),
        eq(highlights.userId, userId)
      ),
      orderBy: [asc(highlights.startPosition)]
    })

    return c.json({
      success: true,
      data: chapterHighlights
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get chapter highlights'
    }, 500)
  }
})

// Get highlights by color
app.get('/color/:color', async (c) => {
  try {
    const db = c.get('db')
    
    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    if (!userId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    const color = c.req.param('color')
    
    const colorHighlights = await db.query.highlights.findMany({
      where: and(
        eq(highlights.color, color as any),
        eq(highlights.userId, userId)
      ),
      orderBy: [desc(highlights.createdAt)]
    })

    return c.json({
      success: true,
      data: colorHighlights
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get highlights by color'
    }, 500)
  }
})

// Get public highlights for content
app.get('/content/:contentId/public', async (c) => {
  try {
    const db = c.get('db')
    
    const contentId = c.req.param('contentId')
    
    const publicHighlights = await db.query.highlights.findMany({
      where: and(
        eq(highlights.contentId, contentId),
        eq(highlights.isPublic, true)
      ),
      orderBy: [desc(highlights.createdAt)],
      with: {
        user: {
          columns: {
            id: true,
            username: true,
            avatar: true
          }
        }
      }
    })

    return c.json({
      success: true,
      data: publicHighlights
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get public highlights'
    }, 500)
  }
})

// Bulk create highlights
app.post('/bulk', async (c) => {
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
    const validatedBulkData = bulkHighlightCreateSchema.parse(data);
    const { highlights } = validatedBulkData;
    
    // The previous check for Array.isArray(highlights) || highlights.length === 0 is now redundant
    // as it's handled by the Zod schema, but keeping it for clarity or if schema changes later.
    if (highlights.length === 0) {
      return c.json({
        success: false,
        message: 'Highlights array cannot be empty'
      }, 400)
    }

    const createdHighlights = []
    
    for (const highlightData of highlights) {
      const validatedData = highlightCreateSchema.parse(highlightData)
      const highlight = await contentService.createHighlight(userId, validatedData)
      createdHighlights.push(highlight)
    }

    return c.json({
      success: true,
      message: `${createdHighlights.length} highlights created successfully`,
      data: createdHighlights
    }, 201)
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return c.json({
        success: false,
        message: 'Validation error',
        errors: error.errors
      }, 400)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to create highlights'
    }, 500)
  }
})

// Export highlights
app.get('/export/:contentId', async (c) => {
  try {
    const db = c.get('db')
    
    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    if (!userId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    const contentId = c.req.param('contentId')
    
    const exportHighlights = await db.query.highlights.findMany({
      where: and(
        eq(highlights.contentId, contentId),
        eq(highlights.userId, userId)
      ),
      orderBy: [asc(highlights.startPosition)],
      with: {
        chapter: {
          columns: {
            id: true,
            title: true,
            order: true
          }
        }
      }
    })

    // Format for export
    const exportData = {
      contentId,
      exportDate: new Date().toISOString(),
      highlights: exportHighlights.map((highlight: any) => ({
        text: highlight.text,
        note: highlight.note,
        color: highlight.color,
        chapter: highlight.chapter,
        position: {
          start: highlight.startPosition,
          end: highlight.endPosition
        },
        createdAt: highlight.createdAt
      }))
    }

    return c.json({
      success: true,
      data: exportData
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to export highlights'
    }, 500)
  }
})

export const highlightRoutes = app
