import { Hono } from 'hono'
import { z } from 'zod'
import { eq, and, count } from 'drizzle-orm';
import { content, progress, highlights, bookmarks } from '../db/schema';
import { AuthService } from '../services/auth-service'
import type { Env } from '@/types/env'
import { updateProfileSchema } from '../lib/validators'
import { UserNotFoundError, ValidationError, ForbiddenError } from '../lib/errors'

const app = new Hono()

// Get user profile by ID
app.get('/:userId', async (c) => {
  try {
    const db = c.get('db')
    const authService = new AuthService(db, c.env as Env)
    
    const userId = c.req.param('userId')
    const profile = await authService.getUserProfile(userId)

    if (!profile) {
      return c.json({
        success: false,
        message: 'User not found'
      }, 404)
    }

    return c.json({
      success: true,
      data: profile
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get user profile'
    }, 500)
  }
})

// Get current user profile
app.get('/me', async (c) => {
  try {
    const db = c.get('db')
    const authService = new AuthService(db, c.env as Env)
    
    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    if (!userId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    const profile = await authService.getUserProfile(userId)

    if (!profile) {
      return c.json({
        success: false,
        message: 'User not found'
      }, 404)
    }

    return c.json({
      success: true,
      data: profile
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get user profile'
    }, 500)
  }
})

// Update user profile
app.put('/me', async (c) => {
  try {
    const db = c.get('db')
    const authService = new AuthService(db, c.env as Env)

    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    if (!userId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    const data = await c.req.json()
    const validatedData = updateProfileSchema.parse(data)
    
    const profile = await authService.updateProfile(userId, validatedData)

    return c.json({
      success: true,
      message: 'Profile updated successfully',
      data: profile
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
      message: error.message || 'Failed to update profile'
    }, 500)
  }
})

// Change password
app.post('/change-password', async (c) => {
  try {
    const db = c.get('db')
    const authService = new AuthService(db, c.env as Env)

    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    if (!userId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    const data = await c.req.json()
    const { currentPassword, newPassword } = data

    await authService.changePassword(userId, {
      currentPassword,
      newPassword
    })

    return c.json({
      success: true,
      message: 'Password changed successfully'
    })
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return c.json({
        success: false,
        message: 'Validation error',
        errors: error.errors
      }, 400)
    }
    if (error.name === 'InvalidCredentialsError') {
      return c.json({
        success: false,
        message: 'Current password is incorrect'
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
      message: error.message || 'Failed to change password'
    }, 500)
  }
})

// Verify email
app.post('/verify-email', async (c) => {
  try {
    const db = c.get('db')
    const authService = new AuthService(db, c.env as Env)

    const data = await c.req.json()
    const { token } = data

    await authService.verifyEmail(token)

    return c.json({
      success: true,
      message: 'Email verified successfully'
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Email verification failed'
    }, 400)
  }
})

// Get user statistics
app.get('/:userId/stats', async (c) => {
  try {
    const db = c.get('db')
    
    const userId = c.req.param('userId')
    
    // Get user's content count
    const contentCount = await db.select({ count: count() })
      .from(content)
      .where(eq(content.createdBy, userId))
    
    // Get user's reading progress stats
    const progressStats = await db.select({
      totalProgress: count(),
      completedContent: count(progress.completed)
    })
      .from(progress)
      .where(and(
        eq(progress.userId, userId),
        eq(progress.completed, true)
      ))

    // Get user's highlights count
    const highlightsCount = await db.select({ count: count() })
      .from(highlights)
      .where(eq(highlights.userId, userId))

    // Get user's bookmarks count
    const bookmarksCount = await db.select({ count: count() })
      .from(bookmarks)
      .where(eq(bookmarks.userId, userId))

    return c.json({
      success: true,
      data: {
        contentCount: contentCount[0]?.count || 0,
        completedContent: progressStats[0]?.completedContent || 0,
        highlightsCount: highlightsCount[0]?.count || 0,
        bookmarksCount: bookmarksCount[0]?.count || 0,
        totalReadingTime: 0 // Would need to calculate from progress data
      }
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get user statistics'
    }, 500)
  }
})

export const userRoutes = app
