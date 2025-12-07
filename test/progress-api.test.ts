import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Hono } from 'hono'
import { ContentService } from '../src/services/content-service'
import { createMockUser, mockDb } from './setup'

describe('Progress API', () => {
  let app: Hono
  let mockContentService: ContentService

  beforeEach(() => {
    app = new Hono()
    
    // Mock services
    mockContentService = {
      createProgress: vi.fn(),
      updateProgress: vi.fn(),
      getProgress: vi.fn(),
      listProgress: vi.fn(),
      deleteProgress: vi.fn(),
    } as any

    // Mock context
    app.use('*', async (c, next) => {
      c.set('db', mockDb)
      await next()
    })

    // Import routes after mocking
    const { progressRoutes } = require('../src/routes/progress')
    app.route('/api/progress', progressRoutes)
  })

  describe('POST /api/progress', () => {
    it('should create progress record successfully', async () => {
      const progressData = {
        contentId: 'content-123',
        percentage: 50,
        position: 'chapter-1:100',
        timeSpent: 1200,
        wordsRead: 500,
        isCompleted: false
      }

      const mockProgress = {
        id: 'progress-123',
        ...progressData,
        userId: 'user-123',
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.createProgress.mockResolvedValue(mockProgress)

      const response = await app.request('/api/progress', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(progressData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Progress created successfully')
      expect(data.data).toEqual(mockProgress)
      expect(mockContentService.createProgress).toHaveBeenCalledWith('user-123', progressData)
    })

    it('should return 401 when no user ID provided', async () => {
      const progressData = {
        contentId: 'content-123',
        percentage: 50
      }

      const response = await app.request('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(progressData)
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return validation error for invalid input', async () => {
      const invalidData = {
        contentId: '',
        percentage: 150, // Invalid percentage
        position: ''
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = ['Content ID is required', 'Percentage must be between 0 and 100']

      mockContentService.createProgress.mockRejectedValue(validationError)

      const response = await app.request('/api/progress', {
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
      expect(data.errors).toEqual(['Content ID is required', 'Percentage must be between 0 and 100'])
    })
  })

  describe('PUT /api/progress/:contentId', () => {
    it('should update progress successfully', async () => {
      const contentId = 'content-123'
      const updateData = {
        percentage: 75,
        position: 'chapter-2:200',
        timeSpent: 2400,
        wordsRead: 1000,
        isCompleted: false
      }

      const mockProgress = {
        id: 'progress-123',
        contentId,
        ...updateData,
        userId: 'user-123',
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.updateProgress.mockResolvedValue(mockProgress)

      const response = await app.request(`/api/progress/${contentId}`, {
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
      expect(data.message).toBe('Progress updated successfully')
      expect(data.data).toEqual(mockProgress)
      expect(mockContentService.updateProgress).toHaveBeenCalledWith(contentId, 'user-123', updateData)
    })

    it('should return 401 when no user ID provided', async () => {
      const contentId = 'content-123'
      const updateData = { percentage: 75 }

      const response = await app.request(`/api/progress/${contentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return validation error for invalid input', async () => {
      const contentId = 'content-123'
      const invalidData = {
        percentage: -10, // Invalid percentage
        position: ''
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = ['Percentage must be between 0 and 100', 'Position is required']

      mockContentService.updateProgress.mockRejectedValue(validationError)

      const response = await app.request(`/api/progress/${contentId}`, {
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
      expect(data.errors).toEqual(['Percentage must be between 0 and 100', 'Position is required'])
    })
  })

  describe('GET /api/progress/:contentId', () => {
    it('should get progress by content ID successfully', async () => {
      const contentId = 'content-123'
      const mockProgress = {
        id: 'progress-123',
        contentId,
        userId: 'user-123',
        percentage: 50,
        position: 'chapter-1:100',
        timeSpent: 1200,
        wordsRead: 500,
        isCompleted: false,
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.getProgress.mockResolvedValue(mockProgress)

      const response = await app.request(`/api/progress/${contentId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockProgress)
      expect(mockContentService.getProgress).toHaveBeenCalledWith(contentId, 'user-123')
    })

    it('should return 401 when no user ID provided', async () => {
      const contentId = 'content-123'

      const response = await app.request(`/api/progress/${contentId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return 404 for non-existent progress', async () => {
      const contentId = 'content-123'

      mockContentService.getProgress.mockResolvedValue(null)

      const response = await app.request(`/api/progress/${contentId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('No progress found for this content')
    })
  })

  describe('GET /api/progress/user/:userId', () => {
    it('should list user progress successfully', async () => {
      const userId = 'user-123'
      const mockProgressList = [
        {
          id: 'progress-1',
          contentId: 'content-1',
          percentage: 50,
          timeSpent: 1200,
          isCompleted: false,
          createdAt: new Date()
        },
        {
          id: 'progress-2',
          contentId: 'content-2',
          percentage: 75,
          timeSpent: 1800,
          isCompleted: false,
          createdAt: new Date()
        }
      ]

      mockContentService.listProgress.mockResolvedValue(mockProgressList)

      const response = await app.request(`/api/progress/user/${userId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockProgressList)
      expect(mockContentService.listProgress).toHaveBeenCalledWith(userId)
    })

    it('should return empty array for user with no progress', async () => {
      const userId = 'user-123'

      mockContentService.listProgress.mockResolvedValue([])

      const response = await app.request(`/api/progress/user/${userId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual([])
    })
  })

  describe('GET /api/progress/user/:userId/stats', () => {
    it('should get reading statistics successfully', async () => {
      const userId = 'user-123'
      const mockStats = {
        totalReadingTime: 3000,
        completedContent: 2,
        currentReading: [
          { id: 'content-1', title: 'Book 1', author: 'Author 1' },
          { id: 'content-2', title: 'Book 2', author: 'Author 2' }
        ],
        readingStreak: 5
      }

      // Mock database queries
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue([mockStats])
        })
      })

      const response = await app.request(`/api/progress/user/${userId}/stats`, {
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

      const response = await app.request(`/api/progress/user/${userId}/stats`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get reading statistics')
    })
  })

  describe('GET /api/progress/chapter/:chapterId', () => {
    it('should get progress by chapter successfully', async () => {
      const chapterId = 'chapter-123'
      const mockProgress = {
        id: 'progress-123',
        chapterId,
        userId: 'user-123',
        percentage: 50,
        position: 'chapter-1:100',
        timeSpent: 1200,
        wordsRead: 500,
        isCompleted: false,
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockDb.query.progress.findFirst = vi.fn().mockResolvedValue(mockProgress)

      const response = await app.request(`/api/progress/chapter/${chapterId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockProgress)
    })

    it('should return null when no progress found', async () => {
      const chapterId = 'chapter-123'

      mockDb.query.progress.findFirst = vi.fn().mockResolvedValue(null)

      const response = await app.request(`/api/progress/chapter/${chapterId}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toBeNull()
    })
  })

  describe('POST /api/progress/:contentId/complete', () => {
    it('should mark content as completed successfully', async () => {
      const contentId = 'content-123'
      const mockProgress = {
        id: 'progress-123',
        contentId,
        userId: 'user-123',
        percentage: 100,
        isCompleted: true,
        completed: true,
        completedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.getProgress.mockResolvedValue(null)
      mockContentService.createProgress.mockResolvedValue(mockProgress)

      const response = await app.request(`/api/progress/${contentId}/complete`, {
        method: 'POST',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Content marked as completed')
      expect(data.data).toEqual(mockProgress)
      expect(mockContentService.createProgress).toHaveBeenCalledWith('user-123', {
        contentId,
        percentage: 100,
        isCompleted: true,
        timeSpent: 0,
        wordsRead: 0,
        completed: true,
        completedAt: expect.any(Date)
      })
    })

    it('should update existing progress to completed', async () => {
      const contentId = 'content-123'
      const existingProgress = {
        id: 'progress-123',
        contentId,
        userId: 'user-123',
        percentage: 50,
        isCompleted: false,
        completed: false,
        chapterId: 'chapter-1',
        position: 'chapter-1:100',
        createdAt: new Date(),
        updatedAt: new Date()
      }
      const updatedProgress = {
        ...existingProgress,
        percentage: 100,
        isCompleted: true,
        completed: true,
        completedAt: new Date()
      }

      mockContentService.getProgress.mockResolvedValue(existingProgress)
      mockContentService.updateProgress.mockResolvedValue(updatedProgress)

      const response = await app.request(`/api/progress/${contentId}/complete`, {
        method: 'POST',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Content marked as completed')
      expect(data.data).toEqual(updatedProgress)
      expect(mockContentService.updateProgress).toHaveBeenCalledWith(contentId, 'user-123', {
        ...existingProgress,
        percentage: 100,
        isCompleted: true,
        completed: true,
        completedAt: expect.any(Date),
        chapterId: 'chapter-1',
        position: 'chapter-1:100'
      })
    })
  })

  describe('DELETE /api/progress/:contentId/reset', () => {
    it('should reset progress successfully', async () => {
      const contentId = 'content-123'
      const resetProgress = {
        id: 'progress-123',
        contentId,
        userId: 'user-123',
        percentage: 0,
        position: undefined,
        timeSpent: 0,
        wordsRead: 0,
        isCompleted: false,
        completed: false,
        completedAt: undefined,
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.updateProgress.mockResolvedValue(resetProgress)

      const response = await app.request(`/api/progress/${contentId}/reset`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Progress reset successfully')
      expect(data.data).toEqual(resetProgress)
      expect(mockContentService.updateProgress).toHaveBeenCalledWith(contentId, 'user-123', {
        contentId,
        percentage: 0,
        position: undefined,
        timeSpent: 0,
        wordsRead: 0,
        isCompleted: false,
        completed: false,
        completedAt: undefined
      })
    })
  })

  describe('GET /api/progress/user/:userId/timeline', () => {
    it('should get reading timeline successfully', async () => {
      const userId = 'user-123'
      const mockProgressRecords = [
        {
          id: 'progress-1',
          contentId: 'content-1',
          percentage: 50,
          lastReadAt: new Date('2024-01-01'),
          content: { id: 'content-1', title: 'Book 1', author: 'Author 1' }
        },
        {
          id: 'progress-2',
          contentId: 'content-2',
          percentage: 75,
          lastReadAt: new Date('2024-01-01'),
          content: { id: 'content-2', title: 'Book 2', author: 'Author 2' }
        }
      ]
      const expectedTimeline = {
        'Jan 01 2024': [
          {
            ...mockProgressRecords[0],
            content: mockProgressRecords[0].content
          },
          {
            ...mockProgressRecords[1],
            content: mockProgressRecords[1].content
          }
        ]
      }

      mockDb.query.progress.findMany = vi.fn().mockResolvedValue(mockProgressRecords)

      const response = await app.request(`/api/progress/user/${userId}/timeline`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(expectedTimeline)
    })
  })

  describe('Error Handling', () => {
    it('should handle unexpected errors gracefully', async () => {
      const progressData = {
        contentId: 'content-123',
        percentage: 50
      }

      mockContentService.createProgress.mockRejectedValue(new Error('Database error'))

      const response = await app.request('/api/progress', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(progressData)
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to create progress')
    })

    it('should handle database connection errors', async () => {
      const userId = 'user-123'

      mockContentService.listProgress.mockRejectedValue(new Error('Database connection failed'))

      const response = await app.request(`/api/progress/user/${userId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get progress')
    })
  })

  describe('Edge Cases', () => {
    it('should handle very large progress values', async () => {
      const progressData = {
        contentId: 'content-123',
        percentage: 99.99,
        timeSpent: 999999,
        wordsRead: 999999
      }

      const mockProgress = {
        id: 'progress-123',
        ...progressData,
        userId: 'user-123',
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.createProgress.mockResolvedValue(mockProgress)

      const response = await app.request('/api/progress', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(progressData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.percentage).toBe(99.99)
    })

    it('should handle progress with special characters in position', async () => {
      const progressData = {
        contentId: 'content-123',
        percentage: 50,
        position: 'chapter-1:100#special-chars!@#$%'
      }

      const mockProgress = {
        id: 'progress-123',
        ...progressData,
        userId: 'user-123',
        createdAt: new Date(),
        updatedAt: new Date()
      }

      mockContentService.createProgress.mockResolvedValue(mockProgress)

      const response = await app.request('/api/progress', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(progressData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.position).toBe('chapter-1:100#special-chars!@#$%')
    })
  })
})