import { describe, it, expect, beforeEach } from 'vitest'
import { Hono } from 'hono'
import { setupDatabase } from '../src/db'
import { authRoutes } from '../src/routes/auth'
import { userRoutes } from '../src/routes/users'
import { contentRoutes } from '../src/routes/content'
import { mockDb } from './setup'

describe('Simple Route Registration Test', () => {
  let app: Hono

  beforeEach(() => {
    app = new Hono()
    setupDatabase(app)
    
    // Add routes
    app.route('/api/auth', authRoutes)
    app.route('/api/users', userRoutes)
    app.route('/api/content', contentRoutes)
  })

  it('should register auth routes', async () => {
    const response = await app.request('/api/auth/register', {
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
    
    console.log('Auth register response status:', response.status)
    // Should not be 404 - route should be registered
    expect(response.status).not.toBe(404)
  })

  it('should register user routes', async () => {
    const response = await app.request('/api/users/user-123', {
      method: 'GET',
      headers: { 'X-User-Id': 'user-123' }
    })
    
    console.log('User route response status:', response.status)
    // Should not be 404 - route should be registered
    expect(response.status).not.toBe(404)
  })

  it('should register content routes', async () => {
    const response = await app.request('/api/content', {
      method: 'GET',
      headers: { 'X-User-Id': 'user-123' }
    })
    
    console.log('Content route response status:', response.status)
    // Should not be 404 - route should be registered
    expect(response.status).not.toBe(404)
  })

  it('should handle 404 for non-existent routes', async () => {
    const response = await app.request('/api/non-existent')
    expect(response.status).toBe(404)
  })
})