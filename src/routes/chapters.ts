import { Hono } from 'hono'
import { z } from 'zod'
import { eq, and, asc } from 'drizzle-orm';
import { chapters, highlights, bookmarks, progress } from '../db/schema';
import { ContentService } from '../services/content-service'
import { 
  chapterCreateSchema, 
  chapterUpdateSchema 
} from '../lib/validators'
import { 
  ContentNotFoundError, 
  ValidationError, 
  NotFoundError,
  ForbiddenError 
} from '../lib/errors'

const app = new Hono()

// Create new chapter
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
    const validatedData = chapterCreateSchema.parse(data)
    
    const chapter = await contentService.createChapter(validatedData.contentId, validatedData)

    return c.json({
      success: true,
      message: 'Chapter created successfully',
      data: chapter
    }, 201)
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
    return c.json({
      success: false,
      message: error.message || 'Failed to create chapter'
    }, 500)
  }
})

// Get chapter by ID
app.get('/:chapterId', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    const chapterId = c.req.param('chapterId')
    const chapter = await contentService.getChapterById(chapterId)

    if (!chapter) {
      return c.json({
        success: false,
        message: 'Chapter not found'
      }, 404)
    }

    return c.json({
      success: true,
      data: chapter
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get chapter'
    }, 500)
  }
})

// Update chapter
app.put('/:chapterId', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    const chapterId = c.req.param('chapterId')
    const data = await c.req.json()
    const validatedData = chapterUpdateSchema.parse(data)
    
    const chapter = await contentService.updateChapter(chapterId, validatedData)

    return c.json({
      success: true,
      message: 'Chapter updated successfully',
      data: chapter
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
        message: 'Chapter not found'
      }, 404)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to update chapter'
    }, 500)
  }
})

// Delete chapter
app.delete('/:chapterId', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    const chapterId = c.req.param('chapterId')
    await contentService.deleteChapter(chapterId)

    return c.json({
      success: true,
      message: 'Chapter deleted successfully'
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to delete chapter'
    }, 500)
  }
})

// List chapters for content
app.get('/content/:contentId', async (c) => {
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

// Get chapter content with text
app.get('/:chapterId/content', async (c) => {
  try {
    const db = c.get('db')
    
    const chapterId = c.req.param('chapterId')
    
    // Get chapter with content
    const chapter = await db.select().from(chapters).where(eq(chapters.id, chapterId))

    if (!chapter) {
      return c.json({
        success: false,
        message: 'Chapter not found'
      }, 404)
    }

    // For now, return chapter with content text
    // In production, this would extract text from the processed content
    return c.json({
      success: true,
      data: {
        ...chapter[0],
        text: chapter[0]?.content || '' // Would be extracted from processed file
      }
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get chapter content'
    }, 500)
  }
})

// Get chapter highlights
app.get('/:chapterId/highlights', async (c) => {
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
    
    const chapterHighlights = await db.select().from(highlights).where(and(
      eq(highlights.chapterId, chapterId),
      eq(highlights.userId, userId)
    )).orderBy(asc(highlights.startPosition))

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

// Get chapter bookmarks
app.get('/:chapterId/bookmarks', async (c) => {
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
    
    const chapterBookmarks = await db.select().from(bookmarks).where(and(
      eq(bookmarks.chapterId, chapterId),
      eq(bookmarks.userId, userId)
    )).orderBy(asc(bookmarks.position))

    return c.json({
      success: true,
      data: chapterBookmarks
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get chapter bookmarks'
    }, 500)
  }
})

// Get chapter reading progress
app.get('/:chapterId/progress', async (c) => {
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
    
    const chapterProgressData = await db.select().from(progress).where(and(
      eq(progress.chapterId, chapterId),
      eq(progress.userId, userId)
    ))

    return c.json({
      success: true,
      data: chapterProgressData
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get chapter progress'
    }, 500)
  }
})

// Update chapter reading progress
app.post('/:chapterId/progress', async (c) => {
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

    const chapterId = c.req.param('chapterId')
    const data = await c.req.json()
    
    // Get contentId from chapter
    const chapterInfo = await db.select().from(chapters).where(eq(chapters.id, chapterId))

    if (!chapterInfo) {
      return c.json({
        success: false,
        message: 'Chapter not found'
      }, 404)
    }

    const newProgressData = {
      ...data,
      contentId: chapterInfo[0]?.contentId,
      chapterId
    }
    
    const updatedProgress = await contentService.updateProgress(chapterInfo[0]?.contentId || '', userId, newProgressData)

    return c.json({
      success: true,
      message: 'Progress updated successfully',
      data: updatedProgress
    })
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
      message: error.message || 'Failed to update progress'
    }, 500)
  }
})

export const chapterRoutes = app
