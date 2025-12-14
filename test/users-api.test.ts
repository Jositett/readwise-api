import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Hono } from 'hono'
import { AuthService } from '../src/services/auth-service'
import { createMockUser, mockDb } from './setup'

describe('Users API', () => {
  let app: Hono
  let mockAuthService: AuthService

  beforeEach(() => {
    app = new Hono()
    
    // Mock services
    mockAuthService = {
      getUserProfile: vi.fn(),
      updateProfile: vi.fn(),
      changePassword: vi.fn(),
      verifyEmail: vi.fn(),
    } as any

    // Mock context
    app.use('*', async (c, next) => {
      c.set('db', mockDb)
      await next()
    })

    // Import routes after mocking
    const { userRoutes } = require('../src/routes/users')
    app.route('/api/users', userRoutes)
  })

  describe('GET /api/users/:userId', () => {
    it('should get user profile successfully', async () => {
      const userId = 'user-123'
      const mockProfile = createMockUser()

      mockAuthService.getUserProfile.mockResolvedValue(mockProfile)

      const response = await app.request(`/api/v1/users/${userId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockProfile)
      expect(mockAuthService.getUserProfile).toHaveBeenCalledWith(userId)
    })

    it('should return 404 for non-existent user', async () => {
      const userId = 'non-existent-user'

      mockAuthService.getUserProfile.mockResolvedValue(null)

      const response = await app.request(`/api/v1/users/${userId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('User not found')
    })

    it('should handle server errors', async () => {
      const userId = 'user-123'

      mockAuthService.getUserProfile.mockRejectedValue(new Error('Database error'))

      const response = await app.request(`/api/v1/users/${userId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get user profile')
    })
  })

  describe('GET /api/users/me', () => {
    it('should get current user profile successfully', async () => {
      const userId = 'user-123'
      const mockProfile = createMockUser()

      mockAuthService.getUserProfile.mockResolvedValue(mockProfile)

      const response = await app.request('/api/v1/users/me', {
        method: 'GET',
        headers: { 'X-User-Id': userId }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockProfile)
      expect(mockAuthService.getUserProfile).toHaveBeenCalledWith(userId)
    })

    it('should return 401 when no user ID provided', async () => {
      const response = await app.request('/api/v1/users/me', {
        method: 'GET'
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return 404 for non-existent user', async () => {
      const userId = 'non-existent-user'

      mockAuthService.getUserProfile.mockResolvedValue(null)

      const response = await app.request('/api/v1/users/me', {
        method: 'GET',
        headers: { 'X-User-Id': userId }
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('User not found')
    })
  })

  describe('PUT /api/users/me', () => {
    it('should update user profile successfully', async () => {
      const userId = 'user-123'
      const updateData = {
        fullName: 'Updated Name',
        bio: 'Updated bio'
      }
      const mockProfile = createMockUser()

      mockAuthService.updateProfile.mockResolvedValue(mockProfile)

      const response = await app.request('/api/v1/users/me', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId
        },
        body: JSON.stringify(updateData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Profile updated successfully')
      expect(data.data).toEqual(mockProfile)
      expect(mockAuthService.updateProfile).toHaveBeenCalledWith(userId, updateData)
    })

    it('should return 401 when no user ID provided', async () => {
      const updateData = { fullName: 'Updated Name' }

      const response = await app.request('/api/v1/users/me', {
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
      const userId = 'user-123'
      const invalidData = {
        fullName: '',
        email: 'invalid-email'
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = ['Full name is required', 'Invalid email']

      mockAuthService.updateProfile.mockRejectedValue(validationError)

      const response = await app.request('/api/v1/users/me', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId
        },
        body: JSON.stringify(invalidData)
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Validation error')
      expect(data.errors).toEqual(['Full name is required', 'Invalid email'])
    })

    it('should return 404 for non-existent user', async () => {
      const userId = 'non-existent-user'
      const updateData = { fullName: 'Updated Name' }

      const userNotFoundError = new Error('User not found')
      userNotFoundError.name = 'UserNotFoundError'

      mockAuthService.updateProfile.mockRejectedValue(userNotFoundError)

      const response = await app.request('/api/v1/users/me', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId
        },
        body: JSON.stringify(updateData)
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('User not found')
    })
  })

  describe('POST /api/users/change-password', () => {
    it('should change password successfully', async () => {
      const userId = 'user-123'
      const changeData = {
        currentPassword: 'OldPassword123!',
        newPassword: 'NewPassword123!'
      }

      mockAuthService.changePassword.mockResolvedValue(undefined)

      const response = await app.request('/api/v1/users/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId
        },
        body: JSON.stringify(changeData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Password changed successfully')
      expect(mockAuthService.changePassword).toHaveBeenCalledWith(userId, changeData)
    })

    it('should return 401 when no user ID provided', async () => {
      const changeData = {
        currentPassword: 'OldPassword123!',
        newPassword: 'NewPassword123!'
      }

      const response = await app.request('/api/v1/users/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changeData)
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return 400 for incorrect current password', async () => {
      const userId = 'user-123'
      const changeData = {
        currentPassword: 'WrongPassword!',
        newPassword: 'NewPassword123!'
      }

      const invalidCredentialsError = new Error('Current password is incorrect')
      invalidCredentialsError.name = 'InvalidCredentialsError'

      mockAuthService.changePassword.mockRejectedValue(invalidCredentialsError)

      const response = await app.request('/api/v1/users/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId
        },
        body: JSON.stringify(changeData)
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Current password is incorrect')
    })

    it('should return 404 for non-existent user', async () => {
      const userId = 'non-existent-user'
      const changeData = {
        currentPassword: 'OldPassword123!',
        newPassword: 'NewPassword123!'
      }

      const userNotFoundError = new Error('User not found')
      userNotFoundError.name = 'UserNotFoundError'

      mockAuthService.changePassword.mockRejectedValue(userNotFoundError)

      const response = await app.request('/api/v1/users/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId
        },
        body: JSON.stringify(changeData)
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('User not found')
    })

    it('should return validation error for invalid input', async () => {
      const userId = 'user-123'
      const invalidData = {
        currentPassword: '',
        newPassword: '123'
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = ['Current password is required', 'Password too short']

      mockAuthService.changePassword.mockRejectedValue(validationError)

      const response = await app.request('/api/v1/users/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId
        },
        body: JSON.stringify(invalidData)
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Validation error')
      expect(data.errors).toEqual(['Current password is required', 'Password too short'])
    })
  })

  describe('POST /api/users/verify-email', () => {
    it('should verify email successfully', async () => {
      const verifyData = { token: 'valid-verification-token' }

      mockAuthService.verifyEmail.mockResolvedValue(undefined)

      const response = await app.request('/api/v1/users/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(verifyData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Email verified successfully')
      expect(mockAuthService.verifyEmail).toHaveBeenCalledWith(verifyData.token)
    })

    it('should return 400 for invalid token', async () => {
      const verifyData = { token: 'invalid-token' }

      mockAuthService.verifyEmail.mockRejectedValue(new Error('Invalid token'))

      const response = await app.request('/api/v1/users/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(verifyData)
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Email verification failed')
    })
  })

  describe('GET /api/users/:userId/stats', () => {
    it('should get user statistics successfully', async () => {
      const userId = 'user-123'
      const mockStats = {
        contentCount: 5,
        completedContent: 3,
        highlightsCount: 10,
        bookmarksCount: 7,
        totalReadingTime: 120
      }

      // Mock database queries
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue([mockStats])
        })
      })

      const response = await app.request(`/api/v1/users/${userId}/stats`, {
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

      const response = await app.request(`/api/v1/users/${userId}/stats`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get user statistics')
    })
  })

  describe('Error Handling', () => {
    it('should handle unexpected errors gracefully', async () => {
      const userId = 'user-123'

      mockAuthService.getUserProfile.mockRejectedValue(new Error('Unexpected error'))

      const response = await app.request(`/api/v1/users/${userId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get user profile')
    })

    it('should handle database connection errors', async () => {
      const userId = 'user-123'

      mockAuthService.getUserProfile.mockRejectedValue(new Error('Database connection failed'))

      const response = await app.request(`/api/v1/users/${userId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get user profile')
    })
  })

  describe('Edge Cases', () => {
    it('should handle empty user ID', async () => {
      const response = await app.request('/api/v1/users/', {
        method: 'GET'
      })

      expect(response.status).toBe(404)
    })

    it('should handle special characters in user ID', async () => {
      const userId = 'user-123@#$%'
      const mockProfile = createMockUser()

      mockAuthService.getUserProfile.mockResolvedValue(mockProfile)

      const response = await app.request(`/api/v1/users/${encodeURIComponent(userId)}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockProfile)
    })

    it('should handle very long user ID', async () => {
      const userId = 'a'.repeat(1000)
      const mockProfile = createMockUser()

      mockAuthService.getUserProfile.mockResolvedValue(mockProfile)

      const response = await app.request(`/api/v1/users/${userId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockProfile)
    })
  })
})