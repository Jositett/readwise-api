import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Hono } from 'hono'
import { ContentService } from '../src/services/content-service'
import { createMockUser, mockDb } from './setup'

describe('Chapters API', () => {
  let app: Hono
  let mockContentService: ContentService

  beforeEach(() => {
    app = new Hono()
    
    // Mock services
    mockContentService = {
      createChapter: vi.fn(),
      getChapterById: vi.fn(),
      updateChapter: vi.fn(),
      deleteChapter: vi.fn(),
      listChapters: vi.fn(),
    } as any

    // Mock context - preserve the working mockDb structure
    app.use('*', async (c, next) => {
      c.set('db', mockDb)
      await next()
    })

    // Import routes after mocking
    const { chapterRoutes } = require('../src/routes/chapters')
    app.route('/api/chapters', chapterRoutes)
  })

  describe('POST /api/chapters', () => {
    it('should create chapter successfully', async () => {
      const chapterData = {
        contentId: 'content-123',
        title: 'Chapter 1',
        content: 'Chapter content here',
        order: 1,
        isFree: true,
        level: 1
      }

      const mockChapter = {
        id: 'chapter-123',
        ...chapterData,
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.createChapter.mockResolvedValue(mockChapter)

      const response = await app.request('/api/chapters', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(chapterData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Chapter created successfully')
      expect(data.data).toEqual(mockChapter)
      expect(mockContentService.createChapter).toHaveBeenCalledWith(chapterData.contentId, chapterData)
    })

    it('should return 401 when no user ID provided', async () => {
      const chapterData = {
        contentId: 'content-123',
        title: 'Chapter 1',
        content: 'Chapter content here',
        order: 1
      }

      const response = await app.request('/api/chapters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(chapterData)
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
        content: '',
        order: 0 // Invalid order
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = [
        'Content ID is required',
        'Title is required',
        'Content is required',
        'Order must be a positive integer'
      ]

      mockContentService.createChapter.mockRejectedValue(validationError)

      const response = await app.request('/api/chapters', {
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
        'Content is required',
        'Order must be a positive integer'
      ])
    })

    it('should return 404 for non-existent content', async () => {
      const chapterData = {
        contentId: 'non-existent-content',
        title: 'Chapter 1',
        content: 'Chapter content here',
        order: 1
      }

      const notFoundError = new Error('Content not found')
      notFoundError.name = 'ContentNotFoundError'

      mockContentService.createChapter.mockRejectedValue(notFoundError)

      const response = await app.request('/api/chapters', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(chapterData)
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Content not found')
    })
  })

  describe('GET /api/chapters/:chapterId', () => {
    it('should get chapter by ID successfully', async () => {
      const chapterId = 'chapter-123'
      const mockChapter = {
        id: chapterId,
        contentId: 'content-123',
        title: 'Chapter 1',
        content: 'Chapter content here',
        order: 1,
        isFree: true,
        level: 1,
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.getChapterById.mockResolvedValue(mockChapter)

      const response = await app.request(`/api/chapters/${chapterId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockChapter)
      expect(mockContentService.getChapterById).toHaveBeenCalledWith(chapterId)
    })

    it('should return 404 for non-existent chapter', async () => {
      const chapterId = 'non-existent-chapter'

      mockContentService.getChapterById.mockResolvedValue(null)

      const response = await app.request(`/api/chapters/${chapterId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Chapter not found')
    })
  })

  describe('PUT /api/chapters/:chapterId', () => {
    it('should update chapter successfully', async () => {
      const chapterId = 'chapter-123'
      const updateData = {
        title: 'Updated Chapter Title',
        content: 'Updated chapter content',
        order: 2,
        isFree: false,
        level: 2
      }

      const mockChapter = {
        id: chapterId,
        contentId: 'content-123',
        ...updateData,
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.updateChapter.mockResolvedValue(mockChapter)

      const response = await app.request(`/api/chapters/${chapterId}`, {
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
      expect(data.message).toBe('Chapter updated successfully')
      expect(data.data).toEqual(mockChapter)
      expect(mockContentService.updateChapter).toHaveBeenCalledWith(chapterId, updateData)
    })

    it('should return 404 for non-existent chapter', async () => {
      const chapterId = 'non-existent-chapter'
      const updateData = { title: 'Updated Title' }

      const notFoundError = new Error('Chapter not found')
      notFoundError.name = 'NotFoundError'

      mockContentService.updateChapter.mockRejectedValue(notFoundError)

      const response = await app.request(`/api/chapters/${chapterId}`, {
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
      expect(data.message).toBe('Chapter not found')
    })

    it('should return validation error for invalid input', async () => {
      const chapterId = 'chapter-123'
      const invalidData = {
        title: '',
        order: -1 // Invalid order
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = [
        'Title is required',
        'Order must be a positive integer'
      ]

      mockContentService.updateChapter.mockRejectedValue(validationError)

      const response = await app.request(`/api/chapters/${chapterId}`, {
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
        'Title is required',
        'Order must be a positive integer'
      ])
    })
  })

  describe('DELETE /api/chapters/:chapterId', () => {
    it('should delete chapter successfully', async () => {
      const chapterId = 'chapter-123'

      mockContentService.deleteChapter.mockResolvedValue(undefined)

      const response = await app.request(`/api/chapters/${chapterId}`, {
        method: 'DELETE'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Chapter deleted successfully')
      expect(mockContentService.deleteChapter).toHaveBeenCalledWith(chapterId)
    })

    it('should handle server errors', async () => {
      const chapterId = 'chapter-123'

      mockContentService.deleteChapter.mockRejectedValue(new Error('Database error'))

      const response = await app.request(`/api/chapters/${chapterId}`, {
        method: 'DELETE'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to delete chapter')
    })
  })

  describe('GET /api/chapters/content/:contentId', () => {
    it('should get chapters for content successfully', async () => {
      const contentId = 'content-123'
      const mockChapters = [
        {
          id: 'chapter-1',
          contentId,
          title: 'Chapter 1',
          order: 1,
          isFree: true,
          level: 1,
          createdAt: new Date()
        },
        {
          id: 'chapter-2',
          contentId,
          title: 'Chapter 2',
          order: 2,
          isFree: false,
          level: 2,
          createdAt: new Date()
        }
      ]

      mockContentService.listChapters.mockResolvedValue(mockChapters)

      const response = await app.request(`/api/chapters/content/${contentId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockChapters)
      expect(mockContentService.listChapters).toHaveBeenCalledWith(contentId)
    })

    it('should return empty array for content with no chapters', async () => {
      const contentId = 'content-123'

      mockContentService.listChapters.mockResolvedValue([])

      const response = await app.request(`/api/chapters/content/${contentId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual([])
    })
  })

  describe('GET /api/chapters/:chapterId/content', () => {
    it('should get chapter content successfully', async () => {
      const chapterId = 'chapter-123'
      const mockChapter = {
        id: chapterId,
        contentId: 'content-123',
        title: 'Chapter 1',
        content: 'This is the chapter content',
        order: 1,
        isFree: true,
        level: 1,
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue([mockChapter])
        })
      })

      const response = await app.request(`/api/chapters/${chapterId}/content`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual({
        ...mockChapter,
        text: mockChapter.content
      })
    })

    it('should return 404 for non-existent chapter', async () => {
      const chapterId = 'non-existent-chapter'

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue([])
        })
      })

      const response = await app.request(`/api/chapters/${chapterId}/content`, {
        method: 'GET'
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Chapter not found')
    })
  })

  describe('GET /api/chapters/:chapterId/highlights', () => {
    it('should get chapter highlights successfully', async () => {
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

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue(mockHighlights)
          })
        })
      })

      const response = await app.request(`/api/chapters/${chapterId}/highlights`, {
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

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue([])
          })
        })
      })

      const response = await app.request(`/api/chapters/${chapterId}/highlights`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual([])
    })
  })

  describe('GET /api/chapters/:chapterId/bookmarks', () => {
    it('should get chapter bookmarks successfully', async () => {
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

      const response = await app.request(`/api/chapters/${chapterId}/bookmarks`, {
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

      const response = await app.request(`/api/chapters/${chapterId}/bookmarks`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual([])
    })
  })

  describe('GET /api/chapters/:chapterId/progress', () => {
    it('should get chapter progress successfully', async () => {
      const chapterId = 'chapter-123'
      const mockProgress = [
        {
          id: 'progress-1',
          chapterId,
          userId: 'user-123',
          percentage: 50,
          position: 'chapter-1:100',
          createdAt: new Date()
        }
      ]

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue(mockProgress)
        })
      })

      const response = await app.request(`/api/chapters/${chapterId}/progress`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockProgress)
    })

    it('should return empty array for chapter with no progress', async () => {
      const chapterId = 'chapter-123'

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue([])
        })
      })

      const response = await app.request(`/api/chapters/${chapterId}/progress`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual([])
    })
  })

  describe('POST /api/chapters/:chapterId/progress', () => {
    it('should update chapter progress successfully', async () => {
      const chapterId = 'chapter-123'
      const progressData = {
        percentage: 75,
        position: 'chapter-1:200',
        timeSpent: 1200,
        wordsRead: 500
      }

      const mockProgress = {
        id: 'progress-123',
        contentId: 'content-123',
        chapterId,
        ...progressData,
        userId: 'user-123',
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue([{
            contentId: 'content-123'
          }])
        })
      })

      mockContentService.updateProgress.mockResolvedValue(mockProgress)

      const response = await app.request(`/api/chapters/${chapterId}/progress`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(progressData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Progress updated successfully')
      expect(data.data).toEqual(mockProgress)
      expect(mockContentService.updateProgress).toHaveBeenCalledWith('content-123', 'user-123', {
        ...progressData,
        contentId: 'content-123',
        chapterId
      })
    })

    it('should return 404 for non-existent chapter', async () => {
      const chapterId = 'non-existent-chapter'
      const progressData = { percentage: 75 }

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue([])
        })
      })

      const response = await app.request(`/api/chapters/${chapterId}/progress`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(progressData)
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Chapter not found')
    })
  })

  describe('Error Handling', () => {
    it('should handle unexpected errors gracefully', async () => {
      const chapterData = {
        contentId: 'content-123',
        title: 'Chapter 1',
        content: 'Chapter content here',
        order: 1
      }

      mockContentService.createChapter.mockRejectedValue(new Error('Database error'))

      const response = await app.request('/api/chapters', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(chapterData)
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to create chapter')
    })

    it('should handle database connection errors', async () => {
      const contentId = 'content-123'

      mockContentService.listChapters.mockRejectedValue(new Error('Database connection failed'))

      const response = await app.request(`/api/chapters/content/${contentId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get chapters')
    })
  })

  describe('Edge Cases', () => {
    it('should handle very long chapter titles', async () => {
      const chapterData = {
        contentId: 'content-123',
        title: 'x'.repeat(200), // Very long title
        content: 'Chapter content',
        order: 1
      }

      const mockChapter = {
        id: 'chapter-123',
        ...chapterData,
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.createChapter.mockResolvedValue(mockChapter)

      const response = await app.request('/api/chapters', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(chapterData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.title).toBe('x'.repeat(200))
    })

    it('should handle chapters with special characters', async () => {
      const chapterData = {
        contentId: 'content-123',
        title: 'Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?',
        content: 'Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?',
        order: 1
      }

      const mockChapter = {
        id: 'chapter-123',
        ...chapterData,
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.createChapter.mockResolvedValue(mockChapter)

      const response = await app.request('/api/chapters', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(chapterData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.title).toBe('Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?')
      expect(data.data.content).toBe('Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?')
    })

    it('should handle chapters with very high order numbers', async () => {
      const chapterData = {
        contentId: 'content-123',
        title: 'Chapter 1000',
        content: 'Chapter content',
        order: 999999
      }

      const mockChapter = {
        id: 'chapter-123',
        ...chapterData,
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.createChapter.mockResolvedValue(mockChapter)

      const response = await app.request('/api/chapters', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(chapterData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.order).toBe(999999)
    })
  })
})