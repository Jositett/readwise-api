import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Hono } from 'hono'
import { ContentService } from '../src/services/content-service'
import { createMockUser, createMockContent, mockDb } from './setup'

describe('Content API', () => {
  let app: Hono
  let mockContentService: ContentService

  beforeEach(() => {
    app = new Hono()
    
    // Mock services
    mockContentService = {
      createContent: vi.fn(),
      getContentById: vi.fn(),
      getContentBySlug: vi.fn(),
      updateContent: vi.fn(),
      deleteContent: vi.fn(),
      listContent: vi.fn(),
      searchContent: vi.fn(),
      listChapters: vi.fn(),
      incrementViewCount: vi.fn(),
      incrementDownloadCount: vi.fn(),
    } as any

    // Mock context - preserve the working mockDb structure
    app.use('*', async (c, next) => {
      c.set('db', mockDb)
      await next()
    })

    // Import routes after mocking
    const { contentRoutes } = require('../src/routes/content')
    app.route('/api/content', contentRoutes)
  })

  describe('POST /api/content', () => {
    it('should create content successfully', async () => {
      const contentData = {
        title: 'Test Content',
        description: 'Test Description',
        author: 'Test Author',
        isPublic: true,
        isPremium: false
      }

      const mockContent = createMockContent()

      mockContentService.createContent.mockResolvedValue(mockContent)

      const response = await app.request('/api/content', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(contentData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Content created successfully')
      expect(data.data).toEqual(mockContent)
      expect(mockContentService.createContent).toHaveBeenCalledWith('user-123', contentData)
    })

    it('should return 401 when no user ID provided', async () => {
      const contentData = {
        title: 'Test Content',
        description: 'Test Description'
      }

      const response = await app.request('/api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contentData)
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return validation error for invalid input', async () => {
      const invalidData = {
        title: '',
        description: 'x'.repeat(3000) // Too long
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = ['Title is required', 'Description too long']

      mockContentService.createContent.mockRejectedValue(validationError)

      const response = await app.request('/api/content', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(invalidData)
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Validation error')
      expect(data.errors).toEqual(['Title is required', 'Description too long'])
    })

    it('should return 409 for duplicate content', async () => {
      const contentData = {
        title: 'Existing Content',
        description: 'Test Description'
      }

      const conflictError = new Error('Content with this title already exists')
      conflictError.name = 'ConflictError'

      mockContentService.createContent.mockRejectedValue(conflictError)

      const response = await app.request('/api/content', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(contentData)
      })

      expect(response.status).toBe(409)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Content with this title already exists')
    })
  })

  describe('GET /api/content/:contentId', () => {
    it('should get content by ID successfully', async () => {
      const contentId = 'content-123'
      const mockContent = createMockContent()

      mockContentService.getContentById.mockResolvedValue(mockContent)

      const response = await app.request(`/api/content/${contentId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockContent)
      expect(mockContentService.getContentById).toHaveBeenCalledWith(contentId, 'user-123')
    })

    it('should return 404 for non-existent content', async () => {
      const contentId = 'non-existent-content'

      mockContentService.getContentById.mockResolvedValue(null)

      const response = await app.request(`/api/content/${contentId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Content not found')
    })

    it('should return 403 for forbidden content', async () => {
      const contentId = 'content-123'

      const forbiddenError = new Error('Access denied to this content')
      forbiddenError.name = 'ForbiddenError'

      mockContentService.getContentById.mockRejectedValue(forbiddenError)

      const response = await app.request(`/api/content/${contentId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(403)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Access denied to this content')
    })
  })

  describe('GET /api/content/slug/:slug', () => {
    it('should get content by slug successfully', async () => {
      const slug = 'test-content'
      const mockContent = createMockContent()

      mockContentService.getContentBySlug.mockResolvedValue(mockContent)

      const response = await app.request(`/api/content/slug/${slug}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockContent)
      expect(mockContentService.getContentBySlug).toHaveBeenCalledWith(slug, 'user-123')
    })

    it('should return 404 for non-existent content', async () => {
      const slug = 'non-existent-content'

      mockContentService.getContentBySlug.mockResolvedValue(null)

      const response = await app.request(`/api/content/slug/${slug}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Content not found')
    })
  })

  describe('PUT /api/content/:contentId', () => {
    it('should update content successfully', async () => {
      const contentId = 'content-123'
      const updateData = {
        title: 'Updated Title',
        description: 'Updated Description'
      }
      const mockContent = createMockContent()

      mockContentService.updateContent.mockResolvedValue(mockContent)

      const response = await app.request(`/api/content/${contentId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(updateData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Content updated successfully')
      expect(data.data).toEqual(mockContent)
      expect(mockContentService.updateContent).toHaveBeenCalledWith(contentId, 'user-123', updateData)
    })

    it('should return 401 when no user ID provided', async () => {
      const contentId = 'content-123'
      const updateData = { title: 'Updated Title' }

      const response = await app.request(`/api/content/${contentId}`, {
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
      const updateData = { title: 'Updated Title' }

      const notFoundError = new Error('Content not found')
      notFoundError.name = 'ContentNotFoundError'

      mockContentService.updateContent.mockRejectedValue(notFoundError)

      const response = await app.request(`/api/content/${contentId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(updateData)
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Content not found')
    })

    it('should return 403 for unauthorized update', async () => {
      const contentId = 'content-123'
      const updateData = { title: 'Updated Title' }

      const forbiddenError = new Error('You do not have permission to update this content')
      forbiddenError.name = 'ForbiddenError'

      mockContentService.updateContent.mockRejectedValue(forbiddenError)

      const response = await app.request(`/api/content/${contentId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(updateData)
      })

      expect(response.status).toBe(403)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('You do not have permission to update this content')
    })
  })

  describe('DELETE /api/content/:contentId', () => {
    it('should delete content successfully', async () => {
      const contentId = 'content-123'

      mockContentService.deleteContent.mockResolvedValue(undefined)

      const response = await app.request(`/api/content/${contentId}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Content deleted successfully')
      expect(mockContentService.deleteContent).toHaveBeenCalledWith(contentId, 'user-123')
    })

    it('should return 401 when no user ID provided', async () => {
      const contentId = 'content-123'

      const response = await app.request(`/api/content/${contentId}`, {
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

      const response = await app.request(`/api/content/${contentId}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Content not found')
    })

    it('should return 403 for unauthorized delete', async () => {
      const contentId = 'content-123'

      const forbiddenError = new Error('You do not have permission to delete this content')
      forbiddenError.name = 'ForbiddenError'

      mockContentService.deleteContent.mockRejectedValue(forbiddenError)

      const response = await app.request(`/api/content/${contentId}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(403)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('You do not have permission to delete this content')
    })
  })

  describe('GET /api/content', () => {
    it('should list content successfully', async () => {
      const mockContentList = [createMockContent(), createMockContent()]
      const mockResult = {
        items: mockContentList,
        total: 2
      }

      mockContentService.listContent.mockResolvedValue(mockResult)

      const response = await app.request('/api/content?limit=10&offset=0', {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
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
      expect(mockContentService.listContent).toHaveBeenCalledWith('user-123', {}, {
        limit: 10,
        offset: 0,
        sortBy: undefined,
        sortOrder: undefined
      })
    })

    it('should handle pagination parameters', async () => {
      const mockContentList = [createMockContent()]
      const mockResult = {
        items: mockContentList,
        total: 1
      }

      mockContentService.listContent.mockResolvedValue(mockResult)

      const response = await app.request('/api/content?limit=5&offset=10&sortBy=title&sortOrder=asc', {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      expect(mockContentService.listContent).toHaveBeenCalledWith('user-123', {}, {
        limit: 5,
        offset: 10,
        sortBy: 'title',
        sortOrder: 'asc'
      })
    })

    it('should handle filters', async () => {
      const mockContentList = [createMockContent()]
      const mockResult = {
        items: mockContentList,
        total: 1
      }

      mockContentService.listContent.mockResolvedValue(mockResult)

      const response = await app.request('/api/content?type=book&status=published&isPublic=true', {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      expect(mockContentService.listContent).toHaveBeenCalledWith('user-123', {
        type: 'book',
        status: 'published',
        isPublic: true
      }, {
        limit: undefined,
        offset: undefined,
        sortBy: undefined,
        sortOrder: undefined
      })
    })

    it('should return validation error for invalid pagination', async () => {
      const validationError = new Error('Invalid pagination parameters')
      validationError.name = 'ValidationError'
      validationError.errors = ['Limit must be between 1 and 100']

      mockContentService.listContent.mockRejectedValue(validationError)

      const response = await app.request('/api/content?limit=invalid', {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Invalid pagination parameters')
      expect(data.errors).toEqual(['Limit must be between 1 and 100'])
    })
  })

  describe('GET /api/content/search', () => {
    it('should search content successfully', async () => {
      const mockResults = [createMockContent(), createMockContent()]

      mockContentService.searchContent.mockResolvedValue(mockResults)

      const response = await app.request('/api/content/search?q=test&limit=10', {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockResults)
      expect(data.query).toBe('test')
      expect(mockContentService.searchContent).toHaveBeenCalledWith('test', 'user-123')
    })

    it('should return validation error for invalid search parameters', async () => {
      const validationError = new Error('Invalid search parameters')
      validationError.name = 'ValidationError'
      validationError.errors = ['Query is required']

      mockContentService.searchContent.mockRejectedValue(validationError)

      const response = await app.request('/api/content/search?limit=invalid', {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Invalid search parameters')
      expect(data.errors).toEqual(['Query is required'])
    })
  })

  describe('GET /api/content/:contentId/chapters', () => {
    it('should get chapters successfully', async () => {
      const contentId = 'content-123'
      const mockChapters = [
        { id: 'chapter-1', title: 'Chapter 1', order: 1 },
        { id: 'chapter-2', title: 'Chapter 2', order: 2 }
      ]

      mockContentService.listChapters.mockResolvedValue(mockChapters)

      const response = await app.request(`/api/content/${contentId}/chapters`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockChapters)
      expect(mockContentService.listChapters).toHaveBeenCalledWith(contentId)
    })
  })

  describe('GET /api/content/user/:userId/owned', () => {
    it('should get user owned content successfully', async () => {
      const userId = 'user-123'
      const mockContentList = [createMockContent()]
      const mockResult = {
        items: mockContentList,
        total: 1
      }

      mockContentService.listContent.mockResolvedValue(mockResult)

      const response = await app.request(`/api/content/user/${userId}/owned?limit=10`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockContentList)
      expect(mockContentService.listContent).toHaveBeenCalledWith(userId, { createdBy: userId }, {
        limit: 10,
        offset: undefined,
        sortBy: undefined,
        sortOrder: undefined
      })
    })
  })

  describe('GET /api/content/user/:userId/history', () => {
    it('should get reading history successfully', async () => {
      const userId = 'user-123'
      const mockContentList = [createMockContent()]

      // Mock the database query for progress records
      mockDb.query.progress.findMany = vi.fn().mockResolvedValue([
        { content: createMockContent(), lastReadAt: new Date() }
      ])

      const response = await app.request(`/api/content/user/${userId}/history`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockContentList)
    })
  })

  describe('POST /api/content/:contentId/views', () => {
    it('should increment view count successfully', async () => {
      const contentId = 'content-123'

      mockContentService.incrementViewCount.mockResolvedValue(undefined)

      const response = await app.request(`/api/content/${contentId}/views`, {
        method: 'POST',
        headers: { 'X-Session-Id': 'session-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('View count incremented')
      expect(mockContentService.incrementViewCount).toHaveBeenCalledWith(contentId, 'session-123')
    })
  })

  describe('POST /api/content/:contentId/downloads', () => {
    it('should increment download count successfully', async () => {
      const contentId = 'content-123'

      mockContentService.incrementDownloadCount.mockResolvedValue(undefined)

      const response = await app.request(`/api/content/${contentId}/downloads`, {
        method: 'POST'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Download count incremented')
      expect(mockContentService.incrementDownloadCount).toHaveBeenCalledWith(contentId)
    })
  })

  describe('Error Handling', () => {
    it('should handle unexpected errors gracefully', async () => {
      mockContentService.createContent.mockRejectedValue(new Error('Database error'))

      const response = await app.request('/api/content', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify({
          title: 'Test Content',
          description: 'Test Description'
        })
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to create content')
    })
  })
})