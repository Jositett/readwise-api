import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Hono } from 'hono'
import { ContentService } from '../src/services/content-service'
import { createMockUser, mockDb } from './setup'

describe('Highlights API', () => {
  let app: Hono
  let mockContentService: ContentService

  beforeEach(() => {
    app = new Hono()
    
    // Mock services
    mockContentService = {
      createHighlight: vi.fn(),
      getHighlightById: vi.fn(),
      updateHighlight: vi.fn(),
      deleteHighlight: vi.fn(),
      listHighlights: vi.fn(),
    } as any

    // Mock context
    app.use('*', async (c, next) => {
      c.set('db', mockDb)
      await next()
    })

    // Import routes after mocking
    const { highlightRoutes } = require('../src/routes/highlights')
    app.route('/api/highlights', highlightRoutes)
  })

  describe('POST /api/highlights', () => {
    it('should create highlight successfully', async () => {
      const highlightData = {
        contentId: 'content-123',
        chapterId: 'chapter-1',
        text: 'This is a highlighted text',
        startPosition: 100,
        endPosition: 200,
        color: 'yellow',
        note: 'Important note'
      }

      const mockHighlight = {
        id: 'highlight-123',
        ...highlightData,
        userId: 'user-123',
        isPublic: false,
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.createHighlight.mockResolvedValue(mockHighlight)

      const response = await app.request('/api/highlights', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(highlightData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Highlight created successfully')
      expect(data.data).toEqual(mockHighlight)
      expect(mockContentService.createHighlight).toHaveBeenCalledWith('user-123', highlightData)
    })

    it('should return 401 when no user ID provided', async () => {
      const highlightData = {
        contentId: 'content-123',
        chapterId: 'chapter-1',
        text: 'This is a highlighted text',
        startPosition: 100,
        endPosition: 200
      }

      const response = await app.request('/api/highlights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(highlightData)
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return validation error for invalid input', async () => {
      const invalidData = {
        contentId: '',
        chapterId: 'chapter-1',
        text: '',
        startPosition: -100, // Invalid
        endPosition: 50
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = [
        'Content ID is required',
        'Highlighted text is required',
        'Start position must be a non-negative integer'
      ]

      mockContentService.createHighlight.mockRejectedValue(validationError)

      const response = await app.request('/api/highlights', {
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
      expect(data.errors).toEqual([
        'Content ID is required',
        'Highlighted text is required',
        'Start position must be a non-negative integer'
      ])
    })
  })

  describe('GET /api/highlights/:highlightId', () => {
    it('should get highlight by ID successfully', async () => {
      const highlightId = 'highlight-123'
      const mockHighlight = {
        id: highlightId,
        contentId: 'content-123',
        chapterId: 'chapter-1',
        text: 'This is a highlighted text',
        startPosition: 100,
        endPosition: 200,
        color: 'yellow',
        note: 'Important note',
        userId: 'user-123',
        isPublic: false,
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.getHighlightById.mockResolvedValue(mockHighlight)

      const response = await app.request(`/api/highlights/${highlightId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockHighlight)
      expect(mockContentService.getHighlightById).toHaveBeenCalledWith(highlightId)
    })

    it('should return 404 for non-existent highlight', async () => {
      const highlightId = 'non-existent-highlight'

      mockContentService.getHighlightById.mockResolvedValue(null)

      const response = await app.request(`/api/highlights/${highlightId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Highlight not found')
    })
  })

  describe('PUT /api/highlights/:highlightId', () => {
    it('should update highlight successfully', async () => {
      const highlightId = 'highlight-123'
      const updateData = {
        note: 'Updated note',
        color: 'green',
        isPublic: true
      }

      const mockHighlight = {
        id: highlightId,
        contentId: 'content-123',
        chapterId: 'chapter-1',
        text: 'This is a highlighted text',
        startPosition: 100,
        endPosition: 200,
        ...updateData,
        userId: 'user-123',
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.updateHighlight.mockResolvedValue(mockHighlight)

      const response = await app.request(`/api/highlights/${highlightId}`, {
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
      expect(data.message).toBe('Highlight updated successfully')
      expect(data.data).toEqual(mockHighlight)
      expect(mockContentService.updateHighlight).toHaveBeenCalledWith(highlightId, 'user-123', updateData)
    })

    it('should return 401 when no user ID provided', async () => {
      const highlightId = 'highlight-123'
      const updateData = { note: 'Updated note' }

      const response = await app.request(`/api/highlights/${highlightId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return 404 for non-existent highlight', async () => {
      const highlightId = 'non-existent-highlight'
      const updateData = { note: 'Updated note' }

      const notFoundError = new Error('Highlight not found')
      notFoundError.name = 'NotFoundError'

      mockContentService.updateHighlight.mockRejectedValue(notFoundError)

      const response = await app.request(`/api/highlights/${highlightId}`, {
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
      expect(data.message).toBe('Highlight not found')
    })

    it('should return 403 for unauthorized update', async () => {
      const highlightId = 'highlight-123'
      const updateData = { note: 'Updated note' }

      const forbiddenError = new Error('You do not have permission to update this highlight')
      forbiddenError.name = 'ForbiddenError'

      mockContentService.updateHighlight.mockRejectedValue(forbiddenError)

      const response = await app.request(`/api/highlights/${highlightId}`, {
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
      expect(data.message).toBe('You do not have permission to update this highlight')
    })

    it('should return validation error for invalid input', async () => {
      const highlightId = 'highlight-123'
      const invalidData = {
        note: 'x'.repeat(600), // Too long
        color: 'invalid-color'
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = [
        'Note must be less than 500 characters',
        'Invalid color value'
      ]

      mockContentService.updateHighlight.mockRejectedValue(validationError)

      const response = await app.request(`/api/highlights/${highlightId}`, {
        method: 'PUT',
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
      expect(data.errors).toEqual([
        'Note must be less than 500 characters',
        'Invalid color value'
      ])
    })
  })

  describe('DELETE /api/highlights/:highlightId', () => {
    it('should delete highlight successfully', async () => {
      const highlightId = 'highlight-123'

      mockContentService.deleteHighlight.mockResolvedValue(undefined)

      const response = await app.request(`/api/highlights/${highlightId}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Highlight deleted successfully')
      expect(mockContentService.deleteHighlight).toHaveBeenCalledWith(highlightId, 'user-123')
    })

    it('should return 401 when no user ID provided', async () => {
      const highlightId = 'highlight-123'

      const response = await app.request(`/api/highlights/${highlightId}`, {
        method: 'DELETE'
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return 404 for non-existent highlight', async () => {
      const highlightId = 'non-existent-highlight'

      const notFoundError = new Error('Highlight not found')
      notFoundError.name = 'NotFoundError'

      mockContentService.deleteHighlight.mockRejectedValue(notFoundError)

      const response = await app.request(`/api/highlights/${highlightId}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Highlight not found')
    })

    it('should return 403 for unauthorized delete', async () => {
      const highlightId = 'highlight-123'

      const forbiddenError = new Error('You do not have permission to delete this highlight')
      forbiddenError.name = 'ForbiddenError'

      mockContentService.deleteHighlight.mockRejectedValue(forbiddenError)

      const response = await app.request(`/api/highlights/${highlightId}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(403)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('You do not have permission to delete this highlight')
    })
  })

  describe('GET /api/highlights/content/:contentId', () => {
    it('should get highlights for content successfully', async () => {
      const contentId = 'content-123'
      const mockHighlights = [
        {
          id: 'highlight-1',
          contentId,
          text: 'Highlight 1',
          startPosition: 100,
          endPosition: 200,
          color: 'yellow',
          createdAt: new Date()
        },
        {
          id: 'highlight-2',
          contentId,
          text: 'Highlight 2',
          startPosition: 300,
          endPosition: 400,
          color: 'green',
          createdAt: new Date()
        }
      ]

      mockContentService.listHighlights.mockResolvedValue(mockHighlights)

      const response = await app.request(`/api/highlights/content/${contentId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockHighlights)
      expect(mockContentService.listHighlights).toHaveBeenCalledWith(contentId, 'user-123')
    })

    it('should return empty array for content with no highlights', async () => {
      const contentId = 'content-123'

      mockContentService.listHighlights.mockResolvedValue([])

      const response = await app.request(`/api/highlights/content/${contentId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual([])
    })
  })

  describe('GET /api/highlights/chapter/:chapterId', () => {
    it('should get highlights for chapter successfully', async () => {
      const chapterId = 'chapter-123'
      const mockHighlights = [
        {
          id: 'highlight-1',
          chapterId,
          text: 'Highlight 1',
          startPosition: 100,
          endPosition: 200,
          color: 'yellow',
          createdAt: new Date()
        },
        {
          id: 'highlight-2',
          chapterId,
          text: 'Highlight 2',
          startPosition: 300,
          endPosition: 400,
          color: 'green',
          createdAt: new Date()
        }
      ]

      mockDb.query.highlights.findMany = vi.fn().mockResolvedValue(mockHighlights)

      const response = await app.request(`/api/highlights/chapter/${chapterId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockHighlights)
    })

    it('should return empty array for chapter with no highlights', async () => {
      const chapterId = 'chapter-123'

      mockDb.query.highlights.findMany = vi.fn().mockResolvedValue([])

      const response = await app.request(`/api/highlights/chapter/${chapterId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual([])
    })
  })

  describe('GET /api/highlights/color/:color', () => {
    it('should get highlights by color successfully', async () => {
      const color = 'yellow'
      const mockHighlights = [
        {
          id: 'highlight-1',
          text: 'Yellow highlight 1',
          color,
          createdAt: new Date()
        },
        {
          id: 'highlight-2',
          text: 'Yellow highlight 2',
          color,
          createdAt: new Date()
        }
      ]

      mockDb.query.highlights.findMany = vi.fn().mockResolvedValue(mockHighlights)

      const response = await app.request(`/api/highlights/color/${color}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockHighlights)
    })
  })

  describe('GET /api/highlights/content/:contentId/public', () => {
    it('should get public highlights for content successfully', async () => {
      const contentId = 'content-123'
      const mockHighlights = [
        {
          id: 'highlight-1',
          contentId,
          text: 'Public highlight 1',
          isPublic: true,
          user: { id: 'user-1', username: 'user1', avatar: 'avatar1' },
          createdAt: new Date()
        },
        {
          id: 'highlight-2',
          contentId,
          text: 'Public highlight 2',
          isPublic: true,
          user: { id: 'user-2', username: 'user2', avatar: 'avatar2' },
          createdAt: new Date()
        }
      ]

      mockDb.query.highlights.findMany = vi.fn().mockResolvedValue(mockHighlights)

      const response = await app.request(`/api/highlights/content/${contentId}/public`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockHighlights)
    })
  })

  describe('POST /api/highlights/bulk', () => {
    it('should create multiple highlights successfully', async () => {
      const bulkData = {
        highlights: [
          {
            contentId: 'content-123',
            chapterId: 'chapter-1',
            text: 'Highlight 1',
            startPosition: 100,
            endPosition: 200,
            color: 'yellow'
          },
          {
            contentId: 'content-123',
            chapterId: 'chapter-1',
            text: 'Highlight 2',
            startPosition: 300,
            endPosition: 400,
            color: 'green'
          }
        ]
      }

      const createdHighlights = [
        { id: 'highlight-1', ...bulkData.highlights[0], userId: 'user-123', createdAt: new Date() },
        { id: 'highlight-2', ...bulkData.highlights[1], userId: 'user-123', createdAt: new Date() }
      ]

      mockContentService.createHighlight
        .mockResolvedValueOnce(createdHighlights[0])
        .mockResolvedValueOnce(createdHighlights[1])

      const response = await app.request('/api/highlights/bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(bulkData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('2 highlights created successfully')
      expect(data.data).toEqual(createdHighlights)
      expect(mockContentService.createHighlight).toHaveBeenCalledTimes(2)
    })

    it('should return validation error for invalid bulk data', async () => {
      const invalidData = {
        highlights: [
          {
            contentId: '',
            text: '',
            startPosition: -100
          }
        ]
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = ['Content ID is required', 'Highlighted text is required']

      mockContentService.createHighlight.mockRejectedValue(validationError)

      const response = await app.request('/api/highlights/bulk', {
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
      expect(data.errors).toEqual(['Content ID is required', 'Highlighted text is required'])
    })
  })

  describe('GET /api/highlights/export/:contentId', () => {
    it('should export highlights successfully', async () => {
      const contentId = 'content-123'
      const mockHighlights = [
        {
          id: 'highlight-1',
          contentId,
          text: 'Highlight 1',
          note: 'Note 1',
          color: 'yellow',
          chapter: { id: 'chapter-1', title: 'Chapter 1', order: 1 },
          startPosition: 100,
          endPosition: 200,
          createdAt: new Date()
        }
      ]

      mockDb.query.highlights.findMany = vi.fn().mockResolvedValue(mockHighlights)

      const response = await app.request(`/api/highlights/export/${contentId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.contentId).toBe(contentId)
      expect(data.data.exportDate).toBeDefined()
      expect(data.data.highlights).toHaveLength(1)
      expect(data.data.highlights[0]).toEqual({
        text: 'Highlight 1',
        note: 'Note 1',
        color: 'yellow',
        chapter: { id: 'chapter-1', title: 'Chapter 1', order: 1 },
        position: { start: 100, end: 200 },
        createdAt: expect.any(Date)
      })
    })
  })

  describe('Error Handling', () => {
    it('should handle unexpected errors gracefully', async () => {
      const highlightData = {
        contentId: 'content-123',
        chapterId: 'chapter-1',
        text: 'This is a highlighted text',
        startPosition: 100,
        endPosition: 200
      }

      mockContentService.createHighlight.mockRejectedValue(new Error('Database error'))

      const response = await app.request('/api/highlights', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(highlightData)
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to create highlight')
    })

    it('should handle database connection errors', async () => {
      const contentId = 'content-123'

      mockContentService.listHighlights.mockRejectedValue(new Error('Database connection failed'))

      const response = await app.request(`/api/highlights/content/${contentId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get highlights')
    })
  })

  describe('Edge Cases', () => {
    it('should handle very long highlight text', async () => {
      const highlightData = {
        contentId: 'content-123',
        chapterId: 'chapter-1',
        text: 'x'.repeat(1000), // Very long text
        startPosition: 100,
        endPosition: 200
      }

      const mockHighlight = {
        id: 'highlight-123',
        ...highlightData,
        userId: 'user-123',
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.createHighlight.mockResolvedValue(mockHighlight)

      const response = await app.request('/api/highlights', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(highlightData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.text).toBe('x'.repeat(1000))
    })

    it('should handle highlights with special characters', async () => {
      const highlightData = {
        contentId: 'content-123',
        chapterId: 'chapter-1',
        text: 'Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?',
        startPosition: 100,
        endPosition: 200,
        note: 'Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?',
        color: 'yellow'
      }

      const mockHighlight = {
        id: 'highlight-123',
        ...highlightData,
        userId: 'user-123',
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.createHighlight.mockResolvedValue(mockHighlight)

      const response = await app.request('/api/highlights', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(highlightData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.text).toBe('Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?')
      expect(data.data.note).toBe('Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?')
    })
  })
})