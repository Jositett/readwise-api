import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Hono } from 'hono'
import { mockDb } from './setup'

describe('Mock Integration Debug', () => {
  let app: Hono

  beforeEach(() => {
    app = new Hono()
    
    // Add mock database to context
    app.use('*', async (c, next) => {
      c.set('db', mockDb)
      await next()
    })
  })

  it('should have working mock database with query methods', async () => {
    // Test that mockDb has the required methods
    expect(mockDb.select).toBeDefined()
    expect(mockDb.query).toBeDefined()
    expect(mockDb.query.users).toBeDefined()
    expect(mockDb.query.content).toBeDefined()
  })

  it('should handle basic select queries', async () => {
    // Test basic select functionality
    const query = mockDb.select()
    expect(query).toBeDefined()
    
    // Test that it returns a query builder
    const fromQuery = query.from('users')
    expect(fromQuery).toBeDefined()
  })

  it('should handle complex query chains', async () => {
    // Test the failing pattern from the actual tests
    const result = await mockDb.select()
      .from('users')
      .where({ id: 'user-123' })
      .orderBy({ createdAt: 'desc' })
      .limit(10)
      .offset(0)
    
    expect(result).toBeDefined()
    expect(Array.isArray(result)).toBe(true)
  })

  it('should handle query.table.findMany', async () => {
    // Test the query.table.findMany pattern
    const result = await mockDb.query.users.findMany({
      where: { id: 'user-123' },
      limit: 10,
      offset: 0
    })
    
    expect(result).toBeDefined()
    expect(Array.isArray(result)).toBe(true)
  })

  it('should handle query.table.findFirst', async () => {
    // Test the query.table.findFirst pattern
    const result = await mockDb.query.users.findFirst({
      where: { id: 'user-123' }
    })
    
    expect(result).toBeDefined()
  })

  it('should handle query.table.findUnique', async () => {
    // Test the query.table.findUnique pattern
    const result = await mockDb.query.users.findUnique({
      where: { id: 'user-123' }
    })
    
    expect(result).toBeDefined()
  })

  it('should handle where clause with sql template', async () => {
    // Test the sql template pattern that's failing
    const mockSql = { sql: '1=1' }
    const result = await mockDb.select()
      .from('users')
      .where(mockSql)
      .orderBy({ createdAt: 'desc' })
      .limit(10)
      .offset(0)
    
    expect(result).toBeDefined()
    expect(Array.isArray(result)).toBe(true)
  })

  it('should handle count queries', async () => {
    // Test count functionality
    const result = await mockDb.count()
      .from('users')
      .where({ isActive: true })
    
    expect(result).toBeDefined()
    expect(Array.isArray(result)).toBe(true)
  })
})