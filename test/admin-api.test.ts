import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Hono } from 'hono'
import { AuthService } from '../src/services/auth-service'
import { ContentService } from '../src/services/content-service'
import { createMockUser, createMockContent, mockDb } from './setup'

describe('Admin API', () => {
  let app: Hono
  let mockAuthService: AuthService
  let mockContentService: ContentService

  beforeEach(() => {
    app = new Hono()
    
    // Mock services
    mockAuthService = {
      getUserProfile: vi.fn(),
      updateProfile: vi.fn(),
    } as any

    mockContentService = {
      getContentById: vi.fn(),
      updateContent: vi.fn(),
      deleteContent: vi.fn(),
      listContent: vi.fn(),
    } as any

    // Mock context
    app.use('*', async (c, next) => {
      c.set('db', mockDb)
      await next()
    })

    // Import routes after mocking
    const { adminRoutes } = require('../src/routes/admin')
    app.route('/api/admin', adminRoutes)
  })

  describe('GET /api/admin/stats', () => {
    it('should get system statistics successfully', async () => {
      const mockStats = {
        users: {
          total: 100,
          active: 80,
          verified: 70,
          premium: 20
        },
        content: {
          total: 500,
          published: 400,
          drafts: 100,
          public: 300
        },
        files: {
          total: 1000,
          totalSize: 500000000
        },
        activity: {
          today: 50,
          thisMonth: 1000
        }
      }

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue([mockStats.users])
        })
      })

      // Mock multiple select calls for different stats
      mockDb.select.mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue([mockStats.users])
        })
      }).mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue([mockStats.content])
        })
      })

      const response = await app.request('/api/admin/stats', {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockStats)
    })

    it('should return 401 when no user ID provided', async () => {
      const response = await app.request('/api/admin/stats', {
        method: 'GET'
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should handle server errors', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockRejectedValue(new Error('Database error'))
        })
      })

      const response = await app.request('/api/admin/stats', {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get statistics')
    })
  })

  describe('GET /api/admin/users', () => {
    it('should get all users successfully', async () => {
      const mockUsers = [
        { id: 'user-1', username: 'user1', email: 'user1@example.com', role: 'user' },
        { id: 'user-2', username: 'user2', email: 'user2@example.com', role: 'admin' }
      ]

      mockDb.query.users.findMany = vi.fn().mockResolvedValue(mockUsers)

      const response = await app.request('/api/admin/users?limit=10&offset=0', {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockUsers)
      expect(data.pagination).toEqual({
        total: mockUsers.length,
        limit: 10,
        offset: 0
      })
    })

    it('should return 401 when no user ID provided', async () => {
      const response = await app.request('/api/admin/users', {
        method: 'GET'
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should handle server errors', async () => {
      mockDb.query.users.findMany = vi.fn().mockRejectedValue(new Error('Database error'))

      const response = await app.request('/api/admin/users', {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get users')
    })
  })

  describe('GET /api/admin/users/:userId', () => {
    it('should get user by ID successfully', async () => {
      const userId = 'user-123'
      const mockUser = createMockUser()

      mockAuthService.getUserProfile.mockResolvedValue(mockUser)

      const response = await app.request(`/api/admin/users/${userId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockUser)
      expect(mockAuthService.getUserProfile).toHaveBeenCalledWith(userId)
    })

    it('should return 404 for non-existent user', async () => {
      const userId = 'non-existent-user'

      mockAuthService.getUserProfile.mockResolvedValue(null)

      const response = await app.request(`/api/admin/users/${userId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('User not found')
    })
  })

  describe('PUT /api/admin/users/:userId', () => {
    it('should update user successfully', async () => {
      const targetUserId = 'user-123'
      const updateData = {
        role: 'admin',
        isActive: false,
        isVerified: true
      }

      const mockUpdatedUser = {
        id: targetUserId,
        ...createMockUser(),
        ...updateData
      }

      mockDb.update = vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue([mockUpdatedUser])
        })
      })

      const response = await app.request(`/api/admin/users/${targetUserId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'admin-123'
        },
        body: JSON.stringify(updateData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('User updated successfully')
      expect(data.data).toEqual(mockUpdatedUser)
    })

    it('should return 401 when no admin user ID provided', async () => {
      const targetUserId = 'user-123'
      const updateData = { role: 'admin' }

      const response = await app.request(`/api/admin/users/${targetUserId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return 404 for non-existent user', async () => {
      const targetUserId = 'non-existent-user'
      const updateData = { role: 'admin' }

      mockDb.update = vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue([])
        })
      })

      const response = await app.request(`/api/admin/users/${targetUserId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'admin-123'
        },
        body: JSON.stringify(updateData)
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('User not found')
    })

    it('should return validation error for invalid input', async () => {
      const targetUserId = 'user-123'
      const invalidData = {
        role: 'invalid-role',
        isActive: 'not-a-boolean'
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = ['Invalid role', 'isActive must be a boolean']

      const response = await app.request(`/api/admin/users/${targetUserId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'admin-123'
        },
        body: JSON.stringify(invalidData)
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Validation error')
      expect(data.errors).toEqual(['Invalid role', 'isActive must be a boolean'])
    })
  })

  describe('DELETE /api/admin/users/:userId', () => {
    it('should deactivate user successfully', async () => {
      const targetUserId = 'user-123'
      const mockUpdatedUser = {
        id: targetUserId,
        ...createMockUser(),
        isActive: false
      }

      mockDb.update = vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue([mockUpdatedUser])
        })
      })

      const response = await app.request(`/api/admin/users/${targetUserId}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('User deactivated successfully')
      expect(data.data).toEqual(mockUpdatedUser)
    })

    it('should return 401 when no admin user ID provided', async () => {
      const targetUserId = 'user-123'

      const response = await app.request(`/api/admin/users/${targetUserId}`, {
        method: 'DELETE'
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return 404 for non-existent user', async () => {
      const targetUserId = 'non-existent-user'

      mockDb.update = vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue([])
        })
      })

      const response = await app.request(`/api/admin/users/${targetUserId}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('User not found')
    })
  })

  describe('GET /api/admin/content', () => {
    it('should get all content successfully', async () => {
      const mockContentList = [createMockContent(), createMockContent()]
      const mockResult = {
        items: mockContentList,
        total: 2
      }

      mockContentService.listContent.mockResolvedValue(mockResult)

      const response = await app.request('/api/admin/content?limit=10&offset=0', {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockContentList)
      expect(data.pagination).toEqual({
        total: 2,
        limit: 10,
        offset: 0
      })
      expect(mockContentService.listContent).toHaveBeenCalledWith('admin-123', {}, {
        limit: 10,
        offset: 0,
        sortBy: 'createdAt',
        sortOrder: 'desc'
      })
    })

    it('should return 401 when no admin user ID provided', async () => {
      const response = await app.request('/api/admin/content', {
        method: 'GET'
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should handle server errors', async () => {
      mockContentService.listContent.mockRejectedValue(new Error('Database error'))

      const response = await app.request('/api/admin/content', {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get content')
    })
  })

  describe('GET /api/admin/content/:contentId', () => {
    it('should get content by ID successfully', async () => {
      const contentId = 'content-123'
      const mockContent = createMockContent()

      mockContentService.getContentById.mockResolvedValue(mockContent)

      const response = await app.request(`/api/admin/content/${contentId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockContent)
      expect(mockContentService.getContentById).toHaveBeenCalledWith(contentId)
    })

    it('should return 404 for non-existent content', async () => {
      const contentId = 'non-existent-content'

      mockContentService.getContentById.mockResolvedValue(null)

      const response = await app.request(`/api/admin/content/${contentId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Content not found')
    })
  })

  describe('PUT /api/admin/content/:contentId', () => {
    it('should update content successfully', async () => {
      const contentId = 'content-123'
      const updateData = {
        isPublic: false,
        isPremium: true,
        price: 9.99
      }

      const mockContent = createMockContent()

      mockContentService.updateContent.mockResolvedValue(mockContent)

      const response = await app.request(`/api/admin/content/${contentId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'admin-123'
        },
        body: JSON.stringify(updateData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Content updated successfully')
      expect(data.data).toEqual(mockContent)
      expect(mockContentService.updateContent).toHaveBeenCalledWith(contentId, 'admin-123', updateData)
    })

    it('should return 401 when no admin user ID provided', async () => {
      const contentId = 'content-123'
      const updateData = { isPublic: false }

      const response = await app.request(`/api/admin/content/${contentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return 404 for non-existent content', async () => {
      const contentId = 'non-existent-content'
      const updateData = { isPublic: false }

      const notFoundError = new Error('Content not found')
      notFoundError.name = 'ContentNotFoundError'

      mockContentService.updateContent.mockRejectedValue(notFoundError)

      const response = await app.request(`/api/admin/content/${contentId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'admin-123'
        },
        body: JSON.stringify(updateData)
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Content not found')
    })

    it('should return validation error for invalid input', async () => {
      const contentId = 'content-123'
      const invalidData = {
        isPublic: 'not-a-boolean',
        price: -10 // Invalid price
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = ['isPublic must be a boolean', 'Price must be a positive number']

      const response = await app.request(`/api/admin/content/${contentId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'admin-123'
        },
        body: JSON.stringify(invalidData)
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Validation error')
      expect(data.errors).toEqual(['isPublic must be a boolean', 'Price must be a positive number'])
    })
  })

  describe('DELETE /api/admin/content/:contentId', () => {
    it('should delete content successfully', async () => {
      const contentId = 'content-123'

      mockContentService.deleteContent.mockResolvedValue(undefined)

      const response = await app.request(`/api/admin/content/${contentId}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Content deleted successfully')
      expect(mockContentService.deleteContent).toHaveBeenCalledWith(contentId, 'admin-123')
    })

    it('should return 401 when no admin user ID provided', async () => {
      const contentId = 'content-123'

      const response = await app.request(`/api/admin/content/${contentId}`, {
        method: 'DELETE'
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return 404 for non-existent content', async () => {
      const contentId = 'non-existent-content'

      const notFoundError = new Error('Content not found')
      notFoundError.name = 'ContentNotFoundError'

      mockContentService.deleteContent.mockRejectedValue(notFoundError)

      const response = await app.request(`/api/admin/content/${contentId}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Content not found')
    })
  })

  describe('GET /api/admin/content/:contentId/reports', () => {
    it('should get content reports successfully', async () => {
      const contentId = 'content-123'
      const mockRatings = [
        {
          id: 'rating-1',
          contentId,
          userId: 'user-1',
          rating: 5,
          review: 'Great content!',
          createdAt: new Date(),
          user: { id: 'user-1', username: 'user1', avatar: 'avatar1' }
        },
        {
          id: 'rating-2',
          contentId,
          userId: 'user-2',
          rating: 4,
          review: 'Good content',
          createdAt: new Date(),
          user: { id: 'user-2', username: 'user2', avatar: 'avatar2' }
        }
      ]

      mockDb.query.contentRatings.findMany = vi.fn().mockResolvedValue(mockRatings)

      const response = await app.request(`/api/admin/content/${contentId}/reports`, {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.ratings).toEqual(mockRatings)
      expect(data.data.averageRating).toBe(4.5)
      expect(data.data.totalRatings).toBe(2)
    })

    it('should handle server errors', async () => {
      const contentId = 'content-123'

      mockDb.query.contentRatings.findMany = vi.fn().mockRejectedValue(new Error('Database error'))

      const response = await app.request(`/api/admin/content/${contentId}/reports`, {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get content reports')
    })
  })

  describe('GET /api/admin/logs', () => {
    it('should get system logs successfully', async () => {
      const mockLogs = [
        {
          id: 'log-1',
          userId: 'user-123',
          action: 'login',
          details: 'User logged in',
          createdAt: new Date()
        },
        {
          id: 'log-2',
          userId: 'user-456',
          action: 'content_create',
          details: 'Content created',
          createdAt: new Date()
        }
      ]

      mockDb.query.auditLog.findMany = vi.fn().mockResolvedValue(mockLogs)

      const response = await app.request('/api/admin/logs?limit=10&offset=0', {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockLogs)
      expect(data.pagination).toEqual({
        total: mockLogs.length,
        limit: 10,
        offset: 0
      })
    })

    it('should return 401 when no admin user ID provided', async () => {
      const response = await app.request('/api/admin/logs', {
        method: 'GET'
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should handle server errors', async () => {
      mockDb.query.auditLog.findMany = vi.fn().mockRejectedValue(new Error('Database error'))

      const response = await app.request('/api/admin/logs', {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get logs')
    })
  })

  describe('POST /api/admin/export', () => {
    it('should export data successfully', async () => {
      const exportData = {
        type: 'all',
        format: 'json'
      }

      const mockExportResult = {
        users: [
          { id: 'user-1', username: 'user1', email: 'user1@example.com' }
        ],
        content: [
          { id: 'content-1', title: 'Content 1', author: 'Author 1' }
        ]
      }

      mockDb.query.users.findMany = vi.fn().mockResolvedValue(mockExportResult.users)
      mockDb.query.content.findMany = vi.fn().mockResolvedValue(mockExportResult.content)

      const response = await app.request('/api/admin/export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'admin-123'
        },
        body: JSON.stringify(exportData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Data exported successfully')
      expect(data.data).toEqual(mockExportResult)
    })

    it('should return 401 when no admin user ID provided', async () => {
      const exportData = { type: 'all', format: 'json' }

      const response = await app.request('/api/admin/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(exportData)
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should handle server errors', async () => {
      const exportData = { type: 'all', format: 'json' }

      mockDb.query.users.findMany = vi.fn().mockRejectedValue(new Error('Database error'))

      const response = await app.request('/api/admin/export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'admin-123'
        },
        body: JSON.stringify(exportData)
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to export data')
    })
  })

  describe('Error Handling', () => {
    it('should handle unexpected errors gracefully', async () => {
      const userId = 'user-123'

      mockAuthService.getUserProfile.mockRejectedValue(new Error('Database error'))

      const response = await app.request(`/api/admin/users/${userId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get user')
    })

    it('should handle database connection errors', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockRejectedValue(new Error('Database connection failed'))
        })
      })

      const response = await app.request('/api/admin/stats', {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get statistics')
    })
  })

  describe('Edge Cases', () => {
    it('should handle empty user list', async () => {
      mockDb.query.users.findMany = vi.fn().mockResolvedValue([])

      const response = await app.request('/api/admin/users', {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual([])
      expect(data.pagination.total).toBe(0)
    })

    it('should handle very large user IDs', async () => {
      const userId = 'a'.repeat(1000)

      const mockUser = createMockUser()

      mockAuthService.getUserProfile.mockResolvedValue(mockUser)

      const response = await app.request(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockUser)
    })

    it('should handle special characters in user data', async () => {
      const userId = 'user-123'
      const mockUser = {
        ...createMockUser(),
        username: 'Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?',
        email: 'special@example.com',
        fullName: 'Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?'
      }

      mockAuthService.getUserProfile.mockResolvedValue(mockUser)

      const response = await app.request(`/api/admin/users/${userId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'admin-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.username).toBe('Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?')
      expect(data.data.fullName).toBe('Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?')
    })
  })
})