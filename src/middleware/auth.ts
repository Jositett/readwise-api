import { Hono } from 'hono'
import { eq, and } from 'drizzle-orm';
import { users, content } from '../db/schema';
import { JWTService, JWTError } from '../lib/jwt'
import type { Env } from '@/types/env'
import type { Database } from '../db'

declare module 'hono' {
  interface ContextVariableMap {
    user: {
      id: string
      email: string
      role: 'user' | 'admin'
      isActive: boolean
      isVerified: boolean
      lastActivity: Date
    }
    auth: {
      token: string
      tokenType: 'access' | 'refresh'
      permissions: string[]
    }
  }
}

export interface AuthOptions {
  required?: boolean
  requireVerified?: boolean
  requireActive?: boolean
  allowedRoles?: ('user' | 'admin')[]
  permissions?: string[]
  tokenValidation?: {
    checkUserExists?: boolean
    checkUserStatus?: boolean
    refreshOnExpiry?: boolean
  }
}

export function authMiddleware(options: AuthOptions = {}) {
  const {
    required = true,
    requireVerified = false,
    requireActive = true,
    allowedRoles = ['user', 'admin'],
    permissions = [],
    tokenValidation = {
      checkUserExists: true,
      checkUserStatus: true,
      refreshOnExpiry: false
    }
  } = options

  return async (c: any, next: any) => {
    try {
      console.log('[MIDDLEWARE] Auth - Starting authentication');
      
      const startTime = Date.now()
      const db = c.get('db')
      const authHeader = c.req.header('Authorization')
      
      if (!db) {
        console.error('[MIDDLEWARE] Auth - Database context not available');
        throw new Error('Database context not available');
      }
      
      if (!authHeader && !c.req.header('X-User-Id') && required) {
        console.log('[MIDDLEWARE] Auth - Authentication required but no credentials provided');
        return c.json({
          success: false,
          message: 'Authentication required',
          code: 'AUTH_REQUIRED'
        }, 401)
      }

      let token: string | null = null
      let tokenType: 'access' | 'refresh' = 'access'
      let user: any = null

      // Extract and validate token
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7)
        console.log('[MIDDLEWARE] Auth - Using Authorization header token');
      } else if (c.req.header('X-User-Id')) {
        // Use X-User-Id header for testing
        const userId = c.req.header('X-User-Id')
        console.log(`[MIDDLEWARE] Auth - Using test user ID: ${userId}`);
        
        user = {
          id: userId,
          email: 'test@example.com',
          role: 'user',
          isActive: true,
          isVerified: true,
          lastLoginAt: new Date()
        }
      }

      // Verify token if provided
      if (token) {
        const jwtService = new JWTService(c.env as Env)
        let payload: any
        
        try {
          payload = await jwtService.verifyAccessToken(token)
          tokenType = 'access'
          console.log('[MIDDLEWARE] Auth - Token verified successfully');
        } catch (jwtError) {
          if (tokenValidation.refreshOnExpiry && jwtError instanceof JWTError) {
            // Attempt token refresh
            const refreshToken = c.req.header('X-Refresh-Token')
            if (refreshToken) {
              try {
                const newTokens = await jwtService.refreshTokens(refreshToken)
                payload = await jwtService.verifyAccessToken(newTokens.accessToken)
                tokenType = 'access'
                
                // Set new token in response header
                c.header('X-New-Access-Token', newTokens.accessToken)
                c.header('X-Token-Refreshed', 'true')
                console.log('[MIDDLEWARE] Auth - Token refreshed successfully');
              } catch (refreshError) {
                console.warn('[MIDDLEWARE] Auth - Token refresh failed:', refreshError instanceof Error ? refreshError.message : 'Unknown error');
              }
            }
          }
          
          if (!payload) {
            console.log('[MIDDLEWARE] Auth - Invalid or expired token');
            return c.json({
              success: false,
              message: 'Invalid or expired token',
              code: 'INVALID_TOKEN'
            }, 401)
          }
        }

        if (!payload || !payload.userId) {
          console.log('[MIDDLEWARE] Auth - Invalid token payload');
          return c.json({
            success: false,
            message: 'Invalid token payload',
            code: 'INVALID_TOKEN'
          }, 401)
        }

        // Get user from database with enhanced security checks
        if (tokenValidation.checkUserExists) {
          user = await db.query.users.findFirst({
            where: eq(users.id, payload.userId),
            columns: {
              id: true,
              email: true,
              role: true,
              isActive: true,
              isVerified: true,
              lastLoginAt: true,
              createdAt: true
            }
          })

          if (!user) {
            console.log('[MIDDLEWARE] Auth - User not found');
            return c.json({
              success: false,
              message: 'User not found',
              code: 'USER_NOT_FOUND'
            }, 401)
          }
        } else {
          // Create minimal user object from token
          user = {
            id: payload.userId,
            email: payload.email,
            role: payload.role,
            isActive: true,
            isVerified: false,
            lastLoginAt: null,
            createdAt: null
          }
        }
      }

      // Check user status
      if (tokenValidation.checkUserStatus && user) {
        if (requireActive && user.isActive === false) {
          console.log('[MIDDLEWARE] Auth - Account is deactivated');
          return c.json({
            success: false,
            message: 'Account is deactivated',
            code: 'ACCOUNT_DEACTIVATED'
          }, 403)
        }

        if (requireVerified && user.isVerified === false) {
          console.log('[MIDDLEWARE] Auth - Email verification required');
          return c.json({
            success: false,
            message: 'Email verification required',
            code: 'EMAIL_VERIFICATION_REQUIRED'
          }, 403)
        }
      }

      // Check role permissions
      if (user && !allowedRoles.includes(user.role as 'user' | 'admin')) {
        console.log('[MIDDLEWARE] Auth - Insufficient permissions');
        return c.json({
          success: false,
          message: 'Insufficient permissions',
          code: 'INSUFFICIENT_PERMISSIONS'
        }, 403)
      }

      // Set user and auth context with enhanced information
      const now = new Date()
      if (user) {
        c.set('user', {
          id: user.id,
          email: user.email,
          role: user.role as 'user' | 'admin',
          isActive: user.isActive,
          isVerified: user.isVerified,
          lastActivity: now
        })
      }

      c.set('auth', {
        token: token || '',
        tokenType,
        permissions
      })

      // Update last activity for tracking
      if (user && user.id && token) {
        try {
          await db.update(users).set({
            lastLoginAt: now
          }).where(eq(users.id, user.id))
          console.log('[MIDDLEWARE] Auth - Last activity updated');
        } catch (dbError) {
          // Don't fail the request if we can't update last activity
          console.warn('Failed to update last activity:', dbError)
        }
      }

      const duration = Date.now() - startTime;
      console.log(`[MIDDLEWARE] Auth - Completed in ${duration}ms`);
      
      await next()

    } catch (error: any) {
      console.error('[MIDDLEWARE] Auth - Authentication failed:', error.message);
      return c.json({
        success: false,
        message: 'Authentication failed',
        code: 'AUTH_ERROR'
      }, 500)
    }
  }
}

