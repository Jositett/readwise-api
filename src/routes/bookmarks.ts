import { Hono } from 'hono'
import { z } from 'zod'
import { eq, and, asc, desc, isNotNull, count } from 'drizzle-orm';
import { bookmarks, chapters, content } from '../db/schema';
import { ContentService } from '../services/content-service'
import { 
  bookmarkCreateSchema 
} from '../lib/validators'
import { 
  ValidationError, 
  NotFoundError,
  ForbiddenError 
} from '../lib/errors'

const app = new Hono()

// Create new bookmark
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
    const validatedData = bookmarkCreateSchema.parse(data)
    
    const bookmark = await contentService.createBookmark(userId, validatedData)

    return c.json({
      success: true,
      message: 'Bookmark created successfully',
      data: bookmark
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
      message: error.message || 'Failed to create bookmark'
    }, 500)
  }
})

// Get bookmark by ID
app.get('/:bookmarkId', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    const bookmarkId = c.req.param('bookmarkId')
    const bookmark = await contentService.getBookmarkById(bookmarkId)

    if (!bookmark) {
      return c.json({
        success: false,
        message: 'Bookmark not found'
      }, 404)
    }

    return c.json({
      success: true,
      data: bookmark
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get bookmark'
    }, 500)
  }
})

// Delete bookmark
app.delete('/:bookmarkId', async (c) => {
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

    const bookmarkId = c.req.param('bookmarkId')
    await contentService.deleteBookmark(bookmarkId, userId)

    return c.json({
      success: true,
      message: 'Bookmark deleted successfully'
    })
  } catch (error: any) {
    if (error.name === 'NotFoundError') {
      return c.json({
        success: false,
        message: 'Bookmark not found'
      }, 404)
    }
    if (error.name === 'ForbiddenError') {
      return c.json({
        success: false,
        message: 'You do not have permission to delete this bookmark'
      }, 403)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to delete bookmark'
    }, 500)
  }
})

// List bookmarks for content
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
    const bookmarks = await contentService.listBookmarks(contentId, userId)

    return c.json({
      success: true,
      data: bookmarks
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get bookmarks'
    }, 500)
  }
})

// List bookmarks for chapter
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

// Get bookmarks by color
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
    
    const colorBookmarks = await db.select().from(bookmarks).where(and(
      eq(bookmarks.color, color as any),
      eq(bookmarks.userId, userId)
    )).orderBy(desc(bookmarks.updatedAt))

    return c.json({
      success: true,
      data: colorBookmarks
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get bookmarks by color'
    }, 500)
  }
})

// Get bookmarks by content type
app.get('/content/:contentId/type/:type', async (c) => {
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
    const type = c.req.param('type') // 'chapter' or 'position'
    
    let whereClause
    
    if (type === 'chapter') {
      whereClause = and(
        eq(bookmarks.contentId, contentId),
        isNotNull(bookmarks.chapterId),
        eq(bookmarks.userId, userId)
      )
    } else {
      whereClause = and(
        eq(bookmarks.contentId, contentId),
        isNotNull(bookmarks.position),
        eq(bookmarks.userId, userId)
      )
    }
    
    const typeBookmarks = await db.select().from(bookmarks).where(whereClause).orderBy(asc(bookmarks.createdAt))

    return c.json({
      success: true,
      data: typeBookmarks
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get bookmarks by type'
    }, 500)
  }
})

// Bulk create bookmarks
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
    // Assuming a schema for bulk bookmark creation will be added or data structure is known
    // For now, casting to any, but ideally this would be validated with Zod
    const { bookmarks: bulkBookmarks } = data as { bookmarks: z.infer<typeof bookmarkCreateSchema>[] };
    
    if (!Array.isArray(bulkBookmarks) || bulkBookmarks.length === 0) {
      return c.json({
        success: false,
        message: 'Bookmarks array is required'
      }, 400)
    }

    const createdBookmarks = []
    
    for (const bookmarkData of bulkBookmarks) {
      const validatedData = bookmarkCreateSchema.parse(bookmarkData)
      const bookmark = await contentService.createBookmark(userId, validatedData)
      createdBookmarks.push(bookmark)
    }

    return c.json({
      success: true,
      message: `${createdBookmarks.length} bookmarks created successfully`,
      data: createdBookmarks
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
      message: error.message || 'Failed to create bookmarks'
    }, 500)
  }
})

// Export bookmarks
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
    
    const exportBookmarks = await db.select().from(bookmarks).where(and(
      eq(bookmarks.contentId, contentId),
      eq(bookmarks.userId, userId)
    )).orderBy(asc(bookmarks.position))

    // Format for export
    const exportData = {
      contentId,
      exportDate: new Date().toISOString(),
      bookmarks: exportBookmarks.map((bookmark: any) => ({
        title: bookmark.title,
        note: bookmark.note,
        color: bookmark.color,
        chapter: bookmark.chapter,
        position: bookmark.position,
        createdAt: bookmark.createdAt
      }))
    }

    return c.json({
      success: true,
      data: exportData
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to export bookmarks'
    }, 500)
  }
})

// Get bookmark statistics
app.get('/user/:userId/stats', async (c) => {
  try {
    const db = c.get('db')
    
    const userId = c.req.param('userId')
    
    // Get total bookmarks count
    const totalBookmarks = await db.select({ 
      count: count() 
    })
      .from(bookmarks)
      .where(eq(bookmarks.userId, userId))
    
    // Get bookmarks by color
    const bookmarksByColor = await db.select({ 
      color: bookmarks.color,
      count: count()
    })
      .from(bookmarks)
      .where(eq(bookmarks.userId, userId))
      .groupBy(bookmarks.color)
    
    // Get bookmarks by content
    const bookmarksByContent = await db.select({ 
      contentId: bookmarks.contentId,
      count: count()
    })
      .from(bookmarks)
      .where(eq(bookmarks.userId, userId))
      .groupBy(bookmarks.contentId)
      .orderBy(desc(count()))
      .limit(10)

    return c.json({
      success: true,
      data: {
        totalBookmarks: totalBookmarks[0]?.count || 0,
        bookmarksByColor,
        bookmarksByContent
      }
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get bookmark statistics'
    }, 500)
  }
})

export const bookmarkRoutes = app
