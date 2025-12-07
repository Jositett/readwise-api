import { Hono } from 'hono'
import { AuthService } from '../services/auth-service'
import { JWTService } from '../lib/jwt'
import { authMiddleware, optionalAuthMiddleware } from '../middleware/auth'
import { validateBody } from '../middleware/validation'
import { z } from 'zod'
import type { Env } from '@/types/env'

const app = new Hono()

// Register - Public endpoint
app.post('/register', optionalAuthMiddleware(), validateBody(z.object({
  username: z.string().min(3).max(50),
  email: z.string().email(),
  password: z.string().min(6),
  displayName: z.string().optional()
})), async (c) => {
  try {
    const db = c.get('db')
    const authService = new AuthService(db, c.env as Env)

    const data = await c.req.json()
    const result = await authService.register(data)

    return c.json({
      success: true,
      message: 'User registered successfully',
      data: result
    }, 201)
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return c.json({
        success: false,
        message: 'Validation error',
        errors: error.errors,
        code: 'VALIDATION_ERROR'
      }, 400)
    }
    return c.json({
      success: false,
      message: error.message || 'Registration failed',
      code: 'REGISTRATION_FAILED'
    }, 500)
  }
})

// Login - Public endpoint
app.post('/login', optionalAuthMiddleware(), async (c) => {
  try {
    const db = c.get('db')
    const authService = new AuthService(db, c.env as Env)

    const data = await c.req.json()
    const result = await authService.login(data)

    return c.json({
      success: true,
      message: 'Login successful',
      data: result
    })
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return c.json({
        success: false,
        message: 'Validation error',
        errors: error.errors,
        code: 'VALIDATION_ERROR'
      }, 400)
    }
    if (error.name === 'InvalidCredentialsError') {
      return c.json({
        success: false,
        message: 'Invalid credentials',
        code: 'INVALID_CREDENTIALS'
      }, 401)
    }
    return c.json({
      success: false,
      message: error.message || 'Login failed',
      code: 'LOGIN_FAILED'
    }, 500)
  }
})

// Refresh token - Public endpoint
app.post('/refresh', optionalAuthMiddleware(), async (c) => {
  try {
    const refreshToken = c.req.header('Authorization')?.split(' ')[1]

    if (!refreshToken) {
      return c.json({
        success: false,
        message: 'Refresh token required',
        code: 'REFRESH_TOKEN_REQUIRED'
      }, 400)
    }

    const jwtService = new JWTService(c.env as Env)
    const tokens = await jwtService.refreshTokens(refreshToken)

    return c.json({
      success: true,
      message: 'Token refreshed successfully',
      data: tokens
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: 'Invalid refresh token',
      code: 'INVALID_REFRESH_TOKEN'
    }, 401)
  }
})

// Forgot password - Public endpoint
app.post('/forgot-password', optionalAuthMiddleware(), async (c) => {
  try {
    const db = c.get('db')
    const authService = new AuthService(db, c.env as Env)

    const data = await c.req.json()
    await authService.forgotPassword(data)

    return c.json({
      success: true,
      message: 'Password reset email sent'
    })
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return c.json({
        success: false,
        message: 'Validation error',
        errors: error.errors,
        code: 'VALIDATION_ERROR'
      }, 400)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to send reset email',
      code: 'EMAIL_SEND_FAILED'
    }, 500)
  }
})

// Reset password - Public endpoint
app.post('/reset-password', optionalAuthMiddleware(), async (c) => {
  try {
    const db = c.get('db')
    const authService = new AuthService(db, c.env as Env)

    const data = await c.req.json()
    await authService.resetPassword(data)

    return c.json({
      success: true,
      message: 'Password reset successful'
    })
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return c.json({
        success: false,
        message: 'Validation error',
        errors: error.errors,
        code: 'VALIDATION_ERROR'
      }, 400)
    }
    if (error.name === 'InvalidCredentialsError') {
      return c.json({
        success: false,
        message: 'Invalid or expired reset token',
        code: 'INVALID_RESET_TOKEN'
      }, 400)
    }
    return c.json({
      success: false,
      message: error.message || 'Password reset failed',
      code: 'PASSWORD_RESET_FAILED'
    }, 500)
  }
})

// Change password - Requires authentication
app.post('/change-password', authMiddleware(), async (c) => {
  try {
    const db = c.get('db')
    const authService = new AuthService(db, c.env as Env)
    const user = c.get('user')

    const body = await c.req.json()
    const { currentPassword, newPassword } = body

    await authService.changePassword(user.id, {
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
        errors: error.errors,
        code: 'VALIDATION_ERROR'
      }, 400)
    }
    if (error.name === 'InvalidCredentialsError') {
      return c.json({
        success: false,
        message: 'Current password is incorrect',
        code: 'INVALID_CURRENT_PASSWORD'
      }, 400)
    }
    if (error.name === 'UserNotFoundError') {
      return c.json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      }, 404)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to change password',
      code: 'PASSWORD_CHANGE_FAILED'
    }, 500)
  }
})

// Update profile - Requires authentication
app.put('/profile', authMiddleware(), async (c) => {
  try {
    const db = c.get('db')
    const authService = new AuthService(db, c.env as Env)
    const user = c.get('user')

    const data = await c.req.json()
    const profile = await authService.updateProfile(user.id, data)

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
        errors: error.errors,
        code: 'VALIDATION_ERROR'
      }, 400)
    }
    if (error.name === 'UserNotFoundError') {
      return c.json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      }, 404)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to update profile',
      code: 'PROFILE_UPDATE_FAILED'
    }, 500)
  }
})

// Get profile - Requires authentication
app.get('/profile/:userId', authMiddleware(), async (c) => {
  try {
    const db = c.get('db')
    const authService = new AuthService(db, c.env as Env)
    const user = c.get('user')
    const requestedUserId = c.req.param('userId')

    // Users can only access their own profile unless they are admin
    if (user.id !== requestedUserId && user.role !== 'admin') {
      return c.json({
        success: false,
        message: 'Access denied',
        code: 'ACCESS_DENIED'
      }, 403)
    }

    const profile = await authService.getUserProfile(requestedUserId)

    if (!profile) {
      return c.json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      }, 404)
    }

    return c.json({
      success: true,
      data: profile
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get profile',
      code: 'PROFILE_FETCH_FAILED'
    }, 500)
  }
})

// Verify email - Public endpoint
app.post('/verify-email', optionalAuthMiddleware(), async (c) => {
  try {
    const db = c.get('db')
    const authService = new AuthService(db, c.env as Env)

    const data = await c.req.json()
    await authService.verifyEmail(data.token)

    return c.json({
      success: true,
      message: 'Email verified successfully'
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Email verification failed',
      code: 'EMAIL_VERIFICATION_FAILED'
    }, 400)
  }
})

export const authRoutes = app