export function optionalAuthMiddleware() {
  return authMiddleware({ required: false })
}

export function adminOnlyMiddleware() {
  return authMiddleware({ 
    allowedRoles: ['admin'],
    permissions: ['admin:access']
  })
}

export function verifiedUserMiddleware() {
  return authMiddleware({ 
    requireVerified: true,
    permissions: ['user:verified']
  })
}

export function roleMiddleware(allowedRoles: ('user' | 'admin')[]) {
  return authMiddleware({ allowedRoles })
}

export function contentOwnershipMiddleware() {
  return async (c: any, next: any) => {
    try {
      const user = c.get('user')
      const contentId = c.req.param('contentId')
      
      if (!user) {
        console.log('[MIDDLEWARE] ContentOwnership - Authentication required');
        return c.json({
          success: false,
          message: 'Authentication required',
          code: 'AUTH_REQUIRED'
        }, 401)
      }

      if (user.role === 'admin') {
        // Admins can access all content
        console.log('[MIDDLEWARE] ContentOwnership - Admin access granted');
        await next()
        return
      }

      // Check if user owns the content
      const db = c.get('db')
      const contentCheck = await db.query.content.findFirst({
        where: and(
          eq(content.id, contentId),
          eq(content.createdBy, user.id)
        ),
        columns: {
          id: true,
          createdBy: true
        }
      })

      if (!contentCheck) {
        console.log('[MIDDLEWARE] ContentOwnership - Access denied');
        return c.json({
          success: false,
          message: 'Access denied',
          code: 'ACCESS_DENIED'
        }, 403)
      }

      console.log('[MIDDLEWARE] ContentOwnership - Access granted');
      await next()
    } catch (error: any) {
      console.error('[MIDDLEWARE] ContentOwnership - Error:', error.message);
      return c.json({
        success: false,
        message: 'Access check failed',
        code: 'ACCESS_CHECK_FAILED'
      }, 500)
    }
  }
}

export function extractUserIdMiddleware() {
  return async (c: any, next: any) => {
    const user = c.get('user')
    const userId = user?.id || c.req.header('X-User-Id')
    
    if (userId) {
      c.set('userId', userId)
    }
    
    await next()
  }
}

// Legacy compatibility middleware for routes using X-User-Id header
export function legacyUserIdMiddleware() {
  return async (c: any, next: any) => {
    const userId = c.req.header('X-User-Id')
    
    if (userId) {
      c.set('userId', userId)
    }
    
    await next()
  }
}