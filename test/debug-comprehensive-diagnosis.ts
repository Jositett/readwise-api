import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Hono } from 'hono'
import { mockDb } from './setup'

describe('Comprehensive Diagnostic Test - Root Cause Analysis', () => {
  let app: Hono

  beforeEach(() => {
    app = new Hono()
    
    // Add mock database to context
    app.use('*', async (c, next) => {
      c.set('db', mockDb)
      await next()
    })
  })

  describe('1. Route Registration Issues', () => {
    it('should check if admin routes file exists and can be imported', async () => {
      try {
        const adminRoutesModule = await import('../src/routes/admin')
        expect(adminRoutesModule).toBeDefined()
        expect(adminRoutesModule.adminRoutes).toBeDefined()
        console.log('✓ Admin routes module exists and exports adminRoutes')
      } catch (error) {
        console.log('✗ Admin routes module import failed:', error.message)
        throw error
      }
    })

    it('should check if admin routes are properly registered', async () => {
      try {
        const { adminRoutes } = await import('../src/routes/admin')
        app.route('/api/admin', adminRoutes)
        
        // Test if routes are actually registered
        const response = await app.request('/api/admin/stats', { method: 'GET' })
        console.log('Admin stats route response status:', response.status)
        
        if (response.status === 404) {
          console.log('✗ Admin routes are not properly registered - returning 404')
        } else {
          console.log('✓ Admin routes are registered - not returning 404')
        }
      } catch (error) {
        console.log('✗ Failed to register admin routes:', error.message)
        throw error
      }
    })

    it('should check if auth routes exist and can be imported', async () => {
      try {
        const authRoutesModule = await import('../src/routes/auth')
        expect(authRoutesModule).toBeDefined()
        expect(authRoutesModule.authRoutes).toBeDefined()
        console.log('✓ Auth routes module exists and exports authRoutes')
      } catch (error) {
        console.log('✗ Auth routes module import failed:', error.message)
        throw error
      }
    })

    it('should check if user routes exist and can be imported', async () => {
      try {
        const userRoutesModule = await import('../src/routes/users')
        expect(userRoutesModule).toBeDefined()
        expect(userRoutesModule.userRoutes).toBeDefined()
        console.log('✓ User routes module exists and exports userRoutes')
      } catch (error) {
        console.log('✗ User routes module import failed:', error.message)
        throw error
      }
    })
  })

  describe('2. Mock Database Override Issues', () => {
    it('should verify mock database works before override', async () => {
      const result = await mockDb.select().from('users').all()
      expect(result).toBeDefined()
      expect(Array.isArray(result)).toBe(true)
      console.log('✓ Mock database works before override, returned', result.length, 'users')
    })

    it('should show what happens when mock is overridden', async () => {
      // Save original mock
      const originalSelect = mockDb.select
      
      // Override like the tests do
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockRejectedValue(new Error('Database error'))
        })
      })

      try {
        const result = await mockDb.select().from('users').all()
        console.log('✗ Mock override did not work as expected, got result:', result)
      } catch (error) {
        console.log('✓ Mock override works, threw error:', error.message)
      } finally {
        // Restore original mock
        mockDb.select = originalSelect
      }
    })

    it('should check if mockDb.select().from().where().orderBy() chain works', async () => {
      try {
        const result = await mockDb.select()
          .from('users')
          .where({ id: 'user-123' })
          .orderBy({ createdAt: 'desc' })
          .limit(10)
          .offset(0)
          .all()
        
        expect(result).toBeDefined()
        expect(Array.isArray(result)).toBe(true)
        console.log('✓ Complex query chain works, returned', result.length, 'results')
      } catch (error) {
        console.log('✗ Complex query chain failed:', error.message)
        throw error
      }
    })
  })

  describe('3. Service Mock Issues', () => {
    it('should check if AuthService can be imported', async () => {
      try {
        const AuthServiceModule = await import('../src/services/auth-service')
        expect(AuthServiceModule.AuthService).toBeDefined()
        console.log('✓ AuthService can be imported')
      } catch (error) {
        console.log('✗ AuthService import failed:', error.message)
        throw error
      }
    })

    it('should check if ContentService can be imported', async () => {
      try {
        const ContentServiceModule = await import('../src/services/content-service')
        expect(ContentServiceModule.ContentService).toBeDefined()
        console.log('✓ ContentService can be imported')
      } catch (error) {
        console.log('✗ ContentService import failed:', error.message)
        throw error
      }
    })

    it('should check if services are properly mocked in setup', async () => {
      try {
        const { mockAuthService, mockContentService } = await import('./setup')
        expect(mockAuthService).toBeDefined()
        expect(mockContentService).toBeDefined()
        expect(typeof mockAuthService.register).toBe('function')
        expect(typeof mockContentService.createContent).toBe('function')
        console.log('✓ Services are properly mocked in setup')
      } catch (error) {
        console.log('✗ Service mocking failed:', error.message)
        throw error
      }
    })
  })

  describe('4. Date Serialization Issues', () => {
    it('should check date format in mock data', async () => {
      const result = await mockDb.select().from('users').all()
      if (result.length > 0) {
        const user = result[0]
        const createdAt = user.createdAt
        console.log('Date format in mock data:', typeof createdAt, createdAt)
        
        if (typeof createdAt === 'string') {
          console.log('✓ Date is string format (expected for JSON serialization)')
        } else if (createdAt instanceof Date) {
          console.log('✗ Date is Date object (may cause serialization issues)')
        } else {
          console.log('? Date is unexpected format:', typeof createdAt)
        }
      }
    })

    it('should check if date comparison works in tests', async () => {
      const mockDate = new Date('2024-01-01')
      const result = await mockDb.select().from('users').where({ createdAt: mockDate }).all()
      console.log('Date comparison result:', result.length, 'users found')
      
      if (result.length > 0) {
        console.log('✓ Date comparison works')
      } else {
        console.log('✗ Date comparison failed - may be due to string vs Date object mismatch')
      }
    })
  })

  describe('5. Middleware Issues', () => {
    it('should check if middleware files exist', async () => {
      try {
        const dbMiddlewareModule = await import('../src/middleware/db')
        const authMiddlewareModule = await import('../src/middleware/auth')
        const corsMiddlewareModule = await import('../src/middleware/cors')
        const rateLimitMiddlewareModule = await import('../src/middleware/rate-limit')
        
        expect(dbMiddlewareModule).toBeDefined()
        expect(authMiddlewareModule).toBeDefined()
        expect(corsMiddlewareModule).toBeDefined()
        expect(rateLimitMiddlewareModule).toBeDefined()
        
        console.log('✓ All middleware files exist')
      } catch (error) {
        console.log('✗ Middleware import failed:', error.message)
        throw error
      }
    })

    it('should check if middleware functions are properly exported', async () => {
      try {
        const { dbMiddleware } = await import('../src/middleware/db')
        const { authMiddleware } = await import('../src/middleware/auth')
        const { corsMiddleware } = await import('../src/middleware/cors')
        const { rateLimitMiddleware } = await import('../src/middleware/rate-limit')
        
        expect(typeof dbMiddleware).toBe('function')
        expect(typeof authMiddleware).toBe('function')
        expect(typeof corsMiddleware).toBe('function')
        expect(typeof rateLimitMiddleware).toBe('function')
        
        console.log('✓ All middleware functions are properly exported')
      } catch (error) {
        console.log('✗ Middleware function export failed:', error.message)
        throw error
      }
    })
  })

  describe('6. Schema and Database Structure', () => {
    it('should check if schema file exists and can be imported', async () => {
      try {
        const schemaModule = await import('../src/db/schema')
        expect(schemaModule).toBeDefined()
        expect(schemaModule.users).toBeDefined()
        expect(schemaModule.content).toBeDefined()
        console.log('✓ Schema file exists and exports tables')
      } catch (error) {
        console.log('✗ Schema import failed:', error.message)
        throw error
      }
    })

    it('should check if mock data matches schema structure', async () => {
      const users = await mockDb.select().from('users').all()
      const content = await mockDb.select().from('content').all()
      
      if (users.length > 0) {
        const user = users[0]
        const requiredFields = ['id', 'username', 'email', 'createdAt', 'updatedAt']
        const hasAllFields = requiredFields.every(field => user[field] !== undefined)
        
        if (hasAllFields) {
          console.log('✓ Mock user data matches expected structure')
        } else {
          console.log('✗ Mock user data missing fields:', requiredFields.filter(field => user[field] === undefined))
        }
      }

      if (content.length > 0) {
        const item = content[0]
        const requiredFields = ['id', 'title', 'description', 'author', 'createdAt', 'updatedAt']
        const hasAllFields = requiredFields.every(field => item[field] !== undefined)
        
        if (hasAllFields) {
          console.log('✓ Mock content data matches expected structure')
        } else {
          console.log('✗ Mock content data missing fields:', requiredFields.filter(field => item[field] === undefined))
        }
      }
    })
  })

  describe('7. Test File Structure', () => {
    it('should check if test files are properly structured', async () => {
      try {
        // Check if setup.ts exports what we expect
        const setupModule = await import('./setup')
        expect(setupModule.mockDb).toBeDefined()
        expect(setupModule.mockAuthService).toBeDefined()
        expect(setupModule.mockContentService).toBeDefined()
        expect(setupModule.createMockUser).toBeDefined()
        expect(setupModule.createMockContent).toBeDefined()
        
        console.log('✓ Setup file exports all expected mocks and utilities')
      } catch (error) {
        console.log('✗ Setup file structure issue:', error.message)
        throw error
      }
    })
  })
})