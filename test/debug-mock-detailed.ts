import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockDb } from './setup'

describe('Mock Database Detailed Debug', () => {
  it('should show what mockDb.select() returns', async () => {
    const result = mockDb.select()
    console.log('mockDb.select() result:', result)
    console.log('mockDb.select() type:', typeof result)
    console.log('mockDb.select() has all method:', typeof result.all)
    console.log('mockDb.select() has from method:', typeof result.from)
  })

  it('should show what mockDb.select().from() returns', async () => {
    const result = mockDb.select().from('users')
    console.log('mockDb.select().from("users") result:', result)
    console.log('mockDb.select().from("users") type:', typeof result)
    console.log('mockDb.select().from("users") has where method:', typeof result.where)
  })

  it('should show what mockDb.select().from().where() returns', async () => {
    const result = mockDb.select().from('users').where({ id: 'user-123' })
    console.log('mockDb.select().from().where() result:', result)
    console.log('mockDb.select().from().where() type:', typeof result)
    console.log('mockDb.select().from().where() has orderBy method:', typeof result.orderBy)
  })

  it('should show what mockDb.select().from().where().orderBy() returns', async () => {
    const result = mockDb.select().from('users').where({ id: 'user-123' }).orderBy({ createdAt: 'desc' })
    console.log('mockDb.select().from().where().orderBy() result:', result)
    console.log('mockDb.select().from().where().orderBy() type:', typeof result)
    console.log('mockDb.select().from().where().orderBy() has limit method:', typeof result.limit)
  })

  it('should show what mockDb.select().from().where().orderBy().limit() returns', async () => {
    const result = mockDb.select().from('users').where({ id: 'user-123' }).orderBy({ createdAt: 'desc' }).limit(10)
    console.log('mockDb.select().from().where().orderBy().limit() result:', result)
    console.log('mockDb.select().from().where().orderBy().limit() type:', typeof result)
    console.log('mockDb.select().from().where().orderBy().limit() has offset method:', typeof result.offset)
  })

  it('should show what mockDb.select().from().where().orderBy().limit().offset() returns', async () => {
    const result = mockDb.select().from('users').where({ id: 'user-123' }).orderBy({ createdAt: 'desc' }).limit(10).offset(0)
    console.log('mockDb.select().from().where().orderBy().limit().offset() result:', result)
    console.log('mockDb.select().from().where().orderBy().limit().offset() type:', typeof result)
    console.log('mockDb.select().from().where().orderBy().limit().offset() has all method:', typeof result.all)
  })

  it('should show what mockDb.select().from().where().orderBy().limit().offset().all() returns', async () => {
    const result = await mockDb.select().from('users').where({ id: 'user-123' }).orderBy({ createdAt: 'desc' }).limit(10).offset(0).all()
    console.log('mockDb.select().from().where().orderBy().limit().offset().all() result:', result)
    console.log('mockDb.select().from().where().orderBy().limit().offset().all() type:', typeof result)
    console.log('mockDb.select().from().where().orderBy().limit().offset().all() is array:', Array.isArray(result))
  })
})