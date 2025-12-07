import { Hono } from 'hono'
import { z } from 'zod'
import { sum, count, eq, and, desc, gte } from 'drizzle-orm';
import { progress, highlights } from '../db/schema';
import { ContentService } from '../services/content-service'
import { 
  progressUpdateSchema 
} from '../lib/validators'
import { 
  ValidationError, 
  NotFoundError,
  ForbiddenError 
} from '../lib/errors'

const app = new Hono()

// Create new progress record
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
    const validatedData = progressUpdateSchema.parse(data)
    
    const progress = await contentService.createProgress(userId, validatedData)

    return c.json({
      success: true,
      message: 'Progress created successfully',
      data: progress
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
      message: error.message || 'Failed to create progress'
    }, 500)
  }
})

// Update progress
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
    const validatedData = progressUpdateSchema.parse(data)
    
    const progress = await contentService.updateProgress(contentId, userId, validatedData)

    return c.json({
      success: true,
      message: 'Progress updated successfully',
      data: progress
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

// Get progress by content ID
app.get('/:contentId', async (c) => {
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
    const progress = await contentService.getProgress(contentId, userId)

    if (!progress) {
      return c.json({
        success: false,
        message: 'No progress found for this content'
      }, 404)
    }

    return c.json({
      success: true,
      data: progress
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get progress'
    }, 500)
  }
})

// List user's progress
app.get('/user/:userId', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    const userId = c.req.param('userId')
    const progressList = await contentService.listProgress(userId)

    return c.json({
      success: true,
      data: progressList
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get progress'
    }, 500)
  }
})

// Get reading statistics
app.get('/user/:userId/stats', async (c) => {
  try {
    const db = c.get('db')
    
    const userId = c.req.param('userId')
    
    // Get total reading time
    const totalReadingTime = await db.select({ 
      total: sum(progress.timeSpent) 
    })
      .from(progress)
      .where(eq(progress.userId, userId))
    
    // Get completed content count
    const completedContent = await db.select({ 
      count: count() 
    })
      .from(progress)
      .where(and(
        eq(progress.userId, userId),
        eq(progress.completed, true)
      ))
    
    // Get current reading content
    const currentReading = await db.query.progress.findMany({
      where: and(
        eq(progress.userId, userId),
        eq(progress.completed, false)
      ),
      orderBy: [desc(progress.lastReadAt)],
      limit: 5,
      with: {
        content: {
          columns: {
            id: true,
            title: true,
            author: true,
            coverImage: true
          }
        }
      }
    })

    // Get reading streak (simplified calculation)
    const readingStreak = await db.select({ 
      days: count(progress.lastReadAt)
    })
      .from(progress)
      .where(and(
        eq(progress.userId, userId),
        gte(progress.lastReadAt, new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)) // Last 30 days
      ))

    return c.json({
      success: true,
      data: {
        totalReadingTime: totalReadingTime[0]?.total || 0,
        completedContent: completedContent[0]?.count || 0,
        currentReading: currentReading.map((p: any) => p.content).filter(Boolean),
        readingStreak: readingStreak[0]?.days || 0
      }
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get reading statistics'
    }, 500)
  }
})

// Get progress by chapter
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
    
    const chapterProgress = await db.query.progress.findFirst({
      where: and(
        eq(progress.chapterId, chapterId),
        eq(progress.userId, userId)
      )
    })

    return c.json({
      success: true,
      data: chapterProgress
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get chapter progress'
    }, 500)
  }
})

// Mark content as completed
app.post('/:contentId/complete', async (c) => {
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
    
    // Get existing progress or create new one
    let progress = await contentService.getProgress(contentId, userId)
    
    if (!progress) {
      progress = await contentService.createProgress(userId, {
        contentId,
        percentage: 100,
        isCompleted: true,
        timeSpent: 0,
        wordsRead: 0,
        completed: true,
        completedAt: new Date()
      })
    } else {
      progress = await contentService.updateProgress(contentId, userId, {
        ...progress,
        percentage: 100,
        isCompleted: true,
        completed: true,
        completedAt: new Date(),
        chapterId: progress.chapterId ?? undefined,
        position: progress.position ?? undefined
      })
    }

    return c.json({
      success: true,
      message: 'Content marked as completed',
      data: progress
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to mark as completed'
    }, 500)
  }
})

// Reset progress
app.delete('/:contentId/reset', async (c) => {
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
    
    // Update progress to reset values
    const resetProgress = await contentService.updateProgress(contentId, userId, {
      contentId,
      percentage: 0,
      position: undefined,
      timeSpent: 0,
      wordsRead: 0,
      isCompleted: false,
      completed: false,
      completedAt: undefined
    })

    return c.json({
      success: true,
      message: 'Progress reset successfully',
      data: resetProgress
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to reset progress'
    }, 500)
  }
})

// Get reading history timeline
app.get('/user/:userId/timeline', async (c) => {
  try {
    const db = c.get('db')
    
    const userId = c.req.param('userId')
    
    const progressRecords = await db.query.progress.findMany({
      where: eq(progress.userId, userId),
      orderBy: [desc(progress.lastReadAt)],
      limit: 100,
      with: {
        content: {
          columns: {
            id: true,
            title: true,
            author: true,
            coverImage: true
          }
        }
      }
    })

    // Group by date
    const timeline = progressRecords.reduce((acc, record) => {
      const date = new Date(record.lastReadAt).toDateString()
      if (!acc[date]) {
        acc[date] = []
      }
      acc[date].push({
        ...record,
        content: record.content
      })
      return acc
    }, {} as Record<string, any[]>)

    return c.json({
      success: true,
      data: timeline
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get reading timeline'
    }, 500)
  }
})

export const progressRoutes = app
