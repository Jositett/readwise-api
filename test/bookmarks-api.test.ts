import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Hono } from 'hono'
import { ContentService } from '../src/services/content-service'
import { createMockUser, mockDb } from './setup'

describe('Bookmarks API', () => {
  let app: Hono
  let mockContentService: ContentService

  beforeEach(() => {
    app = new Hono()
    
    // Mock services
    mockContentService = {
      createBookmark: vi.fn(),
      getBookmarkById: vi.fn(),
      deleteBookmark: vi.fn(),
      listBookmarks: vi.fn(),
    } as any

    // Mock context - preserve the working mockDb structure
    app.use('*', async (c, next) => {
      c.set('db', mockDb)
      await next()
    })

    // Import routes after mocking
    const { bookmarkRoutes } = require('../src/routes/bookmarks')
    app.route('/api/bookmarks', bookmarkRoutes)
  })

  describe('POST /api/bookmarks', () => {
    it('should create bookmark successfully', async () => {
      const bookmarkData = {
        contentId: 'content-123',
        chapterId: 'chapter-1',
        position: 'chapter-1:100',
        title: 'Important Section',
        note: 'Important note',
        color: 'yellow'
      }

      const mockBookmark = {
        id: 'bookmark-123',
        ...bookmarkData,
        userId: 'user-123',
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.createBookmark.mockResolvedValue(mockBookmark)

      const response = await app.request('/api/bookmarks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(bookmarkData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Bookmark created successfully')
      expect(data.data).toEqual(mockBookmark)
      expect(mockContentService.createBookmark).toHaveBeenCalledWith('user-123', bookmarkData)
    })

    it('should return 401 when no user ID provided', async () => {
      const bookmarkData = {
        contentId: 'content-123',
        title: 'Important Section'
      }

      const response = await app.request('/api/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bookmarkData)
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return validation error for invalid input', async () => {
      const invalidData = {
        contentId: '',
        title: '',
        position: ''
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = [
        'Content ID is required',
        'Title is required',
        'Position is required'
      ]

      mockContentService.createBookmark.mockRejectedValue(validationError)

      const response = await app.request('/api/bookmarks', {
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
        'Title is required',
        'Position is required'
      ])
    })
  })

  describe('GET /api/bookmarks/:bookmarkId', () => {
    it('should get bookmark by ID successfully', async () => {
      const bookmarkId = 'bookmark-123'
      const mockBookmark = {
        id: bookmarkId,
        contentId: 'content-123',
        chapterId: 'chapter-1',
        position: 'chapter-1:100',
        title: 'Important Section',
        note: 'Important note',
        color: 'yellow',
        userId: 'user-123',
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.getBookmarkById.mockResolvedValue(mockBookmark)

      const response = await app.request(`/api/bookmarks/${bookmarkId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockBookmark)
      expect(mockContentService.getBookmarkById).toHaveBeenCalledWith(bookmarkId)
    })

    it('should return 404 for non-existent bookmark', async () => {
      const bookmarkId = 'non-existent-bookmark'

      mockContentService.getBookmarkById.mockResolvedValue(null)

      const response = await app.request(`/api/bookmarks/${bookmarkId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Bookmark not found')
    })
  })

  describe('DELETE /api/bookmarks/:bookmarkId', () => {
    it('should delete bookmark successfully', async () => {
      const bookmarkId = 'bookmark-123'

      mockContentService.deleteBookmark.mockResolvedValue(undefined)

      const response = await app.request(`/api/bookmarks/${bookmarkId}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Bookmark deleted successfully')
      expect(mockContentService.deleteBookmark).toHaveBeenCalledWith(bookmarkId, 'user-123')
    })

    it('should return 401 when no user ID provided', async () => {
      const bookmarkId = 'bookmark-123'

      const response = await app.request(`/api/bookmarks/${bookmarkId}`, {
        method: 'DELETE'
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return 404 for non-existent bookmark', async () => {
      const bookmarkId = 'non-existent-bookmark'

      const notFoundError = new Error('Bookmark not found')
      notFoundError.name = 'NotFoundError'

      mockContentService.deleteBookmark.mockRejectedValue(notFoundError)

      const response = await app.request(`/api/bookmarks/${bookmarkId}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Bookmark not found')
    })

    it('should return 403 for unauthorized delete', async () => {
      const bookmarkId = 'bookmark-123'

      const forbiddenError = new Error('You do not have permission to delete this bookmark')
      forbiddenError.name = 'ForbiddenError'

      mockContentService.deleteBookmark.mockRejectedValue(forbiddenError)

      const response = await app.request(`/api/bookmarks/${bookmarkId}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(403)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('You do not have permission to delete this bookmark')
    })
  })

  describe('GET /api/bookmarks/content/:contentId', () => {
    it('should get bookmarks for content successfully', async () => {
      const contentId = 'content-123'
      const mockBookmarks = [
        {
          id: 'bookmark-1',
          contentId,
          title: 'Bookmark 1',
          position: 'chapter-1:100',
          color: 'yellow',
          createdAt: new Date()
        },
        {
          id: 'bookmark-2',
          contentId,
          title: 'Bookmark 2',
          position: 'chapter-2:200',
          color: 'green',
          createdAt: new Date()
        }
      ]

      mockContentService.listBookmarks.mockResolvedValue(mockBookmarks)

      const response = await app.request(`/api/bookmarks/content/${contentId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockBookmarks)
      expect(mockContentService.listBookmarks).toHaveBeenCalledWith(contentId, 'user-123')
    })

    it('should return empty array for content with no bookmarks', async () => {
      const contentId = 'content-123'

      mockContentService.listBookmarks.mockResolvedValue([])

      const response = await app.request(`/api/bookmarks/content/${contentId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual([])
    })
  })

  describe('GET /api/bookmarks/chapter/:chapterId', () => {
    it('should get bookmarks for chapter successfully', async () => {
      const chapterId = 'chapter-123'
      const mockBookmarks = [
        {
          id: 'bookmark-1',
          chapterId,
          title: 'Bookmark 1',
          position: 'chapter-1:100',
          color: 'yellow',
          createdAt: new Date()
        },
        {
          id: 'bookmark-2',
          chapterId,
          title: 'Bookmark 2',
          position: 'chapter-1:200',
          color: 'green',
          createdAt: new Date()
        }
      ]

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue(mockBookmarks)
          })
        })
      })

      const response = await app.request(`/api/bookmarks/chapter/${chapterId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockBookmarks)
    })

    it('should return empty array for chapter with no bookmarks', async () => {
      const chapterId = 'chapter-123'

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue([])
          })
        })
      })

      const response = await app.request(`/api/bookmarks/chapter/${chapterId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual([])
    })
  })

  describe('GET /api/bookmarks/color/:color', () => {
    it('should get bookmarks by color successfully', async () => {
      const color = 'yellow'
      const mockBookmarks = [
        {
          id: 'bookmark-1',
          title: 'Yellow bookmark 1',
          color,
          createdAt: new Date()
        },
        {
          id: 'bookmark-2',
          title: 'Yellow bookmark 2',
          color,
          createdAt: new Date()
        }
      ]

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue(mockBookmarks)
          })
        })
      })

      const response = await app.request(`/api/bookmarks/color/${color}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockBookmarks)
    })
  })

  describe('GET /api/bookmarks/content/:contentId/type/:type', () => {
    it('should get bookmarks by content and type successfully', async () => {
      const contentId = 'content-123'
      const type = 'chapter'
      const mockBookmarks = [
        {
          id: 'bookmark-1',
          contentId,
          chapterId: 'chapter-1',
          title: 'Chapter bookmark 1',
          createdAt: new Date()
        }
      ]

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue(mockBookmarks)
          })
        })
      })

      const response = await app.request(`/api/bookmarks/content/${contentId}/type/${type}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockBookmarks)
    })

    it('should get position-based bookmarks', async () => {
      const contentId = 'content-123'
      const type = 'position'
      const mockBookmarks = [
        {
          id: 'bookmark-1',
          contentId,
          position: 'chapter-1:100',
          title: 'Position bookmark 1',
          createdAt: new Date()
        }
      ]

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue(mockBookmarks)
          })
        })
      })

      const response = await app.request(`/api/bookmarks/content/${contentId}/type/${type}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockBookmarks)
    })
  })

  describe('POST /api/bookmarks/bulk', () => {
    it('should create multiple bookmarks successfully', async () => {
      const bulkData = {
        bookmarks: [
          {
            contentId: 'content-123',
            chapterId: 'chapter-1',
            position: 'chapter-1:100',
            title: 'Bookmark 1',
            color: 'yellow'
          },
          {
            contentId: 'content-123',
            chapterId: 'chapter-1',
            position: 'chapter-1:200',
            title: 'Bookmark 2',
            color: 'green'
          }
        ]
      }

      const createdBookmarks = [
        { id: 'bookmark-1', ...bulkData.bookmarks[0], userId: 'user-123', createdAt: new Date() },
        { id: 'bookmark-2', ...bulkData.bookmarks[1], userId: 'user-123', createdAt: new Date() }
      ]

      mockContentService.createBookmark
        .mockResolvedValueOnce(createdBookmarks[0])
        .mockResolvedValueOnce(createdBookmarks[1])

      const response = await app.request('/api/bookmarks/bulk', {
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
      expect(data.message).toBe('2 bookmarks created successfully')
      expect(data.data).toEqual(createdBookmarks)
      expect(mockContentService.createBookmark).toHaveBeenCalledTimes(2)
    })

    it('should return validation error for invalid bulk data', async () => {
      const invalidData = {
        bookmarks: [
          {
            contentId: '',
            title: '',
            position: ''
          }
        ]
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = ['Content ID is required', 'Title is required']

      mockContentService.createBookmark.mockRejectedValue(validationError)

      const response = await app.request('/api/bookmarks/bulk', {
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
      expect(data.errors).toEqual(['Content ID is required', 'Title is required'])
    })
  })

  describe('GET /api/bookmarks/export/:contentId', () => {
    it('should export bookmarks successfully', async () => {
      const contentId = 'content-123'
      const mockBookmarks = [
        {
          id: 'bookmark-1',
          contentId,
          title: 'Bookmark 1',
          note: 'Note 1',
          color: 'yellow',
          position: 'chapter-1:100',
          createdAt: new Date()
        }
      ]

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue(mockBookmarks)
          })
        })
      })

      const response = await app.request(`/api/bookmarks/export/${contentId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.contentId).toBe(contentId)
      expect(data.data.exportDate).toBeDefined()
      expect(data.data.bookmarks).toHaveLength(1)
      expect(data.data.bookmarks[0]).toEqual({
        title: 'Bookmark 1',
        note: 'Note 1',
        color: 'yellow',
        position: 'chapter-1:100',
        createdAt: expect.any(Date)
      })
    })
  })

  describe('GET /api/bookmarks/user/:userId/stats', () => {
    it('should get bookmark statistics successfully', async () => {
      const userId = 'user-123'
      const mockStats = {
        totalBookmarks: 10,
        bookmarksByColor: [
          { color: 'yellow', count: 5 },
          { color: 'green', count: 3 },
          { color: 'blue', count: 2 }
        ],
        bookmarksByContent: [
          { contentId: 'content-1', count: 6 },
          { contentId: 'content-2', count: 4 }
        ]
      }

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue([mockStats])
        })
      })

      const response = await app.request(`/api/bookmarks/user/${userId}/stats`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockStats)
    })

    it('should handle server errors', async () => {
      const userId = 'user-123'

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockRejectedValue(new Error('Database error'))
        })
      })

      const response = await app.request(`/api/bookmarks/user/${userId}/stats`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get bookmark statistics')
    })
  })

  describe('Error Handling', () => {
    it('should handle unexpected errors gracefully', async () => {
      const bookmarkData = {
        contentId: 'content-123',
        title: 'Important Section'
      }

      mockContentService.createBookmark.mockRejectedValue(new Error('Database error'))

      const response = await app.request('/api/bookmarks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(bookmarkData)
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to create bookmark')
    })

    it('should handle database connection errors', async () => {
      const contentId = 'content-123'

      mockContentService.listBookmarks.mockRejectedValue(new Error('Database connection failed'))

      const response = await app.request(`/api/bookmarks/content/${contentId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get bookmarks')
    })
  })

  describe('Edge Cases', () => {
    it('should handle very long bookmark titles', async () => {
      const bookmarkData = {
        contentId: 'content-123',
        title: 'x'.repeat(200), // Very long title
        position: 'chapter-1:100'
      }

      const mockBookmark = {
        id: 'bookmark-123',
        ...bookmarkData,
        userId: 'user-123',
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.createBookmark.mockResolvedValue(mockBookmark)

      const response = await app.request('/api/bookmarks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(bookmarkData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.title).toBe('x'.repeat(200))
    })

    it('should handle bookmarks with special characters', async () => {
      const bookmarkData = {
        contentId: 'content-123',
        title: 'Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?',
        note: 'Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?',
        position: 'chapter-1:100',
        color: 'yellow'
      }

      const mockBookmark = {
        id: 'bookmark-123',
        ...bookmarkData,
        userId: 'user-123',
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.createBookmark.mockResolvedValue(mockBookmark)

      const response = await app.request('/api/bookmarks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(bookmarkData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.title).toBe('Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?')
      expect(data.data.note).toBe('Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?')
    })

    it('should handle bookmarks without chapter ID', async () => {
      const bookmarkData = {
        contentId: 'content-123',
        position: 'chapter-1:100',
        title: 'Bookmark without chapter'
      }

      const mockBookmark = {
        id: 'bookmark-123',
        ...bookmarkData,
        userId: 'user-123',
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.createBookmark.mockResolvedValue(mockBookmark)

      const response = await app.request('/api/bookmarks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(bookmarkData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.chapterId).toBeUndefined()
      expect(data.data.position).toBe('chapter-1:100')
    })
  })
})