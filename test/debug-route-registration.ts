import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { poweredBy } from 'hono/powered-by'
import type { Env, Context } from 'hono'

describe('Route Registration Debug', () => {
  let app: Hono<Env, any, ''>

  beforeEach(() => {
    app = new Hono()
    
    // Add basic middleware
    app.use('*', cors())
    app.use('*', logger())
    app.use('*', poweredBy())
    
    // Add a simple test route
    app.get('/test', (c) => {
      return c.json({ success: true, message: 'Route is working' })
    })
    
    // Add a route with parameters
    app.get('/test/:id', (c) => {
      const id = c.req.param('id')
      return c.json({ success: true, id })
    })
    
    // Add a route with JSON body
    app.post('/test/validate', async (c) => {
      const data = await c.req.json()
      return c.json({ success: true, data })
    })
  })

  it('should register basic routes', async () => {
    const response = await app.request('/test')
    expect(response.status).toBe(200)
    
    const data = await response.json()
    expect(data).toEqual({ success: true, message: 'Route is working' })
  })

  it('should handle routes with parameters', async () => {
    const response = await app.request('/test/123')
    expect(response.status).toBe(200)
    
    const data = await response.json()
    expect(data).toEqual({ success: true, id: '123' })
  })

  it('should handle routes with JSON body', async () => {
    const response = await app.request('/test/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'John', email: 'john@example.com' })
    })
    expect(response.status).toBe(200)
    
    const data = await response.json()
    expect(data).toEqual({ 
      success: true, 
      data: { name: 'John', email: 'john@example.com' } 
    })
  })

  it('should return 404 for non-existent routes', async () => {
    const response = await app.request('/non-existent')
    expect(response.status).toBe(404)
  })

  it('should handle different HTTP methods', async () => {
    // Test GET
    let response = await app.request('/test', { method: 'GET' })
    expect(response.status).toBe(200)
    
    // Test POST (should fail since we only defined GET)
    response = await app.request('/test', { method: 'POST' })
    expect(response.status).toBe(404)
  })
})