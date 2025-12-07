import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import { Hono } from 'hono'
import { performance } from 'perf_hooks'

describe('Performance Benchmarks', () => {
  let app: Hono
  let testResults: any[] = []

  beforeAll(async () => {
    const { app: mainApp } = await import('../src/index')
    app = mainApp
  })

  afterAll(() => {
    // Generate performance report
    console.log('\n=== PERFORMANCE BENCHMARK REPORT ===')
    testResults.forEach(result => {
      console.log(`${result.test}: ${result.time}ms (${result.opsPerSecond} ops/sec)`)
    })
  })

  beforeEach(() => {
    testResults = []
  })

  const measurePerformance = async (testName: string, testFn: () => Promise<void>, iterations: number = 100) => {
    const startTime = performance.now()
    
    const promises = Array.from({ length: iterations }, () => testFn())
    await Promise.all(promises)
    
    const endTime = performance.now()
    const totalTime = endTime - startTime
    const avgTime = totalTime / iterations
    const opsPerSecond = Math.round(1000 / avgTime)
    
    testResults.push({
      test: testName,
      iterations,
      totalTime,
      avgTime,
      opsPerSecond
    })
    
    return {
      totalTime,
      avgTime,
      opsPerSecond
    }
  }

  describe('Authentication Performance', () => {
    it('should handle user registration within acceptable time', async () => {
      const result = await measurePerformance('User Registration', async () => {
        const userData = {
          username: `perfuser${Math.random()}`,
          email: `perf${Math.random()}@example.com`,
          password: 'TestPassword123!',
          fullName: 'Performance Test User'
        }

        const response = await app.request('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(userData)
        })

        expect(response.status).toBe(201)
      }, 50)

      expect(result.avgTime).toBeLessThan(500) // Should complete in under 500ms on average
      expect(result.opsPerSecond).toBeGreaterThan(2) // Should handle at least 2 operations per second
    })

    it('should handle user login within acceptable time', async () => {
      // First register a user
      const userData = {
        username: `loginperfuser${Math.random()}`,
        email: `loginperf${Math.random()}@example.com`,
        password: 'TestPassword123!',
        fullName: 'Login Performance Test User'
      }

      const registerResponse = await app.request('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      const accessToken = registerData.data.tokens.accessToken

      const result = await measurePerformance('User Login', async () => {
        const response = await app.request('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: userData.email,
            password: userData.password
          })
        })

        expect(response.status).toBe(200)
      }, 100)

      expect(result.avgTime).toBeLessThan(300) // Should complete in under 300ms on average
      expect(result.opsPerSecond).toBeGreaterThan(3) // Should handle at least 3 operations per second
    })

    it('should handle token refresh within acceptable time', async () => {
      // Register and login to get tokens
      const userData = {
        username: `refreshtest${Math.random()}`,
        email: `refreshtest${Math.random()}@example.com`,
        password: 'TestPassword123!',
        fullName: 'Refresh Test User'
      }

      const registerResponse = await app.request('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      const refreshToken = registerData.data.tokens.refreshToken

      const result = await measurePerformance('Token Refresh', async () => {
        const response = await app.request('/api/auth/refresh', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${refreshToken}` }
        })

        expect(response.status).toBe(200)
      }, 50)

      expect(result.avgTime).toBeLessThan(200) // Should complete in under 200ms on average
      expect(result.opsPerSecond).toBeGreaterThan(5) // Should handle at least 5 operations per second
    })
  })

  describe('Content Management Performance', () => {
    let accessToken: string

    beforeEach(async () => {
      const userData = {
        username: `contentperf${Math.random()}`,
        email: `contentperf${Math.random()}@example.com`,
        password: 'TestPassword123!',
        fullName: 'Content Performance User'
      }

      const registerResponse = await app.request('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      accessToken = registerData.data.tokens.accessToken
    })

    it('should handle content creation within acceptable time', async () => {
      const result = await measurePerformance('Content Creation', async () => {
        const contentData = {
          title: `Performance Test Content ${Math.random()}`,
          description: 'Performance test description',
          author: 'Performance Test Author',
          isPublic: true,
          isPremium: false
        }

        const response = await app.request('/api/content', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify(contentData)
        })

        expect(response.status).toBe(201)
      }, 50)

      expect(result.avgTime).toBeLessThan(400) // Should complete in under 400ms on average
      expect(result.opsPerSecond).toBeGreaterThan(2.5) // Should handle at least 2.5 operations per second
    })

    it('should handle content retrieval within acceptable time', async () => {
      // Create a content item first
      const contentData = {
        title: 'Performance Test Content',
        description: 'Performance test description',
        author: 'Performance Test Author'
      }

      const createResponse = await app.request('/api/content', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify(contentData)
      })

      const createData = await createResponse.json()
      const contentId = createData.data.id

      const result = await measurePerformance('Content Retrieval', async () => {
        const response = await app.request(`/api/content/${contentId}`, {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${accessToken}` }
        })

        expect(response.status).toBe(200)
      }, 100)

      expect(result.avgTime).toBeLessThan(150) // Should complete in under 150ms on average
      expect(result.opsPerSecond).toBeGreaterThan(6) // Should handle at least 6 operations per second
    })

    it('should handle content search within acceptable time', async () => {
      // Create multiple content items for search
      const contentPromises = Array.from({ length: 20 }, (_, i) =>
        app.request('/api/content', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            title: `Search Test Content ${i}`,
            description: `Search test description ${i}`,
            author: `Author ${i}`
          })
        })
      )

      await Promise.all(contentPromises)

      const result = await measurePerformance('Content Search', async () => {
        const response = await app.request('/api/content/search?q=Search Test', {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${accessToken}` }
        })

        expect(response.status).toBe(200)
      }, 50)

      expect(result.avgTime).toBeLessThan(300) // Should complete in under 300ms on average
      expect(result.opsPerSecond).toBeGreaterThan(3) // Should handle at least 3 operations per second
    })

    it('should handle content listing with pagination within acceptable time', async () => {
      // Create multiple content items
      const contentPromises = Array.from({ length: 50 }, (_, i) =>
        app.request('/api/content', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            title: `List Test Content ${i}`,
            description: `List test description ${i}`,
            author: `Author ${i}`
          })
        })
      )

      await Promise.all(contentPromises)

      const result = await measurePerformance('Content Listing', async () => {
        const response = await app.request('/api/content?limit=10&offset=0', {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${accessToken}` }
        })

        expect(response.status).toBe(200)
      }, 30)

      expect(result.avgTime).toBeLessThan(250) // Should complete in under 250ms on average
      expect(result.opsPerSecond).toBeGreaterThan(4) // Should handle at least 4 operations per second
    })
  })

  describe('Reading Progress Performance', () => {
    let accessToken: string
    let contentId: string

    beforeEach(async () => {
      // Register user and create content
      const userData = {
        username: `progressperf${Math.random()}`,
        email: `progressperf${Math.random()}@example.com`,
        password: 'TestPassword123!',
        fullName: 'Progress Performance User'
      }

      const registerResponse = await app.request('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      accessToken = registerData.data.tokens.accessToken

      const contentResponse = await app.request('/api/content', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          title: 'Progress Test Content',
          description: 'Progress test description',
          author: 'Progress Test Author'
        })
      })

      const contentData = await contentResponse.json()
      contentId = contentData.data.id
    })

    it('should handle progress creation within acceptable time', async () => {
      const result = await measurePerformance('Progress Creation', async () => {
        const progressData = {
          contentId,
          percentage: Math.floor(Math.random() * 100),
          position: `chapter-1:${Math.floor(Math.random() * 1000)}`,
          timeSpent: Math.floor(Math.random() * 3600),
          wordsRead: Math.floor(Math.random() * 1000)
        }

        const response = await app.request('/api/progress', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify(progressData)
        })

        expect(response.status).toBe(201)
      }, 50)

      expect(result.avgTime).toBeLessThan(300) // Should complete in under 300ms on average
      expect(result.opsPerSecond).toBeGreaterThan(3) // Should handle at least 3 operations per second
    })

    it('should handle progress updates within acceptable time', async () => {
      // Create initial progress
      const initialProgressResponse = await app.request('/api/progress', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          contentId,
          percentage: 0,
          position: 'chapter-1:0',
          timeSpent: 0,
          wordsRead: 0
        })
      })

      const initialProgressData = await initialProgressResponse.json()

      const result = await measurePerformance('Progress Updates', async () => {
        const updateData = {
          percentage: Math.floor(Math.random() * 100),
          position: `chapter-1:${Math.floor(Math.random() * 1000)}`,
          timeSpent: Math.floor(Math.random() * 3600),
          wordsRead: Math.floor(Math.random() * 1000)
        }

        const response = await app.request(`/api/progress/${contentId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify(updateData)
        })

        expect(response.status).toBe(200)
      }, 50)

      expect(result.avgTime).toBeLessThan(250) // Should complete in under 250ms on average
      expect(result.opsPerSecond).toBeGreaterThan(4) // Should handle at least 4 operations per second
    })

    it('should handle progress retrieval within acceptable time', async () => {
      // Create multiple progress records
      const progressPromises = Array.from({ length: 10 }, (_, i) =>
        app.request('/api/progress', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            contentId,
            percentage: (i + 1) * 10,
            position: `chapter-1:${(i + 1) * 100}`,
            timeSpent: (i + 1) * 300,
            wordsRead: (i + 1) * 500
          })
        })
      )

      await Promise.all(progressPromises)

      const result = await measurePerformance('Progress Retrieval', async () => {
        const response = await app.request(`/api/progress/user/${registerData.data.user.id}`, {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${accessToken}` }
        })

        expect(response.status).toBe(200)
      }, 50)

      expect(result.avgTime).toBeLessThan(200) // Should complete in under 200ms on average
      expect(result.opsPerSecond).toBeGreaterThan(5) // Should handle at least 5 operations per second
    })
  })

  describe('Highlights and Bookmarks Performance', () => {
    let accessToken: string
    let contentId: string

    beforeEach(async () => {
      // Register user and create content
      const userData = {
        username: `interactionperf${Math.random()}`,
        email: `interactionperf${Math.random()}@example.com`,
        password: 'TestPassword123!',
        fullName: 'Interaction Performance User'
      }

      const registerResponse = await app.request('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      accessToken = registerData.data.tokens.accessToken

      const contentResponse = await app.request('/api/content', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          title: 'Interaction Test Content',
          description: 'Interaction test description',
          author: 'Interaction Test Author'
        })
      })

      const contentData = await contentResponse.json()
      contentId = contentData.data.id
    })

    it('should handle highlight creation within acceptable time', async () => {
      const result = await measurePerformance('Highlight Creation', async () => {
        const highlightData = {
          contentId,
          text: `Highlight text ${Math.random()}`,
          startPosition: Math.floor(Math.random() * 1000),
          endPosition: Math.floor(Math.random() * 1000) + 100,
          color: 'yellow',
          note: `Highlight note ${Math.random()}`
        }

        const response = await app.request('/api/highlights', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify(highlightData)
        })

        expect(response.status).toBe(201)
      }, 30)

      expect(result.avgTime).toBeLessThan(350) // Should complete in under 350ms on average
      expect(result.opsPerSecond).toBeGreaterThan(2.5) // Should handle at least 2.5 operations per second
    })

    it('should handle bookmark creation within acceptable time', async () => {
      const result = await measurePerformance('Bookmark Creation', async () => {
        const bookmarkData = {
          contentId,
          position: `chapter-1:${Math.floor(Math.random() * 1000)}`,
          title: `Bookmark ${Math.random()}`,
          note: `Bookmark note ${Math.random()}`,
          color: 'blue'
        }

        const response = await app.request('/api/bookmarks', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify(bookmarkData)
        })

        expect(response.status).toBe(201)
      }, 30)

      expect(result.avgTime).toBeLessThan(300) // Should complete in under 300ms on average
      expect(result.opsPerSecond).toBeGreaterThan(3) // Should handle at least 3 operations per second
    })

    it('should handle bulk highlight operations within acceptable time', async () => {
      const result = await measurePerformance('Bulk Highlight Operations', async () => {
        const bulkData = {
          highlights: Array.from({ length: 5 }, (_, i) => ({
            contentId,
            text: `Bulk highlight ${i}`,
            startPosition: i * 100,
            endPosition: i * 100 + 50,
            color: 'yellow'
          }))
        }

        const response = await app.request('/api/highlights/bulk', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify(bulkData)
        })

        expect(response.status).toBe(201)
      }, 20)

      expect(result.avgTime).toBeLessThan(800) // Should complete in under 800ms on average for 5 highlights
      expect(result.opsPerSecond).toBeGreaterThan(6) // Should handle at least 6 operations per second
    })
  })

  describe('File Upload Performance', () => {
    let accessToken: string

    beforeEach(async () => {
      const userData = {
        username: `uploadperf${Math.random()}`,
        email: `uploadperf${Math.random()}@example.com`,
        password: 'TestPassword123!',
        fullName: 'Upload Performance User'
      }

      const registerResponse = await app.request('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      accessToken = registerData.data.tokens.accessToken
    })

    it('should handle presigned URL generation within acceptable time', async () => {
      const result = await measurePerformance('Presigned URL Generation', async () => {
        const uploadData = {
          fileName: 'test.epub',
          fileType: 'epub',
          fileSize: 1024000
        }

        const response = await app.request('/api/upload/presigned-url', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify(uploadData)
        })

        expect(response.status).toBe(200)
      }, 30)

      expect(result.avgTime).toBeLessThan(200) // Should complete in under 200ms on average
      expect(result.opsPerSecond).toBeGreaterThan(5) // Should handle at least 5 operations per second
    })
  })

  describe('Admin Operations Performance', () => {
    let adminAccessToken: string

    beforeEach(async () => {
      const userData = {
        username: `adminperf${Math.random()}`,
        email: `adminperf${Math.random()}@example.com`,
        password: 'TestPassword123!',
        fullName: 'Admin Performance User'
      }

      const registerResponse = await app.request('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      adminAccessToken = registerData.data.tokens.accessToken
    })

    it('should handle user listing within acceptable time', async () => {
      // Create multiple users for listing
      const userPromises = Array.from({ length: 20 }, (_, i) =>
        app.request('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: `listuser${i}`,
            email: `listuser${i}@example.com`,
            password: 'TestPassword123!',
            fullName: `List User ${i}`
          })
        })
      )

      await Promise.all(userPromises)

      const result = await measurePerformance('User Listing', async () => {
        const response = await app.request('/api/admin/users?limit=10', {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${adminAccessToken}` }
        })

        expect(response.status).toBe(200)
      }, 20)

      expect(result.avgTime).toBeLessThan(400) // Should complete in under 400ms on average
      expect(result.opsPerSecond).toBeGreaterThan(2.5) // Should handle at least 2.5 operations per second
    })

    it('should handle statistics generation within acceptable time', async () => {
      const result = await measurePerformance('Statistics Generation', async () => {
        const response = await app.request('/api/admin/stats', {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${adminAccessToken}` }
        })

        expect(response.status).toBe(200)
      }, 10)

      expect(result.avgTime).toBeLessThan(500) // Should complete in under 500ms on average
      expect(result.opsPerSecond).toBeGreaterThan(2) // Should handle at least 2 operations per second
    })
  })

  describe('Concurrent Load Testing', () => {
    it('should handle high concurrent load', async () => {
      const userData = {
        username: `concurrentuser${Math.random()}`,
        email: `concurrent${Math.random()}@example.com`,
        password: 'TestPassword123!',
        fullName: 'Concurrent User'
      }

      const registerResponse = await app.request('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      const accessToken = registerData.data.tokens.accessToken

      const startTime = performance.now()

      // Create 100 concurrent requests
      const concurrentRequests = Array.from({ length: 100 }, async (_, i) => {
        // Mix of different operations
        if (i % 3 === 0) {
          // Content creation
          const response = await app.request('/api/content', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`
            },
            body: JSON.stringify({
              title: `Concurrent Content ${i}`,
              description: `Concurrent description ${i}`,
              author: `Author ${i}`
            })
          })
          return response.status
        } else if (i % 3 === 1) {
          // Content search
          const response = await app.request('/api/content/search?q=Concurrent', {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${accessToken}` }
          })
          return response.status
        } else {
          // Progress update
          const response = await app.request('/api/progress', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`
            },
            body: JSON.stringify({
              contentId: 'test-content',
              percentage: 50,
              position: 'chapter-1:100',
              timeSpent: 600,
              wordsRead: 500
            })
          })
          return response.status
        }
      })

      const results = await Promise.all(concurrentRequests)
      const endTime = performance.now()
      const totalTime = endTime - startTime
      const successCount = results.filter(status => status === 200 || status === 201).length
      const successRate = (successCount / results.length) * 100

      console.log(`\nConcurrent Load Test Results:`)
      console.log(`Total time: ${totalTime}ms`)
      console.log(`Success rate: ${successRate}%`)
      console.log(`Requests per second: ${Math.round((results.length * 1000) / totalTime)}`)

      expect(successRate).toBeGreaterThan(80) // At least 80% success rate
      expect(totalTime).toBeLessThan(10000) // Should complete within 10 seconds
    })
  })

  describe('Memory Usage Monitoring', () => {
    it('should not have significant memory leaks during prolonged usage', async () => {
      const initialMemory = process.memoryUsage()

      const userData = {
        username: `memorytest${Math.random()}`,
        email: `memorytest${Math.random()}@example.com`,
        password: 'TestPassword123!',
        fullName: 'Memory Test User'
      }

      const registerResponse = await app.request('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      const accessToken = registerData.data.tokens.accessToken

      // Perform many operations to test for memory leaks
      for (let i = 0; i < 100; i++) {
        // Create content
        await app.request('/api/content', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            title: `Memory Test Content ${i}`,
            description: `Memory test description ${i}`,
            author: `Author ${i}`
          })
        })

        // Search content
        await app.request('/api/content/search?q=Memory', {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${accessToken}` }
        })

        // Create progress
        await app.request('/api/progress', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            contentId: 'test-content',
            percentage: 50,
            position: 'chapter-1:100',
            timeSpent: 600,
            wordsRead: 500
          })
        })
      }

      // Force garbage collection if available
      if (global.gc) {
        global.gc()
      }

      const finalMemory = process.memoryUsage()
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed

      console.log(`\nMemory Usage Test Results:`)
      console.log(`Initial memory: ${initialMemory.heapUsed / 1024 / 1024}MB`)
      console.log(`Final memory: ${finalMemory.heapUsed / 1024 / 1024}MB`)
      console.log(`Memory increase: ${memoryIncrease / 1024 / 1024}MB`)

      // Memory increase should be reasonable (less than 50MB for 100 operations)
      expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024)
    })
  })
})