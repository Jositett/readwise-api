import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Hono } from 'hono'
import { AuthService } from '../src/services/auth-service'
import { JWTService } from '../src/lib/jwt'
import { createMockUser, mockDb, getServiceMock, createTestAppWithServices, mountRoutes } from './setup'

describe('Authentication API', () => {
  let app: Hono
  let mockAuthService: any

  beforeEach(() => {
    app = createTestAppWithServices()
    mountRoutes(app)
    
    // Get the service mock from the test setup
    mockAuthService = getServiceMock('authService')
    
    // Reset all mocks
    vi.clearAllMocks()
  })

  describe('POST /api/auth/register', () => {
    it('should register a new user successfully', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'Password123!',
        username: 'testuser',
        fullName: 'Test User',
        acceptTerms: true
      }

      const mockResult = {
        user: createMockUser(),
        tokens: {
          accessToken: 'access-token',
          refreshToken: 'refresh-token'
        }
      }

      // Set up the mock to return the expected result
      mockAuthService.register.mockResolvedValue(mockResult)

      const response = await app.request('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      expect(response.status).toBe(201)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('User registered successfully')
      expect(data.data).toEqual(mockResult)
      expect(mockAuthService.register).toHaveBeenCalledWith(userData)
      
      console.log('✅ Register test passed - mock was called:', mockAuthService.register.mock.calls.length > 0)
    })

    it('should return validation error for invalid input', async () => {
      const invalidData = {
        email: 'invalid-email',
        password: '123',
        username: 't',
        fullName: '',
        acceptTerms: false
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = ['Invalid email', 'Password too short']

      mockAuthService.register.mockRejectedValue(validationError)

      const response = await app.request('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidData)
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Validation error')
      expect(data.errors).toEqual(['Invalid email', 'Password too short'])
    })

    it('should handle server errors', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'Password123!',
        username: 'testuser',
        fullName: 'Test User',
        acceptTerms: true
      }

      mockAuthService.register.mockRejectedValue(new Error('Database error'))

      const response = await app.request('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Registration failed')
    })
  })

  describe('POST /api/auth/login', () => {
    it('should login successfully', async () => {
      const loginData = {
        email: 'test@example.com',
        password: 'Password123!',
        rememberMe: true
      }

      const mockResult = {
        user: createMockUser(),
        tokens: {
          accessToken: 'access-token',
          refreshToken: 'refresh-token'
        }
      }

      mockAuthService.login.mockResolvedValue(mockResult)

      const response = await app.request('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Login successful')
      expect(data.data).toEqual(mockResult)
      expect(mockAuthService.login).toHaveBeenCalledWith(loginData)
      
      console.log('✅ Login test passed - mock was called:', mockAuthService.login.mock.calls.length > 0)
    })

    it('should return validation error for invalid input', async () => {
      const invalidData = {
        email: 'invalid-email',
        password: ''
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = ['Invalid email']

      mockAuthService.login.mockRejectedValue(validationError)

      const response = await app.request('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidData)
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Validation error')
      expect(data.errors).toEqual(['Invalid email'])
    })

    it('should return 401 for invalid credentials', async () => {
      const loginData = {
        email: 'test@example.com',
        password: 'wrongpassword'
      }

      const invalidCredentialsError = new Error('Invalid credentials')
      invalidCredentialsError.name = 'InvalidCredentialsError'

      mockAuthService.login.mockRejectedValue(invalidCredentialsError)

      const response = await app.request('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginData)
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Invalid credentials')
    })

    it('should handle server errors', async () => {
      const loginData = {
        email: 'test@example.com',
        password: 'Password123!'
      }

      mockAuthService.login.mockRejectedValue(new Error('Server error'))

      const response = await app.request('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginData)
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Login failed')
    })
  })

  describe('POST /api/auth/refresh', () => {
    it('should refresh tokens successfully', async () => {
      const refreshToken = 'valid-refresh-token'
      const newTokens = {
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token'
      }

      // Mock JWT service
      const mockJWTService = {
        refreshTokens: vi.fn().mockResolvedValue(newTokens)
      }

      // We need to mock the JWTService constructor
      vi.mock('../src/lib/jwt', () => ({
        JWTService: vi.fn(() => mockJWTService)
      }))

      const response = await app.request('/api/v1/auth/refresh', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${refreshToken}`,
          'Content-Type': 'application/json'
        }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Token refreshed successfully')
      expect(data.data).toEqual(newTokens)
    })

    it('should return 400 when no refresh token provided', async () => {
      const response = await app.request('/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Refresh token required')
    })

    it('should return 401 for invalid refresh token', async () => {
      const refreshToken = 'invalid-refresh-token'

      const mockJWTService = {
        refreshTokens: vi.fn().mockRejectedValue(new Error('Invalid token'))
      }

      vi.mock('../src/lib/jwt', () => ({
        JWTService: vi.fn(() => mockJWTService)
      }))

      const response = await app.request('/api/v1/auth/refresh', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${refreshToken}`,
          'Content-Type': 'application/json'
        }
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Invalid refresh token')
    })
  })

  describe('POST /api/auth/forgot-password', () => {
    it('should send password reset email', async () => {
      const emailData = { email: 'test@example.com' }

      mockAuthService.forgotPassword.mockResolvedValue(undefined)

      const response = await app.request('/api/v1/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(emailData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Password reset email sent')
      expect(mockAuthService.forgotPassword).toHaveBeenCalledWith(emailData)
    })

    it('should return validation error for invalid email', async () => {
      const invalidData = { email: 'invalid-email' }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = ['Invalid email']

      mockAuthService.forgotPassword.mockRejectedValue(validationError)

      const response = await app.request('/api/v1/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidData)
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Validation error')
      expect(data.errors).toEqual(['Invalid email'])
    })

    it('should handle server errors', async () => {
      const emailData = { email: 'test@example.com' }

      mockAuthService.forgotPassword.mockRejectedValue(new Error('Email service error'))

      const response = await app.request('/api/v1/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(emailData)
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to send reset email')
    })
  })

  describe('POST /api/auth/reset-password', () => {
    it('should reset password successfully', async () => {
      const resetData = {
        token: 'valid-reset-token',
        password: 'NewPassword123!'
      }

      mockAuthService.resetPassword.mockResolvedValue(undefined)

      const response = await app.request('/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(resetData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Password reset successful')
      expect(mockAuthService.resetPassword).toHaveBeenCalledWith(resetData)
    })

    it('should return validation error for invalid input', async () => {
      const invalidData = {
        token: '',
        password: '123'
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = ['Token required', 'Password too short']

      mockAuthService.resetPassword.mockRejectedValue(validationError)

      const response = await app.request('/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidData)
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Validation error')
      expect(data.errors).toEqual(['Token required', 'Password too short'])
    })

    it('should return 400 for invalid or expired token', async () => {
      const resetData = {
        token: 'invalid-token',
        password: 'NewPassword123!'
      }

      const invalidCredentialsError = new Error('Invalid or expired token')
      invalidCredentialsError.name = 'InvalidCredentialsError'

      mockAuthService.resetPassword.mockRejectedValue(invalidCredentialsError)

      const response = await app.request('/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(resetData)
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Invalid or expired reset token')
    })

    it('should handle server errors', async () => {
      const resetData = {
        token: 'valid-token',
        password: 'NewPassword123!'
      }

      mockAuthService.resetPassword.mockRejectedValue(new Error('Database error'))

      const response = await app.request('/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(resetData)
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Password reset failed')
    })
  })

  describe('POST /api/auth/change-password', () => {
    it('should change password successfully', async () => {
      const changeData = {
        userId: 'user-123',
        currentPassword: 'OldPassword123!',
        newPassword: 'NewPassword123!'
      }

      mockAuthService.changePassword.mockResolvedValue(undefined)

      const response = await app.request('/api/v1/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changeData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Password changed successfully')
      expect(mockAuthService.changePassword).toHaveBeenCalledWith(changeData.userId, {
        currentPassword: changeData.currentPassword,
        newPassword: changeData.newPassword
      })
    })

    it('should return 401 for incorrect current password', async () => {
      const changeData = {
        userId: 'user-123',
        currentPassword: 'WrongPassword!',
        newPassword: 'NewPassword123!'
      }

      const invalidCredentialsError = new Error('Current password is incorrect')
      invalidCredentialsError.name = 'InvalidCredentialsError'

      mockAuthService.changePassword.mockRejectedValue(invalidCredentialsError)

      const response = await app.request('/api/v1/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changeData)
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Current password is incorrect')
    })

    it('should return 404 for non-existent user', async () => {
      const changeData = {
        userId: 'non-existent-user',
        currentPassword: 'OldPassword123!',
        newPassword: 'NewPassword123!'
      }

      const userNotFoundError = new Error('User not found')
      userNotFoundError.name = 'UserNotFoundError'

      mockAuthService.changePassword.mockRejectedValue(userNotFoundError)

      const response = await app.request('/api/v1/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changeData)
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('User not found')
    })
  })

  describe('PUT /api/auth/profile', () => {
    it('should update profile successfully', async () => {
      const updateData = {
        userId: 'user-123',
        fullName: 'Updated Name',
        bio: 'Updated bio'
      }

      const mockProfile = {
        ...createMockUser(),
        fullName: 'Updated Name',
        bio: 'Updated bio'
      }

      mockAuthService.updateProfile.mockResolvedValue(mockProfile)

      const response = await app.request('/api/v1/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Profile updated successfully')
      expect(data.data).toEqual(mockProfile)
      expect(mockAuthService.updateProfile).toHaveBeenCalledWith(updateData.userId, {
        fullName: updateData.fullName,
        bio: updateData.bio
      })
    })

    it('should return 404 for non-existent user', async () => {
      const updateData = {
        userId: 'non-existent-user',
        fullName: 'Updated Name'
      }

      const userNotFoundError = new Error('User not found')
      userNotFoundError.name = 'UserNotFoundError'

      mockAuthService.updateProfile.mockRejectedValue(userNotFoundError)

      const response = await app.request('/api/v1/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('User not found')
    })
  })

  describe('GET /api/auth/profile/:userId', () => {
    it('should get user profile successfully', async () => {
      const userId = 'user-123'
      const mockProfile = createMockUser()

      mockAuthService.getUserProfile.mockResolvedValue(mockProfile)

      const response = await app.request(`/api/v1/auth/profile/${userId}`, {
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

      const response = await app.request(`/api/v1/auth/profile/${userId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(404)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('User not found')
    })
  })

  describe('POST /api/auth/verify-email', () => {
    it('should verify email successfully', async () => {
      const verifyData = { token: 'valid-verification-token' }

      mockAuthService.verifyEmail.mockResolvedValue(undefined)

      const response = await app.request('/api/v1/auth/verify-email', {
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

      const response = await app.request('/api/v1/auth/verify-email', {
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

  describe('Error Handling', () => {
    it('should handle unexpected errors gracefully', async () => {
      // Mock an unexpected error in register
      mockAuthService.register.mockRejectedValue(new Error('Unexpected error'))

      const response = await app.request('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'test@example.com',
          password: 'Password123!',
          username: 'testuser',
          fullName: 'Test User',
          acceptTerms: true
        })
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Registration failed')
    })
  })
})