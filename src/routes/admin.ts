import { Hono } from 'hono'
import { z } from 'zod'
import { count, desc, eq } from 'drizzle-orm';
import { users, content, contentRatings, auditLog } from '../db/schema';
import { AuthService } from '../services/auth-service'
import type { Env } from '@/types/env'
import { ContentService } from '../services/content-service'
import { adminUserUpdateSchema, adminContentUpdateSchema } from '../lib/validators'
import { ValidationError, UserNotFoundError, ContentNotFoundError, ForbiddenError } from '../lib/errors'

const app = new Hono()

// Get system statistics
app.get('/stats', async (c) => {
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

    // Check if user is admin (for now, skip this check)
    
    const stats = {
      users: {
        total: 0,
        active: 0,
        verified: 0,
        premium: 0
      },
      content: {
        total: 0,
        published: 0,
        drafts: 0,
        public: 0
      },
      files: {
        total: 0,
        totalSize: 0
      },
      activity: {
        today: 0,
        thisMonth: 0
      }
    }

    // Get user statistics
    const userStats = await db.select({ 
      total: count(),
      active: count(users.isActive),
      verified: count(users.isVerified),
      premium: count(users.tier)
    }).from(users)

    if (userStats[0]) {
      stats.users.total = userStats[0].total || 0
      stats.users.active = userStats[0].active || 0
      stats.users.verified = userStats[0].verified || 0
      stats.users.premium = userStats[0].premium || 0
    }

    // Get content statistics
    const contentStats = await db.select({ 
      total: count(),
      published: count(content.status),
      drafts: count(content.status),
      public: count(content.isPublic)
    }).from(content)

    if (contentStats[0]) {
      stats.content.total = contentStats[0].total || 0
      stats.content.published = contentStats[0].published || 0
      stats.content.drafts = contentStats[0].drafts || 0
      stats.content.public = contentStats[0].public || 0
    }

    return c.json({
      success: true,
      data: stats
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get statistics'
    }, 500)
  }
})

// Get all users
app.get('/users', async (c) => {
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

    const query = c.req.query()
    const limit = query.limit ? parseInt(query.limit) : 50
    const offset = query.offset ? parseInt(query.offset) : 0

    const usersList = await db.query.users.findMany({
      orderBy: [desc(users.createdAt)],
      limit,
      offset
    })

    return c.json({
      success: true,
      data: usersList,
      pagination: {
        total: usersList.length,
        limit,
        offset
      }
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get users'
    }, 500)
  }
})

// Get user by ID
app.get('/users/:userId', async (c) => {
  try {
    const db = c.get('db')
    const authService = new AuthService(db, c.env as Env)
    
    const userId = c.req.param('userId')
    const user = await authService.getUserProfile(userId)

    if (!user) {
      return c.json({
        success: false,
        message: 'User not found'
      }, 404)
    }

    return c.json({
      success: true,
      data: user
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get user'
    }, 500)
  }
})

// Update user
app.put('/users/:userId', async (c) => {
  try {
    const db = c.get('db')
    const authService = new AuthService(db, c.env as Env)
    
    const targetUserId = c.req.param('userId')
    const data = await c.req.json()
    const validatedData = adminUserUpdateSchema.parse(data)
    
    // For now, get admin userId from header - in production this would come from auth middleware
    const adminUserId = c.req.header('X-User-Id')
    
    if (!adminUserId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    // Update user directly in database
    const [updatedUser] = await db.update(users)
      .set({
        role: validatedData.role,
        isActive: validatedData.isActive,
        isVerified: validatedData.isVerified,
        updatedAt: new Date()
      })
      .where(eq(users.id, targetUserId))
      .returning()

    if (!updatedUser) {
      throw new UserNotFoundError('User not found')
    }

    return c.json({
      success: true,
      message: 'User updated successfully',
      data: updatedUser
    })
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return c.json({
        success: false,
        message: 'Validation error',
        errors: error.errors
      }, 400)
    }
    if (error.name === 'UserNotFoundError') {
      return c.json({
        success: false,
        message: 'User not found'
      }, 404)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to update user'
    }, 500)
  }
})

