import type { Database } from '../db'
import { errorLogs } from '../db/schema'
import { eq, and, desc, count, sql } from 'drizzle-orm'
import { ValidationError, NotFoundError } from '../lib/errors'

export interface ErrorLog {
  id: string
  message: string
  level: 'error' | 'warning' | 'info'
  stack?: string
  context?: string
  environment?: string
  userId?: string
  url?: string
  userAgent?: string
  ipAddress?: string
  tags?: string[]
  metadata?: any
  createdAt: Date
}

export interface ErrorFilter {
  level?: 'error' | 'warning' | 'info'
  userId?: string
  environment?: string
  startDate?: Date
  endDate?: Date
  tags?: string[]
}

export class ErrorTrackingService {
  private db: Database

  constructor(db: Database) {
    this.db = db
  }

  async logError(errorData: Omit<ErrorLog, 'id' | 'createdAt'>): Promise<ErrorLog> {
    try {
      const errorLog: ErrorLog = {
        id: crypto.randomUUID(),
        message: errorData.message,
        level: errorData.level,
        stack: errorData.stack,
        context: errorData.context,
        environment: errorData.environment,
        userId: errorData.userId,
        url: errorData.url,
        userAgent: errorData.userAgent,
        ipAddress: errorData.ipAddress,
        tags: errorData.tags,
        metadata: errorData.metadata,
        createdAt: new Date()
      }

      await this.db.insert(errorLogs).values(errorLog).run()

      return errorLog
    } catch (error) {
      throw new Error(`Failed to log error: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async logErrors(errorData: Omit<ErrorLog, 'id' | 'createdAt'>[]): Promise<ErrorLog[]> {
    try {
      const errorLogsToInsert: ErrorLog[] = errorData.map(error => ({
        id: crypto.randomUUID(),
        message: error.message,
        level: error.level,
        stack: error.stack,
        context: error.context,
        environment: error.environment,
        userId: error.userId,
        url: error.url,
        userAgent: error.userAgent,
        ipAddress: error.ipAddress,
        tags: error.tags,
        metadata: error.metadata,
        createdAt: new Date()
      }))

      await this.db.insert(errorLogs).values(errorLogsToInsert).run()

      return errorLogsToInsert
    } catch (error) {
      throw new Error(`Failed to log errors: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getError(id: string): Promise<ErrorLog | null> {
    try {
      const error = await this.db.select().from(errorLogs).where(eq(errorLogs.id, id)).get()

      if (!error) {
        return null
      }

      return {
        id: error.id,
        message: error.message,
        level: error.level,
        stack: error.stack ?? undefined,
        context: typeof error.context === 'string' ? error.context : undefined,
        environment: error.environment,
        userId: error.userId ?? undefined,
        url: error.url ?? undefined,
        userAgent: error.userAgent ?? undefined,
        ipAddress: error.ipAddress ?? undefined,
        tags: error.tags ?? undefined,
        metadata: error.metadata,
        createdAt: error.createdAt
      }
    } catch (error) {
      throw new Error(`Failed to get error: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getErrors(filters: ErrorFilter = {}, limit: number = 50, offset: number = 0): Promise<ErrorLog[]> {
    try {
      let whereClause: any = sql`1=1`

      if (filters.level) {
        whereClause = and(whereClause, eq(errorLogs.level, filters.level))
      }

      if (filters.userId) {
        whereClause = and(whereClause, eq(errorLogs.userId, filters.userId))
      }

      if (filters.environment) {
        whereClause = and(whereClause, eq(errorLogs.environment, filters.environment))
      }

      if (filters.startDate) {
        whereClause = and(whereClause, sql`${errorLogs.createdAt} >= ${filters.startDate}`)
      }

      if (filters.endDate) {
        whereClause = and(whereClause, sql`${errorLogs.createdAt} <= ${filters.endDate}`)
      }

      if (filters.tags && filters.tags.length > 0) {
        whereClause = and(whereClause, sql`${errorLogs.tags} && ${filters.tags}`)
      }

      const errors = await this.db.select().from(errorLogs).where(whereClause).orderBy(desc(errorLogs.createdAt)).limit(limit).offset(offset).all()

      return errors.map(error => ({
        id: error.id,
        message: error.message,
        level: error.level,
        stack: error.stack ?? undefined,
        context: typeof error.context === 'string' ? error.context : undefined,
        environment: error.environment,
        userId: error.userId ?? undefined,
        url: error.url ?? undefined,
        userAgent: error.userAgent ?? undefined,
        ipAddress: error.ipAddress ?? undefined,
        tags: error.tags ?? undefined,
        metadata: error.metadata,
        createdAt: error.createdAt
      }))
    } catch (error) {
      throw new Error(`Failed to get errors: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getErrorCount(filters: ErrorFilter = {}): Promise<number> {
    try {
      let whereClause: any = sql`1=1`

      if (filters.level) {
        whereClause = and(whereClause, eq(errorLogs.level, filters.level))
      }

      if (filters.userId) {
        whereClause = and(whereClause, eq(errorLogs.userId, filters.userId))
      }

      if (filters.environment) {
        whereClause = and(whereClause, eq(errorLogs.environment, filters.environment))
      }

      if (filters.startDate) {
        whereClause = and(whereClause, sql`${errorLogs.createdAt} >= ${filters.startDate}`)
      }

      if (filters.endDate) {
        whereClause = and(whereClause, sql`${errorLogs.createdAt} <= ${filters.endDate}`)
      }

      if (filters.tags && filters.tags.length > 0) {
        whereClause = and(whereClause, sql`${errorLogs.tags} && ${filters.tags}`)
      }

      const result = await this.db.select({ count: count() }).from(errorLogs).where(whereClause).get()

      return result?.count || 0
    } catch (error) {
      throw new Error(`Failed to get error count: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async deleteError(id: string): Promise<void> {
    try {
      await this.db.delete(errorLogs).where(eq(errorLogs.id, id)).run()
    } catch (error) {
      throw new Error(`Failed to delete error: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async deleteErrors(filters: ErrorFilter = {}): Promise<number> {
    try {
      let whereClause: any = sql`1=1`

      if (filters.level) {
        whereClause = and(whereClause, eq(errorLogs.level, filters.level))
      }

      if (filters.userId) {
        whereClause = and(whereClause, eq(errorLogs.userId, filters.userId))
      }

      if (filters.environment) {
        whereClause = and(whereClause, eq(errorLogs.environment, filters.environment))
      }

      if (filters.startDate) {
        whereClause = and(whereClause, sql`${errorLogs.createdAt} >= ${filters.startDate}`)
      }

      if (filters.endDate) {
        whereClause = and(whereClause, sql`${errorLogs.createdAt} <= ${filters.endDate}`)
      }

      if (filters.tags && filters.tags.length > 0) {
        whereClause = and(whereClause, sql`${errorLogs.tags} && ${filters.tags}`)
      }

      const result = await this.db.delete(errorLogs).where(whereClause).run()

      return (result as any).changes || 0
    } catch (error) {
      throw new Error(`Failed to delete errors: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getErrorStats(filters: ErrorFilter = {}): Promise<{
    total: number
    byLevel: Record<string, number>
    byEnvironment: Record<string, number>
    byUser: Record<string, number>
    recentErrors: ErrorLog[]
  }> {
    try {
      let whereClause: any = sql`1=1`

      if (filters.level) {
        whereClause = and(whereClause, eq(errorLogs.level, filters.level))
      }

      if (filters.userId) {
        whereClause = and(whereClause, eq(errorLogs.userId, filters.userId))
      }

      if (filters.environment) {
        whereClause = and(whereClause, eq(errorLogs.environment, filters.environment))
      }

      if (filters.startDate) {
        whereClause = and(whereClause, sql`${errorLogs.createdAt} >= ${filters.startDate}`)
      }

      if (filters.endDate) {
        whereClause = and(whereClause, sql`${errorLogs.createdAt} <= ${filters.endDate}`)
      }

      if (filters.tags && filters.tags.length > 0) {
        whereClause = and(whereClause, sql`${errorLogs.tags} && ${filters.tags}`)
      }

      // Get total count
      const totalResult = await this.db.select({ count: count() }).from(errorLogs).where(whereClause).get()
      const total = totalResult?.count || 0

      // Get by level
      const byLevelResult = await this.db.select({
        level: errorLogs.level,
        count: count()
      }).from(errorLogs).where(whereClause).groupBy(errorLogs.level).all()

      const byLevel: Record<string, number> = {}
      byLevelResult.forEach(row => {
        byLevel[row.level] = row.count
      })

      // Get by environment
      const byEnvironmentResult = await this.db.select({
        environment: errorLogs.environment,
        count: count()
      }).from(errorLogs).where(whereClause).groupBy(errorLogs.environment).all()

      const byEnvironment: Record<string, number> = {}
      byEnvironmentResult.forEach(row => {
        byEnvironment[row.environment || 'unknown'] = row.count
      })

      // Get by user
      const byUserResult = await this.db.select({
        userId: errorLogs.userId,
        count: count()
      }).from(errorLogs).where(whereClause).groupBy(errorLogs.userId).all()

      const byUser: Record<string, number> = {}
      byUserResult.forEach(row => {
        byUser[row.userId || 'anonymous'] = row.count
      })

      // Get recent errors
      const recentErrors = await this.db.select().from(errorLogs).where(whereClause).orderBy(desc(errorLogs.createdAt)).limit(10).all()

      return {
        total,
        byLevel,
        byEnvironment,
        byUser,
        recentErrors: recentErrors.map(error => ({
          id: error.id,
          message: error.message,
          level: error.level,
          stack: error.stack ?? undefined,
          context: typeof error.context === 'string' ? error.context : undefined,
          environment: error.environment,
          userId: error.userId ?? undefined,
          url: error.url ?? undefined,
          userAgent: error.userAgent ?? undefined,
          ipAddress: error.ipAddress ?? undefined,
          tags: error.tags ?? undefined,
          metadata: error.metadata,
          createdAt: error.createdAt
        }))
      }
    } catch (error) {
      throw new Error(`Failed to get error stats: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }
}