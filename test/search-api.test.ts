import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Hono } from 'hono'
import { SearchService } from '../src/services/search-service'
import { createMockUser, createMockContent, mockDb } from './setup'

describe('Search API', () => {
  let app: Hono
  let mockSearchService: SearchService

  beforeEach(() => {
    app = new Hono()
    
    // Mock services
    mockSearchService = {
      search: vi.fn(),
      getSearchSuggestions: vi.fn(),
      indexContent: vi.fn(),
      deleteFromIndex: vi.fn(),
      reindexAll: vi.fn(),
      database: mockDb
    } as any

    // Mock context
    app.use('*', async (c, next) => {
      c.set('db', mockDb)
      await next()
    })

    // Import routes after mocking
    const { searchRoutes } = require('../src/routes/search')
    app.route('/api/search', searchRoutes)
  })

  describe('GET /api/search', () => {
    it('should search content successfully', async () => {
      const query = 'test query'
      const mockResults = {
        items: [
          {
            id: 'content-1',
            title: 'Test Content 1',
            author: 'Author 1',
            description: 'Description 1',
            score: 0.9
          },
          {
            id: 'content-2',
            title: 'Test Content 2',
            author: 'Author 2',
            description: 'Description 2',
            score: 0.8
          }
        ],
        total: 2
      }

      mockSearchService.search.mockResolvedValue(mockResults.items)

      const response = await app.request(`/api/search?q=${encodeURIComponent(query)}&limit=10`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockResults.items)
      expect(data.meta.total).toBe(2)
      expect(mockSearchService.search).toHaveBeenCalledWith({
        query,
        type: 'all',
        userId: undefined,
        contentId: undefined,
        limit: 10,
        offset: 0,
        sortBy: 'relevance',
        sortOrder: 'desc'
      })
    })

    it('should use default limit when not provided', async () => {
      const query = 'test query'
      const mockResults = { items: [], total: 0 }

      mockSearchService.search.mockResolvedValue(mockResults.items)

      const response = await app.request(`/api/search?q=${encodeURIComponent(query)}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      expect(mockSearchService.search).toHaveBeenCalledWith({
        query,
        type: 'all',
        userId: undefined,
        contentId: undefined,
        limit: undefined,
        offset: 0,
        sortBy: 'relevance',
        sortOrder: 'desc'
      })
    })

    it('should return 400 when no query provided', async () => {
      const response = await app.request('/api/search', {
        method: 'GET'
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toContain('Search query must be at least 2 characters')
    })

    it('should handle server errors', async () => {
      const query = 'test query'

      mockSearchService.search.mockRejectedValue(new Error('Search engine error'))

      const response = await app.request(`/api/search?q=${encodeURIComponent(query)}`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toContain('Search failed')
    })
  })

  describe('GET /api/search/suggestions', () => {
    it('should get search suggestions successfully', async () => {
      const query = 'test'
      const mockSuggestions = [
        { suggestion: 'test content', score: 0.9 },
        { suggestion: 'test author', score: 0.8 },
        { suggestion: 'test book', score: 0.7 }
      ]

      mockSearchService.getSearchSuggestions.mockResolvedValue(mockSuggestions)

      const response = await app.request(`/api/search/suggestions?q=${encodeURIComponent(query)}&limit=5`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockSuggestions)
      expect(mockSearchService.getSearchSuggestions).toHaveBeenCalledWith(query, 5)
    })

    it('should use default limit when not provided', async () => {
      const query = 'test'
      const mockSuggestions = []

      mockSearchService.getSearchSuggestions.mockResolvedValue(mockSuggestions)

      const response = await app.request(`/api/search/suggestions?q=${encodeURIComponent(query)}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      expect(mockSearchService.getSearchSuggestions).toHaveBeenCalledWith(query, undefined)
    })

    it('should return 400 when no query provided', async () => {
      const response = await app.request('/api/search/suggestions', {
        method: 'GET'
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toContain('Search query must be at least 2 characters')
    })

    it('should handle server errors', async () => {
      const query = 'test'

      mockSearchService.getSearchSuggestions.mockRejectedValue(new Error('Search engine error'))

      const response = await app.request(`/api/search/suggestions?q=${encodeURIComponent(query)}`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toContain('Failed to get search suggestions')
    })
  })

  describe('GET /api/search/stats', () => {
    it('should get search statistics successfully', async () => {
      mockSearchService.database.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({ count: 5 })
          })
        })
      })

      const response = await app.request('/api/search/stats', {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual({
        contentCount: 5,
        chapterCount: 5,
        highlightCount: 5,
        bookmarkCount: 5
      })
    })

    it('should handle server errors', async () => {
      mockSearchService.database.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockRejectedValue(new Error('Database error'))
          })
        })
      })

      const response = await app.request('/api/search/stats', {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toContain('Failed to get search statistics')
    })
  })

  describe('POST /api/search/reindex', () => {
    it('should rebuild search index successfully', async () => {
      mockSearchService.reindexAll.mockResolvedValue(undefined)

      const response = await app.request('/api/search/reindex', {
        method: 'POST'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Search index rebuild completed successfully')
      expect(mockSearchService.reindexAll).toHaveBeenCalled()
    })

    it('should handle server errors', async () => {
      mockSearchService.reindexAll.mockRejectedValue(new Error('Indexing failed'))

      const response = await app.request('/api/search/reindex', {
        method: 'POST'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toContain('Failed to rebuild index')
    })
  })

  describe('DELETE /api/search/:contentId', () => {
    it('should delete from index successfully', async () => {
      const contentId = 'content-123'

      mockSearchService.deleteFromIndex.mockResolvedValue(undefined)

      const response = await app.request(`/api/search/${contentId}`, {
        method: 'DELETE'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Content removed from search index successfully')
      expect(mockSearchService.deleteFromIndex).toHaveBeenCalledWith(contentId)
    })

    it('should handle server errors', async () => {
      const contentId = 'content-123'

      mockSearchService.deleteFromIndex.mockRejectedValue(new Error('Index deletion failed'))

      const response = await app.request(`/api/search/${contentId}`, {
        method: 'DELETE'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toContain('Failed to delete from index')
    })
  })

  describe('Error Handling', () => {
    it('should handle unexpected errors gracefully', async () => {
      const query = 'test query'

      mockSearchService.search.mockRejectedValue(new Error('Unexpected error'))

      const response = await app.request(`/api/search?q=${encodeURIComponent(query)}`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toContain('Search failed')
    })

    it('should handle database connection errors', async () => {
      const query = 'test query'

      mockSearchService.search.mockRejectedValue(new Error('Database connection failed'))

      const response = await app.request(`/api/search?q=${encodeURIComponent(query)}`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toContain('Search failed')
    })
  })

  describe('Edge Cases', () => {
    it('should handle very long search queries', async () => {
      const query = 'x'.repeat(1000) // Very long query
      const mockResults = []

      mockSearchService.search.mockResolvedValue(mockResults)

      const response = await app.request(`/api/search?q=${encodeURIComponent(query)}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockResults)
    })

    it('should handle special characters in search queries', async () => {
      const query = 'Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?'
      const mockResults = []

      mockSearchService.search.mockResolvedValue(mockResults)

      const response = await app.request(`/api/search?q=${encodeURIComponent(query)}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockResults)
      expect(data.query).toBe(query)
    })

    it('should handle empty search results', async () => {
      const query = 'non-existent-query'
      const mockResults: any[] = []

      mockSearchService.search.mockResolvedValue(mockResults)

      const response = await app.request(`/api/search?q=${encodeURIComponent(query)}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual([])
      expect(data.query).toBe(query)
    })

    it('should handle very large result sets', async () => {
      const query = 'popular-query'
      const mockResults = Array.from({ length: 1000 }, (_, i) => ({
        id: `content-${i}`,
        title: `Content ${i}`,
        author: `Author ${i}`,
        score: Math.random()
      }))

      mockSearchService.search.mockResolvedValue(mockResults)

      const response = await app.request(`/api/search?q=${encodeURIComponent(query)}&limit=1000`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toHaveLength(1000)
      expect(data.query).toBe(query)
    })

    it('should handle invalid filter values in advanced search', async () => {
      const query = 'test query'
      const mockResults = []

      mockSearchService.advancedSearch.mockResolvedValue(mockResults)

      const response = await app.request(`/api/search/advanced?q=${encodeURIComponent(query)}&minRating=invalid&maxPrice=invalid`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockResults)
    })
  })

  describe('Performance Tests', () => {
    it('should handle concurrent search requests', async () => {
      const query = 'concurrent-query'
      const mockResults = []

      mockSearchService.search.mockResolvedValue(mockResults)

      const requests = Array.from({ length: 10 }, () =>
        app.request(`/api/search?q=${encodeURIComponent(query)}`, {
          method: 'GET',
          headers: { 'X-User-Id': 'user-123' }
        })
      )

      const responses = await Promise.all(requests)

      responses.forEach(response => {
        expect(response.status).toBe(200)
      })

      const data = await responses[0].json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockResults)
    })

    it('should handle large filter objects in advanced search', async () => {
      const query = 'test query'
      const largeFilters = {
        type: 'book',
        author: 'test author',
        tags: Array.from({ length: 100 }, (_, i) => `tag-${i}`),
        categories: Array.from({ length: 50 }, (_, i) => `category-${i}`),
        languages: ['en', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'zh', 'ja', 'ko']
      }
      const mockResults = []

      mockSearchService.advancedSearch.mockResolvedValue(mockResults)

      const response = await app.request(`/api/search/advanced?q=${encodeURIComponent(query)}&type=${largeFilters.type}&author=${encodeURIComponent(largeFilters.author)}`, {
        method: 'GET',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockResults)
    })
  })
})