// Delete user
app.delete('/users/:userId', async (c) => {
  try {
    const db = c.get('db')
    
    const targetUserId = c.req.param('userId')
    
    // For now, get admin userId from header - in production this would come from auth middleware
    const adminUserId = c.req.header('X-User-Id')
    
    if (!adminUserId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    // Soft delete user (mark as inactive)
    const [updatedUser] = await db.update(users)
      .set({
        isActive: false,
        updatedAt: new Date()
      })
      .where(eq(users.id, targetUserId))
      .returning()

    if (!updatedUser) {
      throw new UserNotFoundError('User not found')
    }

    return c.json({
      success: true,
      message: 'User deactivated successfully',
      data: updatedUser
    })
  } catch (error: any) {
    if (error.name === 'UserNotFoundError') {
      return c.json({
        success: false,
        message: 'User not found'
      }, 404)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to delete user'
    }, 500)
  }
})

// Get all content
app.get('/content', async (c) => {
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

    const query = c.req.query()
    const limit = query.limit ? parseInt(query.limit) : 50
    const offset = query.offset ? parseInt(query.offset) : 0

    const result = await contentService.listContent(userId, {}, {
      limit,
      offset,
      sortBy: 'createdAt',
      sortOrder: 'desc'
    })

    return c.json({
      success: true,
      data: result.items,
      pagination: {
        total: result.total,
        limit,
        offset
      }
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get content'
    }, 500)
  }
})

// Get content by ID
app.get('/content/:contentId', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    const contentId = c.req.param('contentId')
    const content = await contentService.getContentById(contentId)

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
    return c.json({
      success: false,
      message: error.message || 'Failed to get content'
    }, 500)
  }
})

// Update content
app.put('/content/:contentId', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    const contentId = c.req.param('contentId')
    const data = await c.req.json()
    const validatedData = adminContentUpdateSchema.parse(data)
    
    // For now, get admin userId from header - in production this would come from auth middleware
    const adminUserId = c.req.header('X-User-Id')
    
    if (!adminUserId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    const content = await contentService.updateContent(contentId, adminUserId, validatedData)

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
    return c.json({
      success: false,
      message: error.message || 'Failed to update content'
    }, 500)
  }
})

// Delete content
app.delete('/content/:contentId', async (c) => {
  try {
    const db = c.get('db')
    const contentService = new ContentService(db)
    
    const contentId = c.req.param('contentId')
    
    // For now, get admin userId from header - in production this would come from auth middleware
    const adminUserId = c.req.header('X-User-Id')
    
    if (!adminUserId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    await contentService.deleteContent(contentId, adminUserId)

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
    return c.json({
      success: false,
      message: error.message || 'Failed to delete content'
    }, 500)
  }
})

// Get content reports
app.get('/content/:contentId/reports', async (c) => {
  try {
    const db = c.get('db')
    
    const contentId = c.req.param('contentId')
    
    // Get content ratings and reviews
    const ratings = await db.query.contentRatings.findMany({
      where: eq(contentRatings.contentId, contentId),
      orderBy: [desc(contentRatings.createdAt)],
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

    // Calculate average rating
    const avgRating = ratings.length > 0 
      ? ratings.reduce((sum: number, r: any) => sum + r.rating, 0) / ratings.length 
      : 0

    return c.json({
      success: true,
      data: {
        ratings,
        averageRating: Math.round(avgRating * 10) / 10,
        totalRatings: ratings.length
      }
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get content reports'
    }, 500)
  }
})

// Get system logs
app.get('/logs', async (c) => {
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

    const query = c.req.query()
    const limit = query.limit ? parseInt(query.limit) : 100
    const offset = query.offset ? parseInt(query.offset) : 0

    // Get audit logs
    const logs = await db.query.auditLog.findMany({
      orderBy: [desc(auditLog.createdAt)],
      limit,
      offset
    })

    return c.json({
      success: true,
      data: logs,
      pagination: {
        total: logs.length,
        limit,
        offset
      }
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get logs'
    }, 500)
  }
})

// Export data
app.post('/export', async (c) => {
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

    const data = await c.req.json()
    const { type, format } = data // type: 'users' | 'content' | 'all', format: 'json' | 'csv'

    let exportData = {}

    if (type === 'users' || type === 'all') {
      const usersData = await db.query.users.findMany()
      exportData = { ...exportData, users: usersData }
    }

    if (type === 'content' || type === 'all') {
      const contentData = await db.query.content.findMany()
      exportData = { ...exportData, content: contentData }
    }

    return c.json({
      success: true,
      message: 'Data exported successfully',
      data: exportData
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to export data'
    }, 500)
  }
})

export const adminRoutes = app
