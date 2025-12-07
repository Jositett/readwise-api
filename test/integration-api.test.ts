import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'

// cSpell:ignore testuser contentuser readeruser uploaderuser adminuser regularuser concurrentuser largepayloaduser testuser404

describe('Integration API Tests', () => {
  let baseURL: string

  beforeAll(async () => {
    // Start the actual application server
    // Live server tests - server running on 8787

    // In a real integration test, you would start the server
    // For this example, we'll use the app directly
    baseURL = 'http://127.0.0.1:8787'
  })

  afterAll(async () => {
    // Clean up server
    // Live server - no cleanup needed
  })

  beforeEach(() => {
    // Reset any mocks or test data
  })

  describe('Full User Registration and Authentication Flow', () => {
    it('should register user, login, and access protected endpoints', async () => {
      const userData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'TestPassword123!',
        fullName: 'Test User'
      }

      // Register user
      const registerResponse = await fetch('http://127.0.0.1:8787/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      expect(registerResponse.status).toBe(201)
      const registerData = await registerResponse.json()
      expect(registerData.success).toBe(true)
      expect(registerData.data.user.username).toBe(userData.username)

      const userId = registerData.data.user.id
      const accessToken = registerData.data.tokens.accessToken

      // Login user
      const loginResponse = await fetch('http://127.0.0.1:8787/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userData.email,
          password: userData.password
        })
      })

      expect(loginResponse.status).toBe(200)
      const loginData = await loginResponse.json()
      expect(loginData.success).toBe(true)
      expect(loginData.data.user.id).toBe(userId)

      const newAccessToken = loginData.data.tokens.accessToken

      // Access protected endpoint
      const profileResponse = await fetch('http://127.0.0.1:8787/api/v1/users/me', {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${newAccessToken}` }
      })

      expect(profileResponse.status).toBe(200)
      const profileData = await profileResponse.json()
      expect(profileData.success).toBe(true)
      expect(profileData.data.id).toBe(userId)
    })
  })

  describe('Content Management Flow', () => {
    let userId: string
    let accessToken: string

    beforeEach(async () => {
      // Register and login user
      const userData = {
        username: 'contentuser',
        email: 'content@example.com',
        password: 'TestPassword123!',
        fullName: 'Content User'
      }

      const registerResponse = await fetch(`${baseURL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      userId = registerData.data.user.id
      accessToken = registerData.data.tokens.accessToken
    })

    it('should create, read, update, and delete content', async () => {
      const contentData = {
        title: 'Test Content',
        description: 'Test Description',
        author: 'Test Author',
        isPublic: true,
        isPremium: false
      }

      // Create content
      const createResponse = await fetch(`${baseURL}/api/content`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify(contentData)
      })

      expect(createResponse.status).toBe(201)
      const createData = await createResponse.json()
      expect(createData.success).toBe(true)
      expect(createData.data.title).toBe(contentData.title)

      const contentId = createData.data.id

      // Get content
      const getResponse = await fetch(`${baseURL}/api/content/${contentId}`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${accessToken}` }
      })

      expect(getResponse.status).toBe(200)
      const getData = await getResponse.json()
      expect(getData.success).toBe(true)
      expect(getData.data.title).toBe(contentData.title)

      // Update content
      const updateData = {
        title: 'Updated Content Title',
        description: 'Updated Description'
      }

      const updateResponse = await fetch(`${baseURL}/api/content/${contentId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify(updateData)
      })

      expect(updateResponse.status).toBe(200)
      const updateDataResult = await updateResponse.json()
      expect(updateDataResult.success).toBe(true)
      expect(updateDataResult.data.title).toBe(updateData.title)

      // Delete content
      const deleteResponse = await fetch(`${baseURL}/api/content/${contentId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${accessToken}` }
      })

      expect(deleteResponse.status).toBe(200)
      const deleteData = await deleteResponse.json()
      expect(deleteData.success).toBe(true)
    })

    it('should handle content search and filtering', async () => {
      // Create multiple content items
      const contentItems = [
        { title: 'JavaScript Guide', description: 'Learn JavaScript', author: 'Author 1' },
        { title: 'TypeScript Guide', description: 'Learn TypeScript', author: 'Author 2' },
        { title: 'React Guide', description: 'Learn React', author: 'Author 3' }
      ]

      const createdContent: any[] = []

      for (const contentData of contentItems) {
        const response = await fetch(`${baseURL}/api/content`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify(contentData)
        })

        const data = await response.json()
        createdContent.push(data.data)
      }

      // Search content
      const searchResponse = await fetch(`${baseURL}/api/content/search?q=JavaScript`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${accessToken}` }
      })

      expect(searchResponse.status).toBe(200)
      const searchData = await searchResponse.json()
      expect(searchData.success).toBe(true)
      expect(searchData.data.length).toBeGreaterThan(0)

      // List content with filters
      const listResponse = await fetch(`${baseURL}/api/content?type=book&status=published`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${accessToken}` }
      })

      expect(listResponse.status).toBe(200)
      const listData = await listResponse.json()
      expect(listData.success).toBe(true)
      expect(Array.isArray(listData.data)).toBe(true)
    })
  })

  describe('Reading Progress and Interaction Flow', () => {
    let userId: string
    let accessToken: string
    let contentId: string

    beforeEach(async () => {
      // Register, login, and create content
      const userData = {
        username: 'readeruser',
        email: 'reader@example.com',
        password: 'TestPassword123!',
        fullName: 'Reader User'
      }

      const registerResponse = await fetch(`${baseURL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      userId = registerData.data.user.id
      accessToken = registerData.data.tokens.accessToken

      const contentResponse = await fetch(`${baseURL}/api/content`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          title: 'Test Book',
          description: 'A test book for reading',
          author: 'Test Author'
        })
      })

      const contentData = await contentResponse.json()
      contentId = contentData.data.id
    })

    it('should track reading progress and interactions', async () => {
      // Create progress
      const progressData = {
        contentId,
        percentage: 25,
        position: 'chapter-1:100',
        timeSpent: 600,
        wordsRead: 500
      }

      const progressResponse = await fetch(`${baseURL}/api/progress`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify(progressData)
      })

      expect(progressResponse.status).toBe(201)
      const progressDataResult = await progressResponse.json()
      expect(progressDataResult.success).toBe(true)

      const progressId = progressDataResult.data.id

      // Update progress
      const updateProgressResponse = await fetch(`${baseURL}/api/progress/${contentId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          ...progressData,
          percentage: 50,
          timeSpent: 1200
        })
      })

      expect(updateProgressResponse.status).toBe(200)
      const updateProgressData = await updateProgressResponse.json()
      expect(updateProgressData.success).toBe(true)
      expect(updateProgressData.data.percentage).toBe(50)

      // Get progress
      const getProgressResponse = await fetch(`${baseURL}/api/progress/${contentId}`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${accessToken}` }
      })

      expect(getProgressResponse.status).toBe(200)
      const getProgressData = await getProgressResponse.json()
      expect(getProgressData.success).toBe(true)
      expect(getProgressData.data.percentage).toBe(50)

      // Mark as completed
      const completeResponse = await fetch(`${baseURL}/api/progress/${contentId}/complete`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${accessToken}` }
      })

      expect(completeResponse.status).toBe(200)
      const completeData = await completeResponse.json()
      expect(completeData.success).toBe(true)
      expect(completeData.data.isCompleted).toBe(true)
    })

    it('should create and manage highlights', async () => {
      // Create highlight
      const highlightData = {
        contentId,
        text: 'This is an important passage',
        startPosition: 100,
        endPosition: 200,
        color: 'yellow',
        note: 'Important note about this passage'
      }

      const highlightResponse = await fetch(`${baseURL}/api/highlights`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify(highlightData)
      })

      expect(highlightResponse.status).toBe(201)
      const highlightDataResult = await highlightResponse.json()
      expect(highlightDataResult.success).toBe(true)
      expect(highlightDataResult.data.text).toBe(highlightData.text)

      const highlightId = highlightDataResult.data.id

      // Get highlight
      const getHighlightResponse = await fetch(`${baseURL}/api/highlights/${highlightId}`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${accessToken}` }
      })

      expect(getHighlightResponse.status).toBe(200)
      const getHighlightData = await getHighlightResponse.json()
      expect(getHighlightData.success).toBe(true)
      expect(getHighlightData.data.text).toBe(highlightData.text)

      // Update highlight
      const updateHighlightResponse = await fetch(`${baseURL}/api/highlights/${highlightId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          note: 'Updated important note',
          color: 'green'
        })
      })

      expect(updateHighlightResponse.status).toBe(200)
      const updateHighlightData = await updateHighlightResponse.json()
      expect(updateHighlightData.success).toBe(true)
      expect(updateHighlightData.data.note).toBe('Updated important note')

      // Delete highlight
      const deleteHighlightResponse = await fetch(`${baseURL}/api/highlights/${highlightId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${accessToken}` }
      })

      expect(deleteHighlightResponse.status).toBe(200)
      const deleteHighlightData = await deleteHighlightResponse.json()
      expect(deleteHighlightData.success).toBe(true)
    })

    it('should create and manage bookmarks', async () => {
      // Create bookmark
      const bookmarkData = {
        contentId,
        position: 'chapter-1:100',
        title: 'Important Section',
        note: 'Bookmark note',
        color: 'blue'
      }

      const bookmarkResponse = await fetch(`${baseURL}/api/bookmarks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify(bookmarkData)
      })

      expect(bookmarkResponse.status).toBe(201)
      const bookmarkDataResult = await bookmarkResponse.json()
      expect(bookmarkDataResult.success).toBe(true)
      expect(bookmarkDataResult.data.title).toBe(bookmarkData.title)

      const bookmarkId = bookmarkDataResult.data.id

      // Get bookmark
      const getBookmarkResponse = await fetch(`${baseURL}/api/bookmarks/${bookmarkId}`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${accessToken}` }
      })

      expect(getBookmarkResponse.status).toBe(200)
      const getBookmarkData = await getBookmarkResponse.json()
      expect(getBookmarkData.success).toBe(true)
      expect(getBookmarkData.data.title).toBe(bookmarkData.title)

      // Delete bookmark
      const deleteBookmarkResponse = await fetch(`${baseURL}/api/bookmarks/${bookmarkId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${accessToken}` }
      })

      expect(deleteBookmarkResponse.status).toBe(200)
      const deleteBookmarkData = await deleteBookmarkResponse.json()
      expect(deleteBookmarkData.success).toBe(true)
    })
  })

  describe('File Upload and Processing Flow', () => {
    let userId: string
    let accessToken: string

    beforeEach(async () => {
      // Register and login user
      const userData = {
        username: 'uploaderuser',
        email: 'uploader@example.com',
        password: 'TestPassword123!',
        fullName: 'Uploader User'
      }

      const registerResponse = await fetch(`${baseURL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      userId = registerData.data.user.id
      accessToken = registerData.data.tokens.accessToken
    })

    it('should upload file and process content', async () => {
      // Generate presigned URL
      const presignedData = {
        fileName: 'test.epub',
        fileType: 'epub',
        fileSize: 1024000
      }

      const presignedResponse = await fetch(`${baseURL}/api/upload/presigned-url`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify(presignedData)
      })

      expect(presignedResponse.status).toBe(200)
      const presignedDataResult = await presignedResponse.json()
      expect(presignedDataResult.success).toBe(true)

      // Note: In a real integration test, you would upload the file using the presigned URL
      // For this example, we'll simulate the file upload completion

      // Process file
      const processResponse = await fetch(`${baseURL}/api/upload/process`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          fileKey: 'test-file-key',
          contentId: 'test-content-id'
        })
      })

      expect(processResponse.status).toBe(200)
      const processData = await processResponse.json()
      expect(processData.success).toBe(true)
    })
  })

  describe('Admin Operations Flow', () => {
    let adminUserId: string
    let adminAccessToken: string
    let regularUserId: string
    let regularAccessToken: string

    beforeEach(async () => {
      // Register and login admin user
      const adminData = {
        username: 'adminuser',
        email: 'admin@example.com',
        password: 'TestPassword123!',
        fullName: 'Admin User'
      }

      const adminRegisterResponse = await fetch(`${baseURL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(adminData)
      })

      const adminRegisterData = await adminRegisterResponse.json()
      adminUserId = adminRegisterData.data.user.id
      adminAccessToken = adminRegisterData.data.tokens.accessToken

      // Register regular user
      const userData = {
        username: 'regularuser',
        email: 'regular@example.com',
        password: 'TestPassword123!',
        fullName: 'Regular User'
      }

      const userRegisterResponse = await fetch(`${baseURL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const userRegisterData = await userRegisterResponse.json()
      regularUserId = userRegisterData.data.user.id
      regularAccessToken = userRegisterData.data.tokens.accessToken
    })

    it('should perform admin operations', async () => {
      // Get system stats (admin only)
      const statsResponse = await fetch(`${baseURL}/api/admin/stats`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${adminAccessToken}` }
      })

      expect(statsResponse.status).toBe(200)
      const statsData = await statsResponse.json()
      expect(statsData.success).toBe(true)

      // Get all users (admin only)
      const usersResponse = await fetch(`${baseURL}/api/admin/users`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${adminAccessToken}` }
      })

      expect(usersResponse.status).toBe(200)
      const usersData = await usersResponse.json()
      expect(usersData.success).toBe(true)
      expect(Array.isArray(usersData.data)).toBe(true)

      // Get specific user (admin only)
      const userResponse = await fetch(`${baseURL}/api/admin/users/${regularUserId}`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${adminAccessToken}` }
      })

      expect(userResponse.status).toBe(200)
      const userDataResult = await userResponse.json()
      expect(userDataResult.success).toBe(true)
      expect(userDataResult.data.id).toBe(regularUserId)

      // Update user (admin only)
      const updateUserData = {
        role: 'admin',
        isActive: true
      }

      const updateUserResponse = await fetch(`${baseURL}/api/admin/users/${regularUserId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminAccessToken}`
        },
        body: JSON.stringify(updateUserData)
      })

      expect(updateUserResponse.status).toBe(200)
      const updateUserDataResult = await updateUserResponse.json()
      expect(updateUserDataResult.success).toBe(true)

      // Test that regular user cannot access admin endpoints
      const regularUserStatsResponse = await fetch(`${baseURL}/api/admin/stats`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${regularAccessToken}` }
      })

      // This should fail with 403 or similar
      expect(regularUserStatsResponse.status).toBeGreaterThanOrEqual(400)
    })
  })

  describe('Error Handling and Edge Cases', () => {
    it('should handle authentication errors gracefully', async () => {
      // Try to access protected endpoint without token
      const response = await fetch(`${baseURL}/api/users/me`, {
        method: 'GET'
      })

      expect(response.status).toBe(401)

      // Try to access with invalid token
      const invalidResponse = await fetch(`${baseURL}/api/users/me`, {
        method: 'GET',
        headers: { 'Authorization': 'Bearer invalid-token' }
      })

      expect(invalidResponse.status).toBe(401)
    })

    it('should handle resource not found errors', async () => {
      const userData = {
        username: 'testuser404',
        email: 'test404@example.com',
        password: 'TestPassword123!',
        fullName: 'Test User 404'
      }

      const registerResponse = await fetch(`${baseURL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      const accessToken = registerData.data.tokens.accessToken

      // Try to access non-existent content
      const contentResponse = await fetch(`${baseURL}/api/content/non-existent-content`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${accessToken}` }
      })

      expect(contentResponse.status).toBe(404)

      // Try to update non-existent content
      const updateResponse = await fetch(`${baseURL}/api/content/non-existent-content`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({ title: 'Updated Title' })
      })

      expect(updateResponse.status).toBe(404)
    })

    it('should handle validation errors', async () => {
      const userData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'TestPassword123!',
        fullName: 'Test User'
      }

      const registerResponse = await fetch(`${baseURL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      const accessToken = registerData.data.tokens.accessToken

      // Try to create content with invalid data
      const invalidContentData = {
        title: '', // Empty title
        description: 'x'.repeat(10000) // Too long
      }

      const contentResponse = await fetch(`${baseURL}/api/content`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify(invalidContentData)
      })

      expect(contentResponse.status).toBe(400)
      const contentData = await contentResponse.json()
      expect(contentData.success).toBe(false)
      expect(contentData.errors).toBeDefined()
    })
  })

  describe('Performance and Load Testing', () => {
    it('should handle multiple concurrent requests', async () => {
      const userData = {
        username: 'concurrentuser',
        email: 'concurrent@example.com',
        password: 'TestPassword123!',
        fullName: 'Concurrent User'
      }

      const registerResponse = await fetch(`${baseURL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      const accessToken = registerData.data.tokens.accessToken

      // Create multiple content items concurrently
      const contentPromises = Array.from({ length: 10 }, (_, i) =>
        fetch(`${baseURL}/api/content`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            title: `Content ${i}`,
            description: `Description ${i}`,
            author: `Author ${i}`
          })
        })
      );

      const responses = await Promise.all(contentPromises)

      for (const response of responses) {
        expect(response.status).toBe(201);
      }

      const responseData = await responses[0].json()
      expect(responseData.success).toBe(true);
    });

    it('should handle large payloads', async () => {
      const userData = {
        username: 'largepayloaduser',
        email: 'large@example.com',
        password: 'TestPassword123!',
        fullName: 'Large Payload User'
      }

      const registerResponse = await fetch(`${baseURL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      const registerData = await registerResponse.json()
      const accessToken = registerData.data.tokens.accessToken

      // Create content with large description
      const largeContentData = {
        title: 'Large Content',
        description: 'x'.repeat(10000), // 10KB description
        author: 'Large Author'
      }

      const contentResponse = await fetch(`${baseURL}/api/content`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify(largeContentData)
      })

      expect(contentResponse.status).toBe(201)
      const contentData = await contentResponse.json()
      expect(contentData.success).toBe(true)
      expect(contentData.data.description.length).toBe(10000);
    })
  })
})